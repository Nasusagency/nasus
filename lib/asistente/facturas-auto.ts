import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { revisarConexion, type Revision } from "@/lib/facturacion/conexion";
import { buscarPorOrden, leerCuentaFacturama } from "@/lib/facturacion/facturama";
import { buscarTimbrada, mesAnterior, mesDe, nombreMes, rangoMes } from "@/lib/facturacion/reglas";
import { NOTA_CAJA } from "./caja";
import { evaluarPrueba, type FormaPago } from "./core";
import { enviarPlantillaAsistente, enviarTextoAsistente } from "./enviar";
import { fiscalDe } from "./factura-enlace";
import { credDe, cuentaFacturamaDe, facturarVenta, facturasDisponibles, revisarCancelacion, soltarVentas, timbrarFila, type CuentaFacturamaNegocio } from "./facturas-store";
import { armarGlobalNegocio, ordenNegocio, VENTAS_POR_GLOBAL, ventasParaGlobal, type MovDeMes, type TasaIva, type VentaGlobal } from "./factura-venta";
import * as store from "./store";
import type { Espacio } from "./store";

/**
 * Facturación automática de los negocios, cada uno con su propia cuenta de Facturama. Corre una vez al día
 * (`/api/internal/asistente/facturas`) y se puede repetir sin duplicar nada:
 * recupera lo que se cortó → sigue cancelaciones → factura a clientes frecuentes → global del mes anterior.
 * Una venta entra a una sola factura: la individual tiene índice único y la global aparta sus ventas en
 * `asistente_facturas_ventas` (también única) ANTES de llamar a Facturama.
 */
const db = () => { const c = createServiceClient(); if (!c) throw new Error("asistente_sin_base"); return c; };
const ahora = () => new Date().toISOString();

/** Recién cobrada: si el cliente es de los que siempre facturan, se timbra sola. Nunca lanza ni detiene la caja. */
export async function facturarSiSiempre(espacio: Espacio, ventaId: string, cliente: string | null): Promise<boolean> {
  if (!cliente || !facturasDisponibles()) return false;
  try {
    if (!(await facturaSiempre(espacio.id, cliente))) return false;
    const f = await fiscalDe(espacio.id, cliente);
    if (!f) return false;
    const r = await facturarVenta(espacio, "auto", { ventaId }, f, f.tarjeta);
    return r.ok;
  } catch (err) {
    console.error("[asistente/facturas-auto]", err instanceof Error ? err.message : "error");
    return false;
  }
}

/** ¿A este cliente se le factura sola cada venta? */
export async function facturaSiempre(espacioId: string, cliente: string | null): Promise<boolean> {
  if (!cliente || !facturasDisponibles()) return false;
  try {
    const cuenta = await cuentaFacturamaDe(espacioId);
    return !!cuenta && cuenta.estado === "conectada" && cuenta.auto_clientes && !!(await fiscalDe(espacioId, cliente))?.siempre;
  } catch { return false; }
}

/** Ventas del mes que todavía no tienen factura, y lo que se queda fuera de la global. */
export async function pendientesDelMes(espacioId: string, cuenta: CuentaFacturamaNegocio, mes: string, desdeMinimo?: string | null): Promise<{ ventas: VentaGlobal[]; fuera: { ventas: number; monto: number } }> {
  const r = rangoMes(mes), desde = desdeMinimo && desdeMinimo > r.desde ? desdeMinimo : r.desde;
  if (desde >= r.hasta) return { ventas: [], fuera: { ventas: 0, monto: 0 } };
  const [movs, propias, enGlobal, productos] = await Promise.all([
    leerTodo<{ venta_id: string | null; folio: number | null; monto: number | null; forma_pago: FormaPago | null; nota: string | null; producto_id: string }>((a, b) =>
      db().from("asistente_movimientos").select("venta_id,folio,monto,forma_pago,nota,producto_id").eq("espacio_id", espacioId).eq("tipo", "salida").is("anulado_at", null).gte("created_at", desde).lt("created_at", r.hasta).order("created_at").order("id").range(a, b)),
    leerTodo<{ venta_id: string }>((a, b) => db().from("asistente_facturas").select("venta_id").eq("espacio_id", espacioId).eq("tipo", "venta").eq("produccion", cuenta.produccion).in("estado", ["timbrando", "timbrada", "cancelando"]).gte("created_at", r.desde).order("id").range(a, b)),
    leerTodo<{ venta_id: string }>((a, b) => db().from("asistente_facturas_ventas").select("venta_id").eq("espacio_id", espacioId).eq("produccion", cuenta.produccion).order("venta_id").range(a, b)),
    leerTodo<{ id: string; iva: number | null }>((a, b) => db().from("asistente_productos").select("id,iva").eq("espacio_id", espacioId).not("iva", "is", null).order("id").range(a, b)),
  ]);
  if (movs.error || propias.error || enGlobal.error || productos.error) throw new Error("factura_global_lectura");
  const ya = new Set([...propias.data, ...enGlobal.data].map((x) => x.venta_id));
  const iva = new Map(productos.data.map((p) => [p.id, Number(p.iva) as TasaIva]));
  const filas: MovDeMes[] = movs.data.filter((m) => !m.venta_id || !ya.has(m.venta_id)).map((m) => ({
    venta_id: m.venta_id, folio: m.folio, monto: m.monto == null ? null : Number(m.monto), forma_pago: m.forma_pago, iva: iva.get(m.producto_id) ?? null, caja: m.nota === NOTA_CAJA,
  }));
  return ventasParaGlobal(filas, cuenta.iva);
}

