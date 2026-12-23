import "server-only";
import { createHash } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { Gasto, enParalelo, pedirJson } from "@/lib/simulador/motor";
import type { EspacioPrueba, Plan } from "./core";
import { gastoMesMxn } from "./esquema-store";
import { moduloActivo } from "./modulos";
import { estadoPresupuesto } from "./presupuesto";
import {
  DIAS_POR_CHAT, ESQUEMA_LECTURA, PROMPT_LECTURA, diaMX, leerLectura, sinDatos, textoUnidad, unidades, type Fuente, type Mensaje, type Opinion, type Unidad,
} from "./opinion";
import {
  ESQUEMA_CLIENTE, ESQUEMA_RESUMEN_CLIENTES, ESQUEMA_REVISAR, PROMPT_CLIENTE, PROMPT_RESUMEN_CLIENTES, PROMPT_REVISAR,
  cuentas, leerResumenClientes, leerVotoCliente, mensajeCliente, mensajeResumenClientes, type FichaCliente, type ResultadoClientes, type VotoCliente,
} from "./opinion-simulador";

/**
 * Opinión de clientes: lee pláticas con Haiku y guarda solo la lectura (tabla `asistente_opiniones`, migración 0102). Lo que
 * se sube (chats, llamadas) se procesa en memoria y no se guarda. Todo filtrado por espacio_id; en consola solo códigos.
 */
const DIA_MS = 86_400_000;
/** Lecturas por negocio cada noche y por toque de «Analizar ahora». */
export const LECTURAS_NOCHE = 200;
export const LECTURAS_TOQUE = 60;
/** Meses que se conservan las lecturas. */
const DIAS_GUARDADAS = 400;
const A_LA_VEZ = 12;

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

export type EspacioOpinion = EspacioPrueba & { id: string; nombre: string; plan: Plan; modulos?: Record<string, boolean> | null };
export const opinionVigente = (e: EspacioOpinion, ahora = Date.now()) =>
  e.estado !== "vencido" && !(e.estado === "prueba" && e.mp_estado !== "authorized" && Date.parse(e.prueba_vence_at) <= ahora) && moduloActivo(e.plan, e.modulos, "opinion");
/** Leer pláticas es accesorio: se detiene antes de tocar lo que el dueño necesita sí o sí. */
export const hayPresupuesto = async (e: EspacioOpinion) => estadoPresupuesto(e.plan, await gastoMesMxn(e.id).catch(() => Infinity)) === "normal";

const COLS = "id,fuente,cliente,ref,mensajes,es_cliente,sentimiento,temas,freno,resultado,producto,pide,atencion,atendida_at,resumen,frase,ficha,ocurrio_at";
export async function listarOpiniones(espacioId: string, dias: number): Promise<Opinion[]> {
  const desde = new Date(Date.now() - dias * DIA_MS).toISOString();
  const { data, error } = await leerTodo<Opinion>((a, b) => db().from("asistente_opiniones").select(COLS).eq("espacio_id", espacioId).gte("ocurrio_at", desde).order("ocurrio_at", { ascending: false }).order("id").range(a, b), 20_000);
  if (error) throw new Error("opinion_lectura");
  return data;
}

interface Pendiente { cliente: string; ref: string; fuente: Fuente; unidad: Unidad; nombres: string[] }

const dichoPorCliente = (u: Unidad) => u.mensajes.filter((m) => m.de === "cliente").map((m) => m.texto).join("\n");

/** Lee y guarda cada plática. Devuelve cuántas quedaron y cuántas piden que alguien escriba. */
async function leer(espacioId: string, lista: Pendiente[], productos: string[], hasta = Infinity): Promise<{ hechas: number; atencion: number }> {
  const gasto = new Gasto(), r = { hechas: 0, atencion: 0 };
  let fallos = 0;
  try {
    await enParalelo(lista, async (p) => {
      if (fallos >= 10 || Date.now() > hasta) return;
      const json = await pedirJson({ system: PROMPT_LECTURA, user: textoUnidad(p.unidad), schema: ESQUEMA_LECTURA, gasto, max: 450 });
      const l = json ? leerLectura(json, dichoPorCliente(p.unidad), p.nombres, productos) : null;
      if (!l) { fallos++; return; }
      const { error } = await db().from("asistente_opiniones").upsert({
        espacio_id: espacioId, fuente: p.fuente, cliente: p.cliente, ref: p.ref, mensajes: p.unidad.mensajes.length, ocurrio_at: p.unidad.ocurrio, ...l,
      }, { onConflict: "espacio_id,ref" });
      if (error) { fallos++; console.error("[asistente/opinion] guardar", error.code); return; }
      r.hechas++; if (l.atencion) r.atencion++;
    }, A_LA_VEZ);
  } finally { gasto.registrar("asistente_opinion", espacioId); }
  return r;
}

