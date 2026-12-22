import "server-only";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
import { enviarTextoAsistente } from "@/lib/asistente/enviar";
import { PLANES } from "@/lib/asistente/planes";
import { leerTodo } from "@/lib/supabase/paginar";
import type { ClienteFila, EmisorFila } from "./armar";
import { aCuerpoFacturama } from "./cfdi";
import { cobrosDeSuscripcion, pagoMercadoPago, type CobroProveedor, type Proveedor } from "./cobros-proveedores";
import { buscarPorOrden, estadoCfdi, facturamaConfigurado, facturamaEsSandbox } from "./facturama";
import {
  buscarTimbrada, cercaDelCierre, complementoDePago, decidirCobro, entraEnGlobal, esMes, facturaDeCobro, facturaGlobal, leerCancelacion, mesAnterior, mesDe, nombreMes, notaDeCredito, ordenDe, rangoMes,
  yaFacturadoAMano, type Ajustes, type Cobro, type FacturaAMano,
} from "./reglas";
import { aplicarCancelacion, CAMPOS_CLIENTE, cerrarComprobante, comprobanteDeCuenta, cuentaNasus, db, enviarComprobante, fechaIso, leerEmisor, mismoAmbiente, timbrarFila, type Db, type FilaComprobante, type Res } from "./store";

/**
 * Motor de la facturación de Nasus. Dos entradas: `correrFacturacion` (diaria, también con botón) y `alCobrar` (cuando
 * un proveedor avisa de un cobro). Todo es repetible: se puede correr mil veces y nunca duplica cobros ni facturas.
 * Sin Facturama o con `auto` apagado solo anota los cobros; al encenderlo, factura lo que siga dentro de plazo.
 */
const VENTANA_DIAS = 90; // para enterarse de devoluciones tardías
const CAMPOS_COBRO = "id,origen,concepto,monto,moneda,forma_pago,pagado_at,devuelto,acreditado,estado,motivo,comprobante_id,cliente_id,espacio_id,contact_id,proveedor,proveedor_id,suscripcion_id,aviso_datos_at";
export type CobroFila = Cobro & { proveedor: string; proveedor_id: string; suscripcion_id: string | null; aviso_datos_at: string | null };
const aCobro = (x: Record<string, unknown>): CobroFila => ({ ...(x as CobroFila), monto: Number(x.monto), devuelto: Number(x.devuelto), acreditado: Number(x.acreditado) });
const ahoraIso = () => new Date().toISOString();
const codigo = (e: unknown) => (e instanceof Error && /^[\w:]{1,80}$/.test(e.message) ? e.message : "error");

export type AjustesCuenta = Ajustes & { auto_desde: string | null; aviso_huella: string | null; corrida_at: string | null };
export async function leerAjustes(s: Db, cuenta: string): Promise<AjustesCuenta> {
  const { data, error } = await s.from("fact_cuentas").select("auto,auto_desde,clave_membresia,clave_servicios,clave_unidad,iva_tasa,retencion,aviso_huella,corrida_at").eq("id", cuenta).single();
  if (error || !data) throw new Error("facturacion_ajustes");
  return { ...(data as AjustesCuenta), iva_tasa: Number(data.iva_tasa) };
}

type Contexto = { s: Db; cuenta: string; aj: AjustesCuenta; emisor: (EmisorFila & { id: string }) | null };
async function contexto(): Promise<Contexto | null> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return null;
  const [aj, emisor] = await Promise.all([leerAjustes(s, cuenta), leerEmisor(s, cuenta)]);
  return { s, cuenta, aj, emisor };
}
/** Lo que falta para que facture sola. Vacío = lista. En pruebas nunca factura sola. */
export function faltantes(p: { llaves: boolean; sandbox: boolean; emisor: boolean; aj: Pick<Ajustes, "clave_membresia"> }): string[] {
  return [!p.llaves && "llaves", p.llaves && p.sandbox && "produccion", !p.emisor && "emisor", !p.aj.clave_membresia && "clave"].filter((x): x is string => !!x);
}
const puedeSola = (c: Contexto) => c.aj.auto && !faltantes({ llaves: facturamaConfigurado(), sandbox: facturamaEsSandbox(), emisor: !!c.emisor, aj: c.aj }).length;

// ── 1. Anotar cobros ─────────────────────────────────────────────────────────

type Base = { origen: "membresia" | "pago"; proveedor: Proveedor; suscripcion_id?: string | null; espacio_id?: string | null; contact_id?: string | null; concepto: (c: CobroProveedor) => string };
/** Inserta el cobro o, si ya existe, actualiza lo devuelto. */
async function anotar(c: Contexto, cobros: CobroProveedor[], base: Base): Promise<string[]> {
  const nuevos: string[] = [];
  for (const p of cobros) {
    const { data: hay, error } = await c.s.from("fact_cobros").select("id,monto,devuelto,estado,motivo,comision").eq("cuenta_id", c.cuenta).eq("proveedor", base.proveedor).eq("proveedor_id", p.id).maybeSingle();
    if (error) throw new Error("cobros_lectura");
    if (!hay) {
      const ins = await c.s.from("fact_cobros").insert({
        cuenta_id: c.cuenta, origen: base.origen, proveedor: base.proveedor, proveedor_id: p.id, suscripcion_id: base.suscripcion_id ?? null, espacio_id: base.espacio_id ?? null, contact_id: base.contact_id ?? null,
        concepto: base.concepto(p).slice(0, 500), monto: p.monto, moneda: p.moneda, forma_pago: p.formaPago, pagado_at: p.pagadoAt, devuelto: p.devuelto, comision: p.comision ?? null, ...(p.devueltoIncierto ? { estado: "revisar", motivo: "devolucion_sin_monto" } : {}),
      }).select("id").single();
      if (ins.error && ins.error.code !== "23505") throw new Error("cobros_escritura");
      if (ins.data) nuevos.push(ins.data.id as string);
      continue;
    }
    if (p.comision && Number(hay.comision ?? 0) !== p.comision) await c.s.from("fact_cobros").update({ comision: p.comision }).eq("id", hay.id);
    if (p.devuelto > Number(hay.devuelto)) {
      await c.s.from("fact_cobros").update({ devuelto: p.devuelto, updated_at: ahoraIso() }).eq("id", hay.id);
    } else if (p.devueltoIncierto && Number(hay.devuelto) === 0 && hay.motivo !== "devolucion_sin_monto") {
      await c.s.from("fact_cobros").update({ motivo: "devolucion_sin_monto", ...(hay.estado === "pendiente" ? { estado: "revisar" } : {}), updated_at: ahoraIso() }).eq("id", hay.id);
    }
  }
  return nuevos;
}