/** Hace la global de un mes ya cerrado con las ventas de la caja que nadie facturó. En partes de hasta 500 ventas. */
export async function globalDeNegocio(espacio: Espacio, cuenta: CuentaFacturamaNegocio, mes: string, quien: string, desdeMinimo?: string | null): Promise<{ ok: true; ventas: number; total: number } | { ok: false; codigo: string }> {
  if (mes >= mesDe(new Date())) return { ok: false, codigo: "mes_abierto" };
  if (cuenta.estado !== "conectada") return { ok: false, codigo: "cuenta_con_error" };
  const cred = await credDe(espacio.id, cuenta.produccion);
  if (!cred) return { ok: false, codigo: "cuenta_con_error" };
  const { ventas } = await pendientesDelMes(espacio.id, cuenta, mes, desdeMinimo);
  if (!ventas.length) return { ok: false, codigo: "nada_que_facturar" };
  let hechas = 0, total = 0;
  for (let i = 0; i < ventas.length; i += VENTAS_POR_GLOBAL) {
    const parte = ventas.slice(i, i + VENTAS_POR_GLOBAL), id = crypto.randomUUID();
    const g = armarGlobalNegocio(parte, mes, cuenta, ordenNegocio(id));
    const ins = await db().from("asistente_facturas").insert({
      id, espacio_id: espacio.id, tipo: "global", mes, ventas: parte.length, rfc: "XAXX010101000", razon_social: "PUBLICO EN GENERAL", regimen_fiscal: "616",
      codigo_postal: cuenta.codigo_postal, uso_cfdi: "S01", total: g.total, produccion: cuenta.produccion, creado_por: quien,
    });
    if (ins.error) return { ok: false, codigo: "factura_guardar" };
    // Apartar primero: si otra corrida ya las tomó, el índice único lo impide y esta global no se timbra.
    const ap = await db().from("asistente_facturas_ventas").insert(parte.map((v) => ({ factura_id: id, espacio_id: espacio.id, venta_id: v.ventaId, produccion: cuenta.produccion })));
    if (ap.error) {
      await db().from("asistente_facturas").update({ estado: "error", error: "ventas_apartadas", updated_at: ahora() }).eq("id", id);
      await soltarVentas(id);
      return { ok: false, codigo: "factura_guardar" };
    }
    const t = await timbrarFila(espacio.id, id, g.cuerpo, g.total, cred);
    if (!t.ok) {
      if (t.codigo !== "ya_timbrando" && t.codigo !== "timbrada_sin_guardar") await soltarVentas(id);
      return t;
    }
    hechas += parte.length; total += t.total;
  }
  return { ok: true, ventas: hechas, total: Math.round(total * 100) / 100 };
}

/** «Revisar mi cuenta»: lee perfil, sucursales y plan de Facturama. No timbra ni gasta folios. */
export async function revisarCuentaNegocio(espacioId: string): Promise<{ ok: true; revision: Revision[] } | { ok: false; codigo: string }> {
  const cuenta = await cuentaFacturamaDe(espacioId);
  if (!cuenta) return { ok: false, codigo: "sin_cuenta" };
  const cred = await credDe(espacioId, cuenta.produccion);
  if (!cred) return { ok: false, codigo: "cuenta_con_error" };
  const r = await leerCuentaFacturama(cred);
  if (!r.ok) return { ok: false, codigo: r.status === 401 || r.status === 403 ? "facturama_credenciales" : r.codigo };
  return { ok: true, revision: revisarConexion(r.data, cuenta) };
}