async function nombresProductos(espacioId: string): Promise<string[]> {
  const { data } = await db().from("asistente_productos").select("nombre").eq("espacio_id", espacioId).limit(1000);
  return (data ?? []).map((p) => p.nombre as string);
}

/** Pláticas del WhatsApp del negocio que faltan por leer (o que siguieron después de leerse). La más reciente primero. */
async function pendientesWhatsapp(espacioId: string, dias: number): Promise<Pendiente[]> {
  // Días completos: cortar uno a la mitad cambiaría su conteo y se volvería a leer cada noche.
  const desde = `${diaMX(new Date(Date.now() - dias * DIA_MS).toISOString())}T06:00:00Z`;
  const [msgs, hechas] = await Promise.all([
    leerTodo<{ contacto: string; nombre: string | null; direccion: string; texto: string | null; created_at: string }>((a, b) => db().from("asistente_wa_mensajes").select("contacto,nombre,direccion,texto,created_at")
      .eq("espacio_id", espacioId).eq("tipo", "texto").gte("created_at", desde).order("created_at").order("id").range(a, b)),
    leerTodo<{ ref: string; mensajes: number }>((a, b) => db().from("asistente_opiniones").select("ref,mensajes").eq("espacio_id", espacioId).eq("fuente", "whatsapp")
      .gte("ocurrio_at", desde).order("id").range(a, b)),
  ]);
  if (msgs.error || hechas.error) throw new Error("opinion_lectura");
  const ya = new Map(hechas.data.map((h) => [h.ref, h.mensajes]));
  const hilos = new Map<string, { nombres: Set<string>; m: Mensaje[] }>();
  for (const x of msgs.data) {
    const h = hilos.get(x.contacto) ?? { nombres: new Set<string>(), m: [] };
    if (x.nombre) h.nombres.add(x.nombre);
    if (x.texto) h.m.push({ de: x.direccion === "entrante" ? "cliente" : "negocio", t: x.created_at, texto: x.texto });
    hilos.set(x.contacto, h);
  }
  return [...hilos].flatMap(([cliente, h]) => unidades(h.m).map((unidad): Pendiente => ({ cliente, ref: `${cliente}:${unidad.dia}`, fuente: "whatsapp", unidad, nombres: [...h.nombres] })))
    .filter((p) => ya.get(p.ref) !== p.unidad.mensajes.length).sort((a, b) => Date.parse(b.unidad.ocurrio) - Date.parse(a.unidad.ocurrio));
}

/** Lee lo que falta del WhatsApp del negocio. `restantes` > 0 = se puede volver a tocar. */
export async function analizarWhatsapp(espacioId: string, p: { dias: number; max: number; hasta?: number }): Promise<{ hechas: number; atencion: number; restantes: number }> {
  const [faltan, productos] = await Promise.all([pendientesWhatsapp(espacioId, p.dias), nombresProductos(espacioId)]);
  const r = await leer(espacioId, faltan.slice(0, p.max), productos, p.hasta);
  return { ...r, restantes: faltan.length - r.hechas };
}

/** Un chat exportado, ya sin nombres. `huella` la calcula el navegador con el primer mensaje: volver a subirlo no lo duplica. */
export async function analizarChat(espacioId: string, huella: string, mensajes: Mensaje[]): Promise<{ hechas: number; platicas: number }> {
  const cliente = `subido:${huella}`, us = unidades(mensajes).slice(-DIAS_POR_CHAT);
  const r = await leer(espacioId, us.map((unidad) => ({ cliente, ref: `${cliente}:${unidad.dia}`, fuente: "chat", unidad, nombres: [] })), await nombresProductos(espacioId));
  return { hechas: r.hechas, platicas: us.length };
}