const nombrePlan = (plan: string | null | undefined) => `Nasus Assistant ${PLANES.find((p) => p.id === plan)?.nombre ?? ""}`.trim();
type Sub = { proveedor: Proveedor; id: string; espacioId: string; plan: string };
async function anotarSuscripcion(c: Contexto, sub: Sub, desde: Date): Promise<string[]> {
  return anotar(c, await cobrosDeSuscripcion(sub.proveedor, sub.id, desde), { origen: "membresia", proveedor: sub.proveedor, suscripcion_id: sub.id, espacio_id: sub.espacioId, concepto: (p) => `${nombrePlan(sub.plan)} · membresía mensual (${nombreMes(mesDe(p.pagadoAt))})` });
}

/** Suscripciones que pudieron cobrar: las vigentes o ya terminadas de cada espacio y las de cobros recientes. */
async function suscripciones(c: Contexto, desde: Date): Promise<Sub[]> {
  const e = await leerTodo<Record<string, string>>((a, b) => c.s.from("asistente_espacios").select("id,plan,pago_proveedor,mp_preapproval_id").not("mp_preapproval_id", "is", null).in("mp_estado", ["authorized", "paused", "cancelled"]).order("id").range(a, b));
  if (e.error) throw new Error("cobros_espacios");
  const subs = new Map<string, Sub>();
  const planes = new Map<string, string>();
  for (const x of e.data) {
    planes.set(x.id, x.plan);
    subs.set(x.mp_preapproval_id, { proveedor: (x.pago_proveedor ?? "mercadopago") as Proveedor, id: x.mp_preapproval_id, espacioId: x.id, plan: x.plan });
  }
  const v = await leerTodo<Record<string, string>>((a, b) => c.s.from("fact_cobros").select("id,proveedor,suscripcion_id,espacio_id").eq("cuenta_id", c.cuenta).eq("origen", "membresia").not("suscripcion_id", "is", null).gte("pagado_at", desde.toISOString()).order("id").range(a, b));
  for (const x of v.data) if (!subs.has(x.suscripcion_id) && x.espacio_id) subs.set(x.suscripcion_id, { proveedor: x.proveedor as Proveedor, id: x.suscripcion_id, espacioId: x.espacio_id, plan: planes.get(x.espacio_id) ?? "" });
  return [...subs.values()];
}

async function anotarPagosCrm(c: Contexto, desde: Date): Promise<string[]> {
  const { data, error } = await leerTodo<{ id: string; contact_id: string; provider: string; provider_payment_id: string | null; description: string }>((a, b) =>
    c.s.from("crm_payments").select("id,contact_id,provider,provider_payment_id,description").in("status", ["paid", "refunded"]).gte("paid_at", desde.toISOString()).order("id").range(a, b));
  if (error) throw new Error("cobros_crm");
  const nuevos: string[] = [];
  for (const p of data) {
    if (p.provider !== "mercadopago" || !p.provider_payment_id) continue;
    const pago = await pagoMercadoPago(p.provider_payment_id);
    if (pago) nuevos.push(...await anotar(c, [pago], { origen: "pago", proveedor: "mercadopago", contact_id: p.contact_id, concepto: () => p.description }));
  }
  return nuevos;
}

// ── 2. Facturar ──────────────────────────────────────────────────────────────

export type ClienteCompleto = ClienteFila & { id: string; correo: string | null };
export async function clienteDeCobro(s: Db, cuenta: string, c: Pick<Cobro, "cliente_id" | "espacio_id" | "contact_id">): Promise<ClienteCompleto | null> {
  const q = s.from("fact_clientes").select(CAMPOS_CLIENTE).eq("cuenta_id", cuenta);
  const r = c.cliente_id ? await q.eq("id", c.cliente_id).maybeSingle() : c.espacio_id ? await q.eq("espacio_id", c.espacio_id).maybeSingle() : c.contact_id ? await q.eq("contact_id", c.contact_id).maybeSingle() : { data: null, error: null };
  if (r.error) throw new Error("cobros_cliente");
  return (r.data as unknown as ClienteCompleto | null) ?? null;
}