/** Lo que se cortó hace más de 10 min: se busca en Facturama por número de orden. Si no aparece, espera al dueño. */
async function recuperar(espacio: Espacio): Promise<number> {
  const { data, error } = await db().from("asistente_facturas").select("id,produccion").eq("espacio_id", espacio.id).eq("estado", "timbrando").lt("updated_at", new Date(Date.now() - 10 * 60_000).toISOString()).limit(20);
  if (error) throw new Error("factura_lectura");
  let n = 0;
  for (const f of data ?? []) {
    const cred = await credDe(espacio.id, f.produccion as boolean);
    if (!cred) continue;
    const b = buscarTimbrada(await buscarPorOrden(ordenNegocio(f.id as string), cred), ordenNegocio(f.id as string));
    if (b.estado !== "timbrada") continue;
    const u = await db().from("asistente_facturas").update({ estado: "timbrada", facturama_id: b.cfdi.Id, uuid: b.cfdi.Uuid, ...(b.cfdi.Total ? { total: b.cfdi.Total } : {}), error: null, updated_at: ahora() }).eq("id", f.id).eq("estado", "timbrando");
    if (!u.error) n++;
  }
  return n;
}

async function seguirCancelaciones(espacio: Espacio): Promise<void> {
  const { data } = await db().from("asistente_facturas").select("id").eq("espacio_id", espacio.id).eq("estado", "cancelando").limit(20);
  for (const f of data ?? []) await revisarCancelacion(espacio, f.id as string).catch(() => undefined);
}

/** Ventas recientes de clientes «siempre» que no se timbraron al momento (Facturama caído, dato corregido después…). */
async function ponerAlDia(espacio: Espacio): Promise<number> {
  const { data, error } = await db().from("asistente_fiscales").select("cliente").eq("espacio_id", espacio.id).eq("siempre", true).limit(200);
  if (error) throw new Error("factura_fiscales_lectura");
  if (!data?.length) return 0;
  const desde = [new Date(Date.now() - 3 * 86_400_000).toISOString(), rangoMes(mesDe(new Date())).desde].sort()[1];
  const movs = await db().from("asistente_movimientos").select("venta_id,contraparte").eq("espacio_id", espacio.id).eq("nota", NOTA_CAJA).is("anulado_at", null).in("contraparte", data.map((x) => x.cliente as string)).not("venta_id", "is", null).gte("created_at", desde).limit(500);
  if (movs.error) throw new Error("factura_venta_lectura");
  let n = 0;
  for (const [ventaId, cliente] of new Map((movs.data ?? []).map((m) => [m.venta_id as string, m.contraparte as string]))) if (await facturarSiSiempre(espacio, ventaId, cliente)) n++;
  return n;
}

async function avisarDuenos(espacioId: string, texto: string, corto: string): Promise<void> {
  const { data } = await db().from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", espacioId).eq("rol", "dueno").limit(5);
  for (const m of (data ?? []) as Array<{ numero: string; contexto_at: string | null }>) {
    try {
      if (m.contexto_at && Date.now() - Date.parse(m.contexto_at) < 23 * 3_600_000) await enviarTextoAsistente(m.numero, texto);
      else await enviarPlantillaAsistente(m.numero, process.env.ASISTENTE_RECORDATORIO_TEMPLATE || "asistente_recordatorio", "es_MX", [corto]);
    } catch (err) { console.error("[asistente/facturas-auto] aviso", err instanceof Error ? err.message : "error"); }
  }
}

export interface Corrida { negocios: number; recuperadas: number; individuales: number; globales: number; errores: string[] }

/** Corrida diaria. La global sale del día 1 al 5 (por si el 1 falló Facturama); después la hace el dueño con un botón. */
export async function correrFacturasNegocios(limiteMs = 240_000): Promise<Corrida> {
  const r: Corrida = { negocios: 0, recuperadas: 0, individuales: 0, globales: 0, errores: [] };
  if (!facturasDisponibles()) return r;
  const fin = Date.now() + limiteMs;
  const { data, error } = await db().from("asistente_facturama_cuentas").select("espacio_id").eq("estado", "conectada").order("updated_at").limit(1000);
  if (error) throw new Error("factura_cuenta_lectura");
  const hoy = new Date(), dia = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", day: "numeric" }).format(hoy)), mes = mesAnterior(mesDe(hoy));
  for (const { espacio_id } of data ?? []) {
    if (Date.now() > fin) { r.errores.push("sin_tiempo"); break; }
    try {
      const [espacio, cuenta] = await Promise.all([store.getEspacio(espacio_id as string), cuentaFacturamaDe(espacio_id as string)]);
      if (!cuenta) continue;
      r.negocios++;
      r.recuperadas += await recuperar(espacio);
      await seguirCancelaciones(espacio);
      if (!evaluarPrueba(espacio, 0).permitido) continue;
      if (cuenta.auto_clientes) r.individuales += await ponerAlDia(espacio);
      if (cuenta.auto_global && dia <= 5) {
        const g = await globalDeNegocio(espacio, cuenta, mes, "auto", cuenta.auto_desde);
        const donde = `Míralo en tu tablero → Facturas.`;
        if (g.ok) {
          r.globales++;
          await avisarDuenos(espacio.id, `🧾 Lista tu factura global de ${nombreMes(mes)}: ${g.ventas} ventas por $${g.total.toLocaleString("es-MX", { minimumFractionDigits: 2 })}${cuenta.produccion ? "" : " (de prueba, no vale ante el SAT)"}. ${donde}`, `Ya quedó tu factura global de ${nombreMes(mes)}, escribe TABLERO para verla`);
        } else if (g.codigo !== "nada_que_facturar") {
          r.errores.push(g.codigo);
          await avisarDuenos(espacio.id, `⚠️ No pude hacer tu factura global de ${nombreMes(mes)}. ${donde}`, `Tu factura global de ${nombreMes(mes)} necesita revisión, escribe TABLERO`);
        }
      }
    } catch (err) {
      r.errores.push(err instanceof Error ? err.message.slice(0, 60) : "error");
    }
  }
  return r;
}