/** Una llamada transcrita. `cliente` = su número si fue por el WhatsApp del negocio. La transcripción no se guarda. */
export async function analizarLlamada(espacioId: string, p: { texto: string; ocurrio: string; cliente?: string; callId?: string }): Promise<boolean> {
  const huella = createHash("sha256").update(`${espacioId}:${p.texto}`).digest("hex").slice(0, 16);
  const cliente = p.cliente && /^\d{8,15}$/.test(p.cliente) ? p.cliente : `subido:${huella}`;
  const gasto = new Gasto();
  try {
    const limpia = p.texto.split(/\n/).map((l) => sinDatos(l)).filter(Boolean).join("\n").slice(-24_000);
    if ((limpia.match(/\p{L}{2,}/gu) ?? []).length < 15) return false;
    const [json, productos] = await Promise.all([
      pedirJson({ system: PROMPT_LECTURA, user: `Es la transcripción de una llamada. Si no dice quién habla, dedúcelo: el negocio ofrece o atiende, la persona pide o pregunta.\n<platica>\n${limpia}\n</platica>`, schema: ESQUEMA_LECTURA, gasto, max: 450 }),
      nombresProductos(espacioId),
    ]);
    const l = json ? leerLectura(json, limpia, [], productos) : null;
    if (!l) return false;
    const { error } = await db().from("asistente_opiniones").upsert({
      espacio_id: espacioId, fuente: "llamada", cliente, ref: p.callId ? `llamada:${p.callId}` : `${cliente}:llamada`, mensajes: limpia.split("\n").length, ocurrio_at: p.ocurrio, ...l,
    }, { onConflict: "espacio_id,ref" });
    if (error) console.error("[asistente/opinion] llamada", error.code);
    return !error;
  } finally { gasto.registrar("asistente_opinion", espacioId); }
}

export async function marcarAtendida(espacioId: string, id: string): Promise<boolean> {
  const { data, error } = await db().from("asistente_opiniones").update({ atendida_at: new Date().toISOString() }).eq("espacio_id", espacioId).eq("id", id).select("id");
  return !error && !!data?.length;
}

/** «Borrar lo que subí»: solo lecturas de archivos, nunca las del WhatsApp del negocio. */
export async function borrarSubidas(espacioId: string): Promise<number | null> {
  const { data, error } = await db().from("asistente_opiniones").delete().eq("espacio_id", espacioId).like("cliente", "subido:%").select("id");
  return error ? null : data?.length ?? 0;
}

export async function transcribeLlamadas(espacioId: string): Promise<boolean> {
  return (await ajusteLlamadas(espacioId)).transcribe;
}
export async function ajusteLlamadas(espacioId: string): Promise<{ activas: boolean; transcribe: boolean }> {
  const { data } = await db().from("asistente_wa_cuentas").select("llamadas_activas,transcribir_llamadas").eq("espacio_id", espacioId).maybeSingle();
  return { activas: data?.llamadas_activas === true, transcribe: data?.transcribir_llamadas === true };
}
export async function ponerTranscribir(espacioId: string, activa: boolean): Promise<boolean> {
  const { data, error } = await db().from("asistente_wa_cuentas").update({ transcribir_llamadas: activa, updated_at: new Date().toISOString() }).eq("espacio_id", espacioId).select("espacio_id");
  return !error && !!data?.length;
}

/** ¿Este negocio analiza opiniones? Para el aviso de privacidad y para no transcribir llamadas de más. */
export async function analizaOpinion(espacioId: string): Promise<boolean> {
  const { data } = await db().from("asistente_espacios").select("id,nombre,plan,modulos,estado,prueba_vence_at,limite_movimientos,mp_estado").eq("id", espacioId).maybeSingle();
  return !!data && opinionVigente(data as EspacioOpinion);
}