/** Timbra la factura de un cobro y la manda por correo. En pruebas no toca el cobro ni manda nada. */
async function facturar(c: Contexto, cobro: Cobro, cliente: ClienteCompleto, retener: boolean, por: string): Promise<Res<{ id: string; uuid: string }>> {
  if (!c.emisor) return { ok: false, codigo: "sin_emisor" };
  let armado: ReturnType<typeof aCuerpoFacturama>;
  try { armado = aCuerpoFacturama(facturaDeCobro(cobro, cliente, c.emisor, c.aj, retener)); } catch (e) { return { ok: false, codigo: codigo(e) }; }
  const r = await timbrarFila(c.s, {
    cuenta: c.cuenta, emisorId: c.emisor.id, clienteId: cliente.id, tipo: "I", serie: c.emisor.serie, formaPago: cobro.forma_pago, metodoPago: "PUE", totales: armado.totales,
    conceptos: armado.cuerpo.Items as unknown[], receptor: armado.cuerpo.Receiver as Record<string, unknown>, origen: "cobro", origenRef: cobro.id, por,
  }, armado.cuerpo, (id) => tomarCobros(c.s, [cobro], id));
  if (r.ok) await enviarComprobante(r.data.id).catch(() => null);
  return r;
}
/** Aparta los cobros para este comprobante: solo si TODOS siguen libres (dos procesos nunca facturan el mismo). */
async function tomarCobros(s: Db, cobros: Array<Pick<Cobro, "id" | "devuelto">>, comprobanteId: string): Promise<boolean> {
  if (facturamaEsSandbox()) return true;
  let tomados = 0;
  // Con devolución previa la factura sale por el neto: esa parte ya queda cubierta y no se avisa después.
  const grupos = new Map<number, string[]>();
  for (const x of cobros) grupos.set(x.devuelto, [...(grupos.get(x.devuelto) ?? []), x.id]);
  for (const [devuelto, ids] of grupos) for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await s.from("fact_cobros").update({ estado: "procesando", comprobante_id: comprobanteId, devuelto_previo: devuelto, acreditado: devuelto, updated_at: ahoraIso() }).in("id", ids.slice(i, i + 200)).eq("devuelto", devuelto).in("estado", ["pendiente", "revisar"]).select("id");
    if (error) return false;
    tomados += data?.length ?? 0;
  }
  return tomados === cobros.length;
}

const pendientes = async (c: Contexto, filtro: { ids?: string[]; mes?: string; espacioId?: string; contactId?: string } = {}): Promise<CobroFila[]> => {
  const { data, error } = await leerTodo<Record<string, unknown>>((a, b) => {
    let q = c.s.from("fact_cobros").select(CAMPOS_COBRO).eq("cuenta_id", c.cuenta).in("estado", filtro.mes ? ["pendiente", "revisar"] : ["pendiente"]);
    if (filtro.ids) q = q.in("id", filtro.ids.slice(0, 200));
    if (filtro.espacioId) q = q.eq("espacio_id", filtro.espacioId);
    if (filtro.contactId) q = q.eq("contact_id", filtro.contactId);
    if (filtro.mes) { const r = rangoMes(filtro.mes); q = q.gte("pagado_at", r.desde).lt("pagado_at", r.hasta); }
    return q.order("pagado_at").order("id").range(a, b);
  });
  if (error) throw new Error("cobros_lectura");
  return data.map(aCobro);
};

/** Facturas hechas a mano en los últimos 4 meses: un cobro por el mismo importe quizá es su pago. */
async function hechasAMano(c: Contexto): Promise<FacturaAMano[]> {
  const { data, error } = await leerTodo<{ total: number; retenciones: number; receptor: { Rfc?: string } | null }>((a, b) => c.s.from("fact_comprobantes").select("id,total,retenciones,receptor").eq("cuenta_id", c.cuenta).eq("origen", "manual").eq("tipo", "I").eq("produccion", true)
    .in("estado", ["timbrando", "timbrada", "cancelando"]).gte("created_at", new Date(Date.now() - 120 * 86_400_000).toISOString()).order("id").range(a, b));
  if (error) throw new Error("cobros_hechas");
  return data.map((x) => ({ total: Number(x.total), retenciones: Number(x.retenciones), rfc: x.receptor?.Rfc ?? null }));
}
const aRevisar = (c: Contexto, id: string, motivo: string, estado: "revisar" | "excluido" = "revisar") => c.s.from("fact_cobros").update({ estado, motivo, updated_at: ahoraIso() }).eq("id", id).eq("estado", "pendiente");

async function facturarPendientes(c: Contexto, filtro: Parameters<typeof pendientes>[1], limite: number): Promise<number> {
  if (!puedeSola(c) || !c.emisor) return 0;
  let hechas = 0;
  const cobros = await pendientes(c, filtro), aMano = cobros.length ? await hechasAMano(c) : [];
  for (const cobro of cobros) {
    if (Date.now() > limite) break;
    const cliente = await clienteDeCobro(c.s, c.cuenta, cobro);
    if (yaFacturadoAMano(cobro, cliente, aMano)) { await aRevisar(c, cobro.id, "posible_ya_facturado"); continue; }
    const d = decidirCobro(cobro, cliente, c.emisor, c.aj, new Date());
    if (d.accion === "esperar") continue;
    if (d.accion !== "facturar" || !cliente) {
      if (d.accion !== "facturar") await aRevisar(c, cobro.id, d.motivo, d.accion === "excluir" ? "excluido" : "revisar");
      continue;
    }
    const r = await facturar(c, cobro, cliente, false, "auto");
    if (r.ok) hechas++;
    else if (/^facturama_(40[123]|sin_llaves)$/.test(r.codigo) || r.codigo === "en_revision") break; // problema de la cuenta o de Facturama: no insistir
    else if (r.codigo.startsWith("factura_invalida") || r.codigo === "falta_clave") await aRevisar(c, cobro.id, r.codigo.slice(0, 80));
  }
  return hechas;
}

