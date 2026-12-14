import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import { getAnthropic } from "@/lib/anthropic/client";
import { registrarConsumo, usoAnthropic } from "@/lib/consumo/log";
// Lo que manda el asistente por su cuenta también queda en el inbox de Nasus.
import { enviarPlantillaAsistente as sendWhatsAppTemplate, enviarTextoAsistente as sendWhatsAppText } from "./enviar";
import * as store from "./store";
import { MODELO_DISENO, PROPUESTA_VIGENCIA_MS } from "./administrador";
import {
  EJECUCIONES_DIA_MAX, ESQUEMA_AUTOMATIZACION, SYSTEM_AUTOMATIZACION, aAutomatizacion, armarAviso, coincideEvento, evaluarCondicion, proximaEjecucion,
  textoEvento, validarAutomatizacion, type Accion, type AccionLista, type Automatizacion, type Disparo, type EventoRegistro, type Reporte,
} from "./automatizaciones";
import { calcularSaldos, calcularStock, formatearFechaMX, formatearDeudas, formatearFaltantes, formatearResumen, formatearStock, normalizar, rangoPeriodo, type Plan } from "./core";
import { moduloActivo, type ModuloId } from "./modulos";
import { analizarInventario, formatearReorden } from "./inventario-avanzado";
import { calcularFichas } from "./directorio";
import { desdeHace, formatearAnuncios, resumirAnuncios } from "./anuncios";
import { cuentasAnuncios, listarMetricas } from "./anuncios-sync";

/**
 * Automatizaciones (módulo «automatizaciones», Pro Max). Ejecutar es código: lee datos del espacio y
 * manda WhatsApp solo a su equipo (dueño o todos). Errores solo con código; nunca PII en consola.
 */

const HORA = 3_600_000;
function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

interface Fila { id: string; espacio_id: string; nombre: string; disparo: Disparo; accion: Accion; estado: string; creada_por: string | null; proxima_at: string | null; avisadas: string[]; dia: string | null; ejecuciones_dia: number; created_at: string }
const COLS = "id,espacio_id,nombre,disparo,accion,estado,creada_por,proxima_at,avisadas,dia,ejecuciones_dia,created_at";
interface EspacioMin { id: string; nombre: string; plan: Plan; modulos: Record<string, boolean> | null; estado: string; mp_estado: string | null; prueba_vence_at: string }

// ── Diseño y confirmación ─────────────────────────────────────────────────────

/** Opus traduce el pedido a una automatización de la lista cerrada. */
export async function disenar(espacioId: string, pedido: string, contexto: { productos: string[]; activos: ModuloId[] }): Promise<ReturnType<typeof aAutomatizacion>> {
  const msg = await getAnthropic().messages.create({
    model: MODELO_DISENO, max_tokens: 1200,
    system: [{ type: "text", text: SYSTEM_AUTOMATIZACION }],
    messages: [{ role: "user", content: `Módulos encendidos: ${contexto.activos.join(", ")}\nProductos: ${contexto.productos.slice(0, 60).join(", ") || "ninguno"}\n\n<pedido_del_dueno>\n${pedido.slice(0, 1000)}\n</pedido_del_dueno>` }],
    output_config: { format: { type: "json_schema", schema: ESQUEMA_AUTOMATIZACION } },
  });
  registrarConsumo({ provider: "anthropic", model: MODELO_DISENO, feature: "asistente_automatizar", cliente: espacioId, ...usoAnthropic(msg.usage) });
  if ((msg.stop_reason as string) === "refusal" || msg.stop_reason === "max_tokens") return null;
  try {
    return aAutomatizacion(JSON.parse(msg.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("")));
  } catch {
    return null;
  }
}