/** Cada noche: lee lo nuevo de los negocios con su WhatsApp conectado y borra lo muy viejo. `avisar` recibe a quién atender. */
export async function analizarTodos(avisar: (e: EspacioOpinion & { token: string }, n: number) => Promise<void>, hasta: number): Promise<{ negocios: number; lecturas: number; errores: number }> {
  const r = { negocios: 0, lecturas: 0, errores: 0 };
  await db().from("asistente_opiniones").delete().lt("ocurrio_at", new Date(Date.now() - DIAS_GUARDADAS * DIA_MS).toISOString());
  const { data: cuentas, error } = await db().from("asistente_wa_cuentas").select("espacio_id").eq("estado", "activa").limit(1000);
  if (error) throw new Error("opinion_cuentas");
  const ids = (cuentas ?? []).map((c) => c.espacio_id as string);
  if (!ids.length) return r;
  const { data: espacios } = await db().from("asistente_espacios").select("id,nombre,token,plan,modulos,estado,prueba_vence_at,limite_movimientos,mp_estado").in("id", ids).eq("plan", "promax");
  for (const e of (espacios ?? []) as Array<EspacioOpinion & { token: string }>) {
    if (Date.now() > hasta) break;
    if (!opinionVigente(e)) continue;
    try {
      if (!(await hayPresupuesto(e))) continue;
      const x = await analizarWhatsapp(e.id, { dias: 7, max: LECTURAS_NOCHE, hasta });
      r.negocios++; r.lecturas += x.hechas;
      if (x.atencion) await avisar(e, x.atencion);
    } catch (err) { r.errores++; console.error("[asistente/opinion] negocio", err instanceof Error ? err.message.slice(0, 40) : "error"); }
  }
  return r;
}

export type SucesoClientes = { t: "clientes"; n: number } | { t: "voto"; i: number; d: VotoCliente["d"]; m: string } | { t: "resumiendo" };

/** Manda el mensaje a cada cliente simulado, por separado, y junta lo que contestaron. */
export async function simularClientes(p: {
  espacio: { id: string; nombre: string; sector: string | null }; fichas: FichaCliente[]; mensaje: string; emitir: (s: SucesoClientes) => void; cortar?: AbortSignal;
}): Promise<{ ok: true; resultado: ResultadoClientes } | { ok: false; error: "no_valida" | "ia" | "cortada" }> {
  const gasto = new Gasto();
  try {
    const rev = await pedirJson({ system: PROMPT_REVISAR, user: `<mensaje>${p.mensaje}</mensaje>`, schema: ESQUEMA_REVISAR, gasto, max: 100, cortar: p.cortar });
    if (!rev) return { ok: false, error: p.cortar?.aborted ? "cortada" : "ia" };
    const { valida, producto } = JSON.parse(rev) as { valida: boolean; producto: string };
    if (valida !== true) return { ok: false, error: "no_valida" };
    p.emitir({ t: "clientes", n: p.fichas.length });
    const votos: Array<VotoCliente | null> = Array(p.fichas.length).fill(null);
    let fallos = 0;
    await enParalelo(p.fichas, async (f, i) => {
      if (fallos > 10) return;
      const json = await pedirJson({ system: PROMPT_CLIENTE, user: mensajeCliente(f, p.espacio.nombre, p.espacio.sector, p.mensaje), schema: ESQUEMA_CLIENTE, gasto, cortar: p.cortar });
      const v = json ? leerVotoCliente(json) : null;
      votos[i] = v;
      if (v) p.emitir({ t: "voto", i, d: v.d, m: v.dice }); else fallos++;
    }, undefined, p.cortar);
    if (p.cortar?.aborted) return { ok: false, error: "cortada" };
    const c = cuentas(p.fichas, votos);
    if (c.clientes < p.fichas.length * 0.8) return { ok: false, error: "ia" };
    p.emitir({ t: "resumiendo" });
    const json = await pedirJson({ system: PROMPT_RESUMEN_CLIENTES, user: mensajeResumenClientes(p.mensaje, c, votos), schema: ESQUEMA_RESUMEN_CLIENTES, gasto, max: 700, cortar: p.cortar });
    return { ok: true, resultado: { tipo: "clientes", producto: sinDatos(String(producto ?? "")).slice(0, 60) || "Tu mensaje", ...c, resumen: json ? leerResumenClientes(json, p.mensaje) : null } };
  } catch { return { ok: false, error: "ia" }; }
  finally { gasto.registrar("asistente_opinion_simular", p.espacio.id); }
}