/** Factura global de un mes ya terminado con lo que quedó sin factura. */
async function emitirGlobal(c: Contexto, mes: string, por: string): Promise<Res<{ id: string; uuid: string }>> {
  if (!c.emisor) return { ok: false, codigo: "sin_emisor" };
  // Lo que tiene datos fiscales se factura a su nombre, no en la global. Lo de una global cancelada solo lo repite una persona.
  const cobros: CobroFila[] = [], aMano = await hechasAMano(c);
  for (const x of await pendientes(c, { mes })) {
    if (!entraEnGlobal(x, mes) || (por === "auto" && x.estado !== "pendiente") || await clienteDeCobro(c.s, c.cuenta, x)) continue;
    if (x.estado === "pendiente" && yaFacturadoAMano(x, null, aMano)) await aRevisar(c, x.id, "posible_ya_facturado"); else cobros.push(x);
  }
  if (!cobros.length) return { ok: false, codigo: "nada_que_facturar" };
  // Un cobro que apareció tarde puede necesitar otra global del mismo mes: cada una lleva su número.
  const { count, error } = await c.s.from("fact_comprobantes").select("id", { count: "exact", head: true }).eq("cuenta_id", c.cuenta).eq("origen", "global").eq("periodo", mes).eq("produccion", !facturamaEsSandbox()).in("estado", ["timbrada", "cancelando"]);
  if (error) return { ok: false, codigo: "sin_base" };
  let armado: ReturnType<typeof aCuerpoFacturama>, forma: string;
  try { const f = facturaGlobal(cobros, mes, c.emisor, c.aj); forma = f.formaPago; armado = aCuerpoFacturama(f); } catch (e) { return { ok: false, codigo: codigo(e) }; }
  return timbrarFila(c.s, {
    cuenta: c.cuenta, emisorId: c.emisor.id, clienteId: null, tipo: "I", serie: c.emisor.serie, formaPago: forma, metodoPago: "PUE", totales: armado.totales, conceptos: armado.cuerpo.Items as unknown[],
    receptor: armado.cuerpo.Receiver as Record<string, unknown>, origen: "global", origenRef: `${mes}#${(count ?? 0) + 1}`, periodo: mes, por,
  }, armado.cuerpo, (id) => tomarCobros(c.s, cobros, id));
}

// ── 3. Recuperar lo que quedó a medias ───────────────────────────────────────

/** Comprobantes en `timbrando`: le pregunta a Facturama si salieron. */
async function reconciliar(c: Contexto): Promise<void> {
  if (!facturamaConfigurado()) return;
  const { data } = await c.s.from("fact_comprobantes").select("id,created_at").eq("cuenta_id", c.cuenta).eq("estado", "timbrando").eq("produccion", !facturamaEsSandbox()).lt("created_at", new Date(Date.now() - 3 * 60_000).toISOString()).order("created_at").limit(50);
  // «No aparece» solo se cree si la búsqueda encuentra uno que sabemos que existe: así un cambio en su API no provoca duplicados.
  let sirve: boolean | null = null;
  const busquedaSirve = async () => {
    if (sirve !== null) return sirve;
    const { data: k } = await c.s.from("fact_comprobantes").select("id").eq("cuenta_id", c.cuenta).eq("estado", "timbrada").eq("produccion", !facturamaEsSandbox()).order("timbrada_at", { ascending: false }).limit(1).maybeSingle();
    return (sirve = !!k && buscarTimbrada(await buscarPorOrden(ordenDe(k.id as string)), ordenDe(k.id as string)).estado === "timbrada");
  };
  for (const f of data ?? []) {
    const r = buscarTimbrada(await buscarPorOrden(ordenDe(f.id as string)), ordenDe(f.id as string));
    if (r.estado === "timbrada") {
      const ok = await cerrarComprobante(c.s, f.id as string, "timbrada", { uuid_sat: r.cfdi.Uuid, facturama_id: r.cfdi.Id, folio: r.cfdi.Folio ?? null, ...(r.cfdi.Serie ? { serie: r.cfdi.Serie } : {}), timbrada_at: fechaIso(r.cfdi.Date), error_codigo: null });
      if (ok) await enviarComprobante(f.id as string).catch(() => null);
    } else if (r.estado === "no_existe" && Date.now() - Date.parse(f.created_at as string) > 30 * 60_000 && await busquedaSirve()) await cerrarComprobante(c.s, f.id as string, "error", { error_codigo: "no_se_timbro" });
  }
  // Cobros apartados cuyo proceso murió antes de llamar a Facturama y su comprobante ya no está vivo.
  const { data: huerfanos } = await c.s.from("fact_cobros").select("id,comprobante:fact_comprobantes!fact_cobros_comprobante_id_fkey(estado)").eq("cuenta_id", c.cuenta).eq("estado", "procesando").lt("updated_at", new Date(Date.now() - 60 * 60_000).toISOString()).limit(200);
  for (const h of huerfanos ?? []) {
    const comp = (Array.isArray(h.comprobante) ? h.comprobante[0] : h.comprobante) as { estado: string } | null;
    if (!comp || comp.estado === "error") await c.s.from("fact_cobros").update({ estado: "pendiente", comprobante_id: null, updated_at: ahoraIso() }).eq("id", h.id).eq("estado", "procesando");
  }
}

const DIAS_CANCELACION = 10;
/** Cancelaciones que esperan la respuesta del cliente ante el SAT. */
async function revisarCancelaciones(c: Contexto, soloId?: string): Promise<void> {
  if (!facturamaConfigurado()) return;
  let q = c.s.from("fact_comprobantes").select("id,facturama_id,cancelacion_pedida_at").eq("cuenta_id", c.cuenta).eq("estado", "cancelando").eq("produccion", !facturamaEsSandbox());
  if (soloId) q = q.eq("id", soloId);
  const { data } = await q.limit(50);
  for (const f of data ?? []) {
    const r = await estadoCfdi(f.facturama_id as string);
    if (!r.ok) continue;
    const e = leerCancelacion(r.data.estado);
    const dias = (Date.now() - Date.parse((f.cancelacion_pedida_at as string | null) ?? ahoraIso())) / 86_400_000;
    // El SAT da 3 días hábiles para contestar; si a los 10 días sigue vigente, no procedió.
    if (e !== "en_proceso") await aplicarCancelacion(c.s, f.id as string, e);
    else if (dias > DIAS_CANCELACION) await aplicarCancelacion(c.s, f.id as string, "rechazada");
  }
}