export async function proponer(espacioId: string, numero: string, a: Automatizacion, activos: ModuloId[]): Promise<{ ok: true } | { ok: false; mensaje: string }> {
  const { count, error: e1 } = await db().from("asistente_automatizaciones").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).in("estado", ["activa", "pausada"]);
  if (e1) throw new Error("asistente_auto_lectura");
  const v = validarAutomatizacion(a, activos, count ?? 0);
  if (!v.ok) return v;
  // Una sola propuesta abierta por persona: la anterior se descarta.
  await db().from("asistente_automatizaciones").update({ estado: "rechazada", updated_at: new Date().toISOString() }).eq("espacio_id", espacioId).eq("creada_por", numero).eq("estado", "propuesta");
  const { error } = await db().from("asistente_automatizaciones").insert({ espacio_id: espacioId, nombre: a.nombre, disparo: a.disparo, accion: a.accion, creada_por: numero, estado: "propuesta" });
  if (error) throw new Error("asistente_auto_guardar");
  return { ok: true };
}

export async function propuestaPendiente(espacioId: string, numero: string): Promise<Fila | null> {
  const { data, error } = await db().from("asistente_automatizaciones").select(COLS).eq("espacio_id", espacioId).eq("creada_por", numero).eq("estado", "propuesta")
    .gte("created_at", new Date(Date.now() - PROPUESTA_VIGENCIA_MS).toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("asistente_auto_lectura");
  return data as Fila | null;
}

export async function responderPropuesta(espacioId: string, p: Fila, si: boolean): Promise<string> {
  const ahora = new Date();
  if (!si) {
    await db().from("asistente_automatizaciones").update({ estado: "rechazada", updated_at: ahora.toISOString() }).eq("id", p.id).eq("espacio_id", espacioId);
    return "Listo, no la activé.";
  }
  const proxima = proximaEjecucion(p.disparo, ahora);
  // Las condiciones se revisan de inmediato la primera vez (en el siguiente ciclo del reloj).
  const primera = p.disparo.tipo === "condicion" ? ahora : proxima;
  const { error } = await db().from("asistente_automatizaciones").update({ estado: "activa", proxima_at: primera?.toISOString() ?? null, updated_at: ahora.toISOString() }).eq("id", p.id).eq("espacio_id", espacioId).eq("estado", "propuesta");
  if (error) throw new Error("asistente_auto_guardar");
  return `✅ Activada: «${p.nombre}».${proxima && p.disparo.tipo === "horario" ? ` La primera vez será el ${formatearFechaMX(proxima)}.` : ""}\nEscribe «mis automatizaciones» para verlas, pausarlas o borrarlas.`;
}

// ── Lista y cambios ───────────────────────────────────────────────────────────

export async function listar(espacioId: string): Promise<Fila[]> {
  const { data, error } = await db().from("asistente_automatizaciones").select(COLS).eq("espacio_id", espacioId).in("estado", ["activa", "pausada"]).order("created_at").limit(50);
  if (error) throw new Error("asistente_auto_lectura");
  return (data ?? []) as Fila[];
}

/** Pausar, reanudar o borrar por número de la lista («la 2») o por nombre. */
export async function cambiar(espacioId: string, ref: string, accion: AccionLista): Promise<string> {
  const lista = await listar(espacioId);
  const n = Number(ref.replace(/\D/g, ""));
  const q = normalizar(ref);
  const a = Number.isInteger(n) && n >= 1 && n <= lista.length && /^\D*\d+\D*$/.test(ref) ? lista[n - 1] : lista.find((x) => normalizar(x.nombre).includes(q) || (q.length > 3 && q.includes(normalizar(x.nombre))));
  if (!a) return "No encontré esa automatización. Escribe «mis automatizaciones» para ver la lista.";
  const ahora = new Date();
  const cambios = accion === "borrar" ? { estado: "borrada" } : accion === "pausar" ? { estado: "pausada" }
    : { estado: "activa", proxima_at: (a.disparo.tipo === "condicion" ? ahora : proximaEjecucion(a.disparo, ahora))?.toISOString() ?? null };
  const { error } = await db().from("asistente_automatizaciones").update({ ...cambios, updated_at: ahora.toISOString() }).eq("id", a.id).eq("espacio_id", espacioId);
  if (error) throw new Error("asistente_auto_guardar");
  return accion === "borrar" ? `🗑️ Borré «${a.nombre}».` : accion === "pausar" ? `⏸️ Pausé «${a.nombre}».` : `▶️ Reanudé «${a.nombre}».`;
}

// ── Ejecución ─────────────────────────────────────────────────────────────────

const vigente = (e: EspacioMin, ahora: number) =>
  e.estado !== "vencido" && !(e.estado === "prueba" && e.mp_estado !== "authorized" && Date.parse(e.prueba_vence_at) <= ahora) && moduloActivo(e.plan, e.modulos, "automatizaciones");

async function generarReporte(e: EspacioMin, reporte: Reporte): Promise<string> {
  const [productos, movs, pagos] = await Promise.all([store.listarProductos(e.id), store.listarMovimientos(e.id), store.listarPagos(e.id)]);
  switch (reporte) {
    case "stock": return formatearStock(calcularStock(productos, movs));
    case "faltantes": return formatearFaltantes(calcularStock(productos, movs));
    case "deudas": return formatearDeudas(calcularSaldos(movs, pagos));
    case "reorden": {
      const contactos = await store.listarContactos(e.id).catch(() => []);
      return formatearReorden(analizarInventario(productos, movs, calcularFichas(contactos, movs, pagos, productos)));
    }
    case "anuncios": {
      const desde = desdeHace(7);
      return formatearAnuncios(resumirAnuncios(await listarMetricas(e.id, desde), desde), 7, await cuentasAnuncios(e.id));
    }
    default: {
      const periodo = reporte === "resumen_ayer" ? "ayer" : reporte === "resumen_semana" ? "semana" : "hoy";
      const { desde, hasta } = rangoPeriodo(periodo);
      const delPeriodo = movs.filter((m) => { const t = Date.parse(m.created_at); return t >= desde.getTime() && t < hasta.getTime(); });
      const pagosPeriodo = pagos.filter((p) => { const t = Date.parse(p.created_at); return t >= desde.getTime() && t < hasta.getTime(); });
      return formatearResumen(periodo === "semana" ? "de los últimos 7 días" : periodo === "ayer" ? "de ayer" : "de hoy", delPeriodo, pagosPeriodo, productos, calcularSaldos(movs, pagos), calcularStock(productos, movs));
    }
  }
}

/** Manda al equipo del espacio: texto dentro de la ventana de 23 h; fuera, la plantilla de recordatorio (texto corto). */
async function enviarEquipo(e: EspacioMin, a: Fila, texto: string): Promise<number> {
  let q = db().from("asistente_miembros").select("numero,rol,contexto_at").eq("espacio_id", e.id);
  if (a.accion.a !== "todos") q = q.eq("rol", "dueno");
  const { data } = await q.limit(25);
  let enviados = 0;
  for (const m of (data ?? []) as Array<{ numero: string; contexto_at: string | null }>) {
    try {
      if (m.contexto_at && Date.now() - Date.parse(m.contexto_at) < 23 * HORA) await sendWhatsAppText(m.numero, texto.slice(0, 3800));
      else await sendWhatsAppTemplate(m.numero, process.env.ASISTENTE_RECORDATORIO_TEMPLATE || "asistente_recordatorio", "es_MX", [`«${a.nombre}» tiene algo para ti, escríbeme y te lo paso`.slice(0, 200)]);
      enviados++;
    } catch (err) {
      console.error("[asistente/auto] envio", err instanceof Error ? err.message : "error");
    }
  }
  return enviados;
}

/** Cuenta la ejecución del día (hora de México). false si ya llegó al tope. */
async function contarEjecucion(a: Fila, ahora: Date): Promise<boolean> {
  const hoy = new Date(ahora.getTime() - 6 * HORA).toISOString().slice(0, 10);
  const n = a.dia === hoy ? a.ejecuciones_dia : 0;
  if (n >= EJECUCIONES_DIA_MAX) return false;
  await db().from("asistente_automatizaciones").update({ dia: hoy, ejecuciones_dia: n + 1, ultima_at: ahora.toISOString() }).eq("id", a.id);
  a.dia = hoy; a.ejecuciones_dia = n + 1;
  return true;
}

async function ejecutar(e: EspacioMin, a: Fila, datos: string | null, ahora: Date): Promise<boolean> {
  if (!(await contarEjecucion(a, ahora))) return false;
  const cuerpo = a.accion.tipo === "reporte" ? armarAviso(a.nombre, await generarReporte(e, a.accion.reporte), datos) : armarAviso(a.nombre, a.accion.mensaje, datos);
  return (await enviarEquipo(e, a, cuerpo)) > 0;
}

const COLS_ESP = "id,nombre,plan,modulos,estado,mp_estado,prueba_vence_at";

/** Después de registrar algo: corre las automatizaciones de evento que coinciden. Nunca lanza. */
export async function alRegistrar(espacioId: string, eventos: EventoRegistro[]): Promise<void> {
  try {
    if (!eventos.length) return;
    const { data: esp } = await db().from("asistente_espacios").select(COLS_ESP).eq("id", espacioId).single();
    const e = esp as EspacioMin | null;
    if (!e || !vigente(e, Date.now())) return;
    const { data } = await db().from("asistente_automatizaciones").select(COLS).eq("espacio_id", espacioId).eq("estado", "activa").limit(20);
    const ahora = new Date();
    for (const a of ((data ?? []) as Fila[]).filter((x) => x.disparo.tipo === "evento")) {
      const coinciden = eventos.filter((ev) => coincideEvento(a.disparo, ev));
      if (coinciden.length) await ejecutar(e, a, coinciden.slice(0, 10).map(textoEvento).join("\n"), ahora);
    }
  } catch (err) {
    console.error("[asistente/auto] evento", err instanceof Error ? err.message : "error");
  }
}

/** Reloj (pg_cron cada 5 min): horarios vencidos y revisión horaria de condiciones. */
export async function procesarAutomatizaciones(): Promise<{ revisadas: number; enviadas: number }> {
  const ahora = new Date();
  const { data, error } = await db().from("asistente_automatizaciones").select(COLS).eq("estado", "activa").lte("proxima_at", ahora.toISOString()).order("proxima_at").limit(50);
  if (error) throw new Error("asistente_auto_lectura");
  const filas = (data ?? []) as Fila[];
  const ids = [...new Set(filas.map((f) => f.espacio_id))];
  const { data: esps } = ids.length ? await db().from("asistente_espacios").select(COLS_ESP).in("id", ids) : { data: [] };
  const espacios = new Map(((esps ?? []) as EspacioMin[]).map((e) => [e.id, e]));
  let enviadas = 0;
  for (const a of filas) {
    // Se reserva la siguiente vuelta antes de ejecutar (si otra invocación ya la tomó, se salta).
    const siguiente = proximaEjecucion(a.disparo, ahora);
    const { data: tomada } = await db().from("asistente_automatizaciones").update({ proxima_at: siguiente?.toISOString() ?? null, updated_at: ahora.toISOString() })
      .eq("id", a.id).eq("proxima_at", a.proxima_at!).select("id");
    if (!tomada?.length) continue;
    const e = espacios.get(a.espacio_id);
    if (!e || !vigente(e, ahora.getTime())) continue;
    try {
      if (a.disparo.tipo === "condicion") {
        const [productos, movs, pagos] = await Promise.all([store.listarProductos(e.id), store.listarMovimientos(e.id), store.listarPagos(e.id)]);
        const r = evaluarCondicion(a.disparo, { productos, movs, pagos }, Array.isArray(a.avisadas) ? a.avisadas : [], ahora);
        await db().from("asistente_automatizaciones").update({ avisadas: r.claves.slice(0, 500) }).eq("id", a.id);
        if (r.texto && (await ejecutar(e, a, a.accion.tipo === "avisar" ? r.texto : null, ahora))) enviadas++;
      } else if (await ejecutar(e, a, null, ahora)) enviadas++;
    } catch (err) {
      console.error("[asistente/auto] ejecutar", err instanceof Error ? err.message : "error");
    }
  }
  return { revisadas: filas.length, enviadas };
}