/** Enciende o apaga una parte de la automatización. La global empieza a contar desde que se enciende. */
export async function preferenciasFactura(espacioId: string, cual: "enlace" | "auto_clientes" | "auto_global", encendido: boolean): Promise<void> {
  const { error } = await db().from("asistente_facturama_cuentas")
    .update({ [cual]: encendido, ...(cual === "auto_global" && encendido ? { auto_desde: ahora() } : {}), updated_at: ahora() }).eq("espacio_id", espacioId).eq(cual, !encendido);
  if (error) throw new Error("factura_cuenta_guardar");
}

/** IVA y clave del SAT de un producto (null = los de la cuenta). */
export async function impuestoProducto(espacioId: string, productoId: string, iva: number | null, clave: string | null): Promise<boolean> {
  const { data, error } = await db().from("asistente_productos").update({ iva, clave_sat: clave }).eq("espacio_id", espacioId).eq("id", productoId).select("id");
  if (error) throw new Error("factura_producto_guardar");
  return !!data?.length;
}

export interface ProductoImpuesto { id: string; nombre: string; iva: number | null; clave_sat: string | null }
export interface FacturaLista { id: string; tipo: "venta" | "global"; estado: "timbrando" | "timbrada" | "cancelando" | "error" | "cancelada"; uuid: string | null; total: number | null; rfc: string; razon: string; folioVenta: number | null; mes: string | null; ventas: number | null; creada: string; quien: "cliente" | "auto" | "equipo"; error: string | null }

/** Lo que muestra la pantalla «Facturas» del tablero. */
export async function vistaFacturas(espacioId: string, cuenta: CuentaFacturamaNegocio) {
  const mes = mesDe(new Date()), anterior = mesAnterior(mes);
  const [facturas, productos, actual, previo] = await Promise.all([
    db().from("asistente_facturas").select("id,tipo,estado,uuid,total,rfc,razon_social,folio_venta,mes,ventas,created_at,creado_por,error").eq("espacio_id", espacioId).eq("produccion", cuenta.produccion).order("created_at", { ascending: false }).limit(100),
    db().from("asistente_productos").select("id,nombre,iva,clave_sat").eq("espacio_id", espacioId).order("nombre").limit(1000),
    pendientesDelMes(espacioId, cuenta, mes), pendientesDelMes(espacioId, cuenta, anterior),
  ]);
  if (facturas.error || productos.error) throw new Error("factura_lectura");
  const suma = (vs: VentaGlobal[]) => Math.round(vs.reduce((s, v) => s + Object.values(v.porTasa).reduce((a, b) => a + (b ?? 0), 0), 0) * 100) / 100;
  return {
    mes, anterior,
    actual: { ventas: actual.ventas.length, monto: suma(actual.ventas), fuera: actual.fuera },
    previo: { ventas: previo.ventas.length, monto: suma(previo.ventas), fuera: previo.fuera },
    productos: (productos.data ?? []).map((p) => ({ id: p.id, nombre: p.nombre, iva: p.iva == null ? null : Number(p.iva), clave_sat: p.clave_sat })) as ProductoImpuesto[],
    facturas: (facturas.data ?? []).map((f): FacturaLista => ({
      id: f.id, tipo: f.tipo, estado: f.estado, uuid: f.uuid, total: f.total == null ? null : Number(f.total), rfc: f.rfc, razon: f.razon_social, folioVenta: f.folio_venta, mes: f.mes, ventas: f.ventas,
      creada: f.created_at, quien: f.creado_por === "cliente" || f.creado_por === "auto" ? f.creado_por : "equipo", error: f.error,
    })),
  };
}