async function reenviarPendientes(c: Contexto): Promise<void> {
  if (!puedeSola(c)) return;
  const { data } = await c.s.from("fact_comprobantes").select("id,cliente:fact_clientes!inner(correo)").eq("cuenta_id", c.cuenta).eq("estado", "timbrada").eq("produccion", true).is("enviada_at", null).lt("envio_intentos", 4).in("origen", ["cobro", "nota_credito", "complemento"]).not("cliente.correo", "is", null).gte("created_at", new Date(Date.now() - 7 * 86_400_000).toISOString()).limit(30);
  for (const f of data ?? []) await enviarComprobante(f.id as string).catch(() => null);
}

// ── 4. Avisos ────────────────────────────────────────────────────────────────

/** Una sola vez por negocio: en su primer cobro sin datos fiscales, le dice dónde ponerlos (solo si hay ventana de 23 h). */
async function pedirDatos(c: Contexto, ids: string[]): Promise<void> {
  if (!ids.length || !puedeSola(c)) return;
  for (const cobro of await pendientes(c, { ids })) {
    if (!cobro.espacio_id || await clienteDeCobro(c.s, c.cuenta, cobro)) continue;
    const { count } = await c.s.from("fact_cobros").select("id", { count: "exact", head: true }).eq("espacio_id", cobro.espacio_id).not("aviso_datos_at", "is", null);
    if (count) continue;
    const { data: d } = await c.s.from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", cobro.espacio_id).eq("rol", "dueno").limit(1).maybeSingle();
    if (!d?.numero || !d.contexto_at || Date.now() - Date.parse(d.contexto_at as string) >= 23 * 3_600_000) continue;
    try {
      await enviarTextoAsistente(d.numero as string, "Recibimos tu pago de Nasus Assistant, ¡gracias!\n\n¿Necesitas factura? Escribe TABLERO, entra a Ajustes → «Tu factura» y pon tus datos fiscales antes de que termine el mes. Desde ahí te llega sola cada mes.");
      await c.s.from("fact_cobros").update({ aviso_datos_at: ahoraIso() }).eq("id", cobro.id);
    } catch { console.error("[facturacion] aviso_datos"); }
  }
}

export type Pendiente = { revisar: number; errores: number; atorados: number; devoluciones: number; sinFactura: number; atrasados: number; cancelando: number };
export async function contarPendientes(s: Db, cuenta: string): Promise<Pendiente> {
  const cob = () => s.from("fact_cobros").select("id", { count: "exact", head: true }).eq("cuenta_id", cuenta);
  const com = () => s.from("fact_comprobantes").select("id", { count: "exact", head: true }).eq("cuenta_id", cuenta).eq("produccion", true);
  const [revisar, errores, atorados, cancelando, sinFactura, atrasados, dev] = await Promise.all([
    cob().eq("estado", "revisar"), // Los de un cobro ya salen en «por revisar» (o se reintentaron solos).
    com().eq("estado", "error").neq("origen", "cobro").gte("created_at", new Date(Date.now() - 2 * 86_400_000).toISOString()), com().eq("estado", "timbrando").lt("created_at", new Date(Date.now() - 3_600_000).toISOString()),
    com().eq("estado", "cancelando"), cob().eq("estado", "pendiente"),
    // De meses cerrados, con 3 días para que salga la global.
    cob().eq("estado", "pendiente").lt("pagado_at", rangoMes(mesDe(new Date(Date.now() - 4 * 86_400_000))).desde),
    leerTodo<{ devuelto: number; acreditado: number }>((a, b) => s.from("fact_cobros").select("id,devuelto,acreditado").eq("cuenta_id", cuenta).in("estado", ["facturado", "en_global"]).gt("devuelto", 0).order("id").range(a, b)),
  ]);
  return { revisar: revisar.count ?? 0, errores: errores.count ?? 0, atorados: atorados.count ?? 0, cancelando: cancelando.count ?? 0, sinFactura: sinFactura.count ?? 0, atrasados: atrasados.count ?? 0, devoluciones: dev.data.filter((x) => Number(x.devuelto) > Number(x.acreditado)).length };
}
async function avisar(c: Contexto): Promise<void> {
  if (!facturamaConfigurado() || facturamaEsSandbox()) return;
  const p = await contarPendientes(c.s, c.cuenta);
  const cierre = cercaDelCierre(new Date());
  const partes = [p.revisar && `${p.revisar} cobro(s) por revisar`, p.errores && `${p.errores} factura(s) con error`, p.atorados && `${p.atorados} sin confirmar si se timbraron`, p.devoluciones && `${p.devoluciones} devolución(es) ya facturada(s)`, p.atrasados ? `${p.atrasados} cobro(s) de meses cerrados sin factura` : !c.aj.auto && p.sinFactura && `${p.sinFactura} cobro(s) sin factura`].filter(Boolean) as string[];
  const huella = `r${p.revisar}e${p.errores}t${p.atorados}d${p.devoluciones}m${p.atrasados}s${c.aj.auto ? 0 : p.sinFactura}${partes.length && cierre ? `c${mesDe(new Date())}` : ""}`;
  const { data } = await c.s.from("fact_cuentas").select("aviso_huella").eq("id", c.cuenta).maybeSingle();
  if (data?.aviso_huella === huella) return; // nada nuevo desde el último aviso
  await c.s.from("fact_cuentas").update({ aviso_huella: huella }).eq("id", c.cuenta);
  if (!partes.length) return;
  const enlace = "https://nasus.mx/admin/facturacion";
  await avisarAdmin(`🧾 Facturación: ${partes.join(", ")}.${cierre ? " El mes está por cerrar: conviene resolverlo antes." : ""}\n${enlace}`, { motivo: "Facturación por revisar", contacto: partes.join(", ").slice(0, 60), enlace }).catch(() => undefined);
}

// ── Entradas ─────────────────────────────────────────────────────────────────

export type Resumen = { suscripciones: number; cobrosNuevos: number; facturadas: number; global: string | null; errores: string[] };
/** Revisión completa: anota cobros, recupera, factura, hace la global del mes anterior, reenvía y avisa. */
export async function correrFacturacion(presupuestoMs = 240_000): Promise<Resumen | null> {
  const c = await contexto();
  if (!c) return null;
  const limite = Date.now() + presupuestoMs, desde = new Date(Date.now() - VENTANA_DIAS * 86_400_000);
  const r: Resumen = { suscripciones: 0, cobrosNuevos: 0, facturadas: 0, global: null, errores: [] };
  const nuevos: string[] = [];
  const paso = async (f: () => Promise<unknown>) => { try { await f(); } catch (e) { const k = codigo(e); if (!r.errores.includes(k)) { r.errores.push(k); console.error(`[facturacion] ${k}`); } } };
  let completos = true; // si faltó leer algún proveedor, la global espera: podría dejar cobros fuera
  await paso(async () => {
    for (const sub of await suscripciones(c, desde)) {
      if (Date.now() > limite - 60_000) { completos = false; break; }
      const antes = r.errores.length;
      await paso(async () => { nuevos.push(...await anotarSuscripcion(c, sub, desde)); r.suscripciones++; });
      if (r.errores.length > antes) completos = false;
    }
  });
  const antesCrm = r.errores.length;
  await paso(async () => { nuevos.push(...await anotarPagosCrm(c, desde)); });
  if (r.errores.length > antesCrm) completos = false;
  r.cobrosNuevos = nuevos.length;
  await paso(() => reconciliar(c));
  await paso(() => revisarCancelaciones(c));
  await paso(async () => { r.facturadas = await facturarPendientes(c, {}, limite); });
  await paso(async () => {
    if (!puedeSola(c) || Date.now() > limite) return;
    const mes = mesAnterior(mesDe(new Date()));
    const dia = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", day: "numeric" }).format(new Date()));
    // Meses de antes de encenderla quizá ya se facturaron por otro lado: esos solo los emite una persona.
    if (!c.aj.auto_desde || mes < c.aj.auto_desde) return;
    if (!completos && dia < 3) return; // se reintenta mañana; al día 3 sale con lo que haya
    const g = await emitirGlobal(c, mes, "auto");
    if (g.ok) r.global = mes; else if (g.codigo !== "nada_que_facturar") r.errores.push(`global_${g.codigo}`.slice(0, 80));
  });
  await paso(() => reenviarPendientes(c));
  await paso(() => pedirDatos(c, nuevos));
  await paso(() => avisar(c));
  await c.s.from("fact_cuentas").update({ corrida_at: ahoraIso() }).eq("id", c.cuenta);
  return r;
}

/** Un proveedor avisó algo de esta suscripción: anota sus cobros y factura de una vez. Nunca lanza. */
export async function alCobrar(proveedor: Proveedor, suscripcionId: string): Promise<void> {
  try {
    const c = await contexto();
    if (!c) return;
    const { data: e } = await c.s.from("asistente_espacios").select("id,plan").eq("mp_preapproval_id", suscripcionId).limit(1).maybeSingle();
    if (!e) return;
    const ids = await anotarSuscripcion(c, { proveedor, id: suscripcionId, espacioId: e.id as string, plan: e.plan as string }, new Date(Date.now() - VENTANA_DIAS * 86_400_000));
    if (!ids.length) return;
    await facturarPendientes(c, { ids }, Date.now() + 20_000);
    await pedirDatos(c, ids);
  } catch (e) { console.error(`[facturacion] al_cobrar_${codigo(e)}`); }
}
/** Igual, para un pago suelto del CRM ya confirmado. */
export async function alPagarCrm(): Promise<void> {
  try {
    const c = await contexto();
    if (!c) return;
    const ids = await anotarPagosCrm(c, new Date(Date.now() - 3 * 86_400_000));
    if (ids.length) await facturarPendientes(c, { ids }, Date.now() + 20_000);
  } catch (e) { console.error(`[facturacion] al_pagar_${codigo(e)}`); }
}
/** El cliente acaba de guardar sus datos: factura lo que tenga pendiente de este mes. */
export async function alGuardarDatos(de: { espacioId: string } | { contactId: string }): Promise<void> {
  try { const c = await contexto(); if (c) await facturarPendientes(c, de, Date.now() + 25_000); } catch (e) { console.error(`[facturacion] al_guardar_${codigo(e)}`); }
}

// ── Acciones del panel ───────────────────────────────────────────────────────

const conContexto = async <T>(f: (c: Contexto) => Promise<Res<T>>): Promise<Res<T>> => {
  try { const c = await contexto(); return c ? await f(c) : { ok: false, codigo: "sin_base" }; } catch (e) { console.error(`[facturacion] ${codigo(e)}`); return { ok: false, codigo: "sin_base" }; }
};
const leerCobro = async (c: Contexto, id: string): Promise<CobroFila | null> => {
  const { data } = await c.s.from("fact_cobros").select(CAMPOS_COBRO).eq("cuenta_id", c.cuenta).eq("id", id).maybeSingle();
  return data ? aCobro(data) : null;
};

/** Facturar un cobro a mano (los que están por revisar o cuando no está en automático). */
export const facturarCobro = (id: string, retener: boolean) => conContexto(async (c) => {
  const cobro = await leerCobro(c, id);
  if (!cobro) return { ok: false, codigo: "cobro_no_encontrado" };
  if (cobro.estado !== "pendiente" && cobro.estado !== "revisar") return { ok: false, codigo: "cobro_ocupado" };
  if (cobro.motivo === "devolucion_sin_monto") return { ok: false, codigo: "monto_invalido" };
  const cliente = await clienteDeCobro(c.s, c.cuenta, cobro);
  return cliente ? facturar(c, cobro, cliente, retener, "admin") : { ok: false, codigo: "sin_datos_cliente" };
});
export const globalDelMes = (mes: string) => conContexto(async (c) => {
  if (!esMes(mes)) return { ok: false, codigo: "mes_invalido" };
  if (mes >= mesDe(new Date())) return { ok: false, codigo: "mes_abierto" };
  return emitirGlobal(c, mes, "admin");
});

/** Un pago recibido por fuera (transferencia, efectivo): entra al mismo libro. `intento` evita anotarlo dos veces. */
export const anotarPagoManual = (v: { intento: string; clienteId: string | null; concepto: string; monto: number; formaPago: string; fecha: string }) => conContexto<{ id: string }>(async (c) => {
  if (v.clienteId) { const { data } = await c.s.from("fact_clientes").select("id").eq("cuenta_id", c.cuenta).eq("id", v.clienteId).maybeSingle(); if (!data) return { ok: false, codigo: "cliente_no_encontrado" }; }
  const { data, error } = await c.s.from("fact_cobros").insert({ cuenta_id: c.cuenta, origen: "manual", proveedor: "manual", proveedor_id: v.intento, cliente_id: v.clienteId, concepto: v.concepto, monto: v.monto, forma_pago: v.formaPago, pagado_at: new Date(`${v.fecha}T18:00:00Z`).toISOString() }).select("id").single();
  if (error && error.code !== "23505") return { ok: false, codigo: "error_guardar" };
  if (data) await facturarPendientes(c, { ids: [data.id as string] }, Date.now() + 30_000);
  return { ok: true, data: { id: (data?.id as string) ?? "" } };
});

/** Mover un cobro: fuera de la facturación (ya se facturó por otro lado) o de regreso. */
export const moverCobro = (id: string, a: "excluido" | "pendiente") => conContexto<null>(async (c) => {
  const { data } = await c.s.from("fact_cobros").update({ estado: a, motivo: a === "excluido" ? "quitado_a_mano" : "confirmado", updated_at: ahoraIso() }).eq("cuenta_id", c.cuenta).eq("id", id).in("estado", a === "excluido" ? ["pendiente", "revisar"] : ["excluido", "revisar"]).select("id");
  return data?.length ? { ok: true, data: null } : { ok: false, codigo: "cobro_ocupado" };
});
/** Anotar cuánto se devolvió (transferencias, o cuando PayPal no lo dice). */
export const anotarDevolucion = (id: string, monto: number) => conContexto<null>(async (c) => {
  const cobro = await leerCobro(c, id);
  if (!cobro) return { ok: false, codigo: "cobro_no_encontrado" };
  if (!(monto > 0) || monto > cobro.monto) return { ok: false, codigo: "monto_invalido" };
  const libre = cobro.estado === "pendiente" || cobro.estado === "revisar";
  const { error } = await c.s.from("fact_cobros").update({ devuelto: monto, updated_at: ahoraIso(), ...(libre ? (monto >= cobro.monto ? { estado: "excluido", motivo: "devuelto" } : { estado: "revisar", motivo: "devolucion_parcial" }) : { motivo: null }) }).eq("id", id);
  return error ? { ok: false, codigo: "error_guardar" } : { ok: true, data: null };
});

async function originalCon(c: Contexto, id: string): Promise<{ f: FilaComprobante; cliente: ClienteCompleto } | string> {
  const f = await comprobanteDeCuenta(id);
  if (!f || f.tipo !== "I" || f.estado !== "timbrada" || !f.uuid_sat) return "no_encontrado";
  if (!mismoAmbiente(f)) return "otro_ambiente";
  if (!f.cliente_id || f.origen === "global") return "nota_solo_individual";
  const { data } = await c.s.from("fact_clientes").select(CAMPOS_CLIENTE).eq("id", f.cliente_id).maybeSingle();
  if (!data) return "cliente_no_encontrado";
  // El SAT compara contra lo que se timbró: se usan los datos de la factura, no los que el cliente haya cambiado después.
  const r = f.receptor, base = data as unknown as ClienteCompleto;
  return { f, cliente: r ? { ...base, rfc: r.Rfc ?? base.rfc, razon_social: r.Name ?? base.razon_social, regimen_fiscal: r.FiscalRegime ?? base.regimen_fiscal, codigo_postal: r.TaxZipCode ?? base.codigo_postal } : base };
}
async function relacionados(c: Contexto, id: string): Promise<Array<{ tipo: string; total: number; estado: string }>> {
  const { data, error } = await c.s.from("fact_comprobantes").select("tipo,total,estado").eq("relacionado_id", id).in("estado", ["timbrando", "timbrada", "cancelando"]);
  if (error) throw new Error("cobros_relacionados");
  return (data ?? []).map((x) => ({ tipo: x.tipo as string, total: Number(x.total), estado: x.estado as string }));
}
const sumar = (l: Array<{ total: number }>) => l.reduce((n, x) => n + Math.round(x.total * 100), 0) / 100;

/** Nota de crédito por una devolución. `intento` evita dos por el mismo clic. */
export const notaCredito = (id: string, monto: number, formaPago: string, intento: string) => conContexto<{ id: string; uuid: string }>(async (c) => {
  const o = await originalCon(c, id);
  if (typeof o === "string") return { ok: false, codigo: o };
  if (!c.emisor) return { ok: false, codigo: "sin_emisor" };
  if (monto > Math.round((o.f.total - sumar((await relacionados(c, id)).filter((x) => x.tipo === "E"))) * 100) / 100) return { ok: false, codigo: "monto_invalido" };
  let a: ReturnType<typeof aCuerpoFacturama>;
  try { a = aCuerpoFacturama(notaDeCredito({ original: { uuid: o.f.uuid_sat!, total: o.f.total, items: o.f.conceptos }, cliente: o.cliente, emisor: c.emisor, monto, formaPago })); } catch (e) { return { ok: false, codigo: codigo(e) }; }
  const r = await timbrarFila(c.s, { cuenta: c.cuenta, emisorId: c.emisor.id, clienteId: o.f.cliente_id, tipo: "E", serie: c.emisor.serie, formaPago, metodoPago: "PUE", totales: a.totales, conceptos: a.cuerpo.Items as unknown[], receptor: a.cuerpo.Receiver as Record<string, unknown>, origen: "nota_credito", origenRef: intento, relacionadoId: id, por: "admin" }, a.cuerpo);
  if (r.ok) await enviarComprobante(r.data.id).catch(() => null);
  return r;
});

/** Pago recibido de una factura PPD: timbra su complemento con parcialidad y saldo calculados aquí. */
export const pagoDePpd = (id: string, p: { monto: number; fecha: string; formaPago: string; intento: string }) => conContexto<{ id: string; uuid: string }>(async (c) => {
  const o = await originalCon(c, id);
  if (typeof o === "string") return { ok: false, codigo: o };
  if (o.f.metodo_pago !== "PPD") return { ok: false, codigo: "no_es_ppd" };
  if (!c.emisor) return { ok: false, codigo: "sin_emisor" };
  const rel = await relacionados(c, id);
  // Con un complemento sin confirmar no se sabe el saldo: se espera a que se resuelva.
  if (rel.some((x) => x.estado !== "timbrada")) return { ok: false, codigo: "en_revision" };
  const pagos = rel.filter((x) => x.tipo === "P"), saldo = Math.round((o.f.total - sumar(rel)) * 100) / 100, parcialidad = pagos.length + 1;
  let cuerpo: Record<string, unknown>;
  try { cuerpo = complementoDePago({ original: { uuid: o.f.uuid_sat!, serie: o.f.serie, folio: o.f.folio, total: o.f.total, items: o.f.conceptos }, cliente: o.cliente, emisor: c.emisor, pago: { ...p, parcialidad, saldoAnterior: saldo } }); } catch (e) { return { ok: false, codigo: codigo(e) }; }
  const r = await timbrarFila(c.s, { cuenta: c.cuenta, emisorId: c.emisor.id, clienteId: o.f.cliente_id, tipo: "P", serie: c.emisor.serie, formaPago: p.formaPago, metodoPago: "PPD", totales: { subtotal: 0, descuento: 0, trasladado: 0, retenido: 0, total: p.monto }, conceptos: [cuerpo.Complemento], receptor: cuerpo.Receiver as Record<string, unknown>, origen: "complemento", origenRef: `${id}#${parcialidad}`, relacionadoId: id, parcialidad, por: "admin" }, cuerpo);
  if (r.ok) await enviarComprobante(r.data.id).catch(() => null);
  return r;
});

export const revisarEstado = (id: string) => conContexto<null>(async (c) => { await reconciliar(c); await revisarCancelaciones(c, id); return { ok: true, data: null }; });
export const guardarAjustes = (v: Partial<Ajustes>) => conContexto<null>(async (c) => {
  if (v.auto && faltantes({ llaves: facturamaConfigurado(), sandbox: facturamaEsSandbox(), emisor: !!c.emisor, aj: { ...c.aj, ...v } }).length) return { ok: false, codigo: "falta_configurar" };
  const { error } = await c.s.from("fact_cuentas").update({ ...v, ...(v.auto && !c.aj.auto ? { auto_desde: mesDe(new Date()) } : {}) }).eq("id", c.cuenta);
  return error ? { ok: false, codigo: "error_guardar" } : { ok: true, data: null };
});

/** Lo que muestra el panel: ajustes, pendientes y los cobros recientes con su cliente. */
export async function leerCobros(): Promise<{ ajustes: AjustesCuenta; faltan: string[]; pendientes: Pendiente; cobros: Array<CobroFila & { cliente: string | null; negocio: string | null }> } | null> {
  const c = await contexto();
  if (!c) return null;
  const { data, error } = await c.s.from("fact_cobros").select(CAMPOS_COBRO).eq("cuenta_id", c.cuenta).order("pagado_at", { ascending: false }).order("id").limit(200);
  if (error) return null;
  const cobros = (data ?? []).map(aCobro);
  const esp = [...new Set(cobros.map((x) => x.espacio_id).filter((x): x is string => !!x))];
  const [cl, ne, pendientes] = await Promise.all([
    c.s.from("fact_clientes").select("id,razon_social,espacio_id,contact_id").eq("cuenta_id", c.cuenta).limit(1000),
    esp.length ? c.s.from("asistente_espacios").select("id,nombre").in("id", esp) : Promise.resolve({ data: [] as Array<{ id: string; nombre: string }> }),
    contarPendientes(c.s, c.cuenta),
  ]);
  const nombre = (x: CobroFila) => (cl.data ?? []).find((y) => (x.cliente_id ? y.id === x.cliente_id : x.espacio_id ? y.espacio_id === x.espacio_id : x.contact_id ? y.contact_id === x.contact_id : false))?.razon_social as string | undefined;
  const neg = new Map((ne.data ?? []).map((x) => [x.id as string, x.nombre as string]));
  return { ajustes: c.aj, faltan: faltantes({ llaves: facturamaConfigurado(), sandbox: facturamaEsSandbox(), emisor: !!c.emisor, aj: c.aj }), pendientes, cobros: cobros.map((x) => ({ ...x, cliente: nombre(x) ?? null, negocio: x.espacio_id ? neg.get(x.espacio_id) ?? null : null })) };
}
/** ¿Ya factura sola? Mientras no, no se le ofrece la factura automática a ningún cliente. */
export async function facturacionLista(): Promise<boolean> {
  try { const c = await contexto(); return !!c && puedeSola(c); } catch { return false; }
}
