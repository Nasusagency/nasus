import "server-only";
/**
 * Cobro con enlace de Mercado Pago (caja, fase 3b). La venta espera aquí hasta que Mercado Pago confirma el pago
 * en la cuenta del negocio; entonces se registra como venta de caja (forma «mercadopago», con su `venta_id`) y
 * baja el inventario. Si nunca se paga, no se registra nada. Errores: solo códigos.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import { evaluarPrueba } from "./core";
import * as store from "./store";
import type { Espacio } from "./store";
import { pagoCubreCobro, type VentaValida } from "./caja";
import { registrarVentaCaja } from "./caja-store";
import { facturarSiSiempre } from "./facturas-auto";
import { buscarPagosMp, crearPreferenciaMp, cuentaMpDe, leerPagoMp, mpNegocioConfigurado } from "./mercadopago-negocio";
import { createServiceClient } from "@/lib/supabase/service";

const MAX_PENDIENTES = 20;
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const secreto = () => process.env.ADMIN_JWT_SECRET || "";
const firma = (id: string) => createHmac("sha256", secreto()).update(`asistente-mp-cobro:${id}`).digest("base64url");
export function firmaValida(id: string, t: string | null): boolean {
  if (!secreto() || !t || !/^[0-9a-f-]{36}$/.test(id)) return false;
  const a = Buffer.from(firma(id)), b = Buffer.from(t);
  return a.length === b.length && timingSafeEqual(a, b);
}

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

export type EstadoCobro = "pendiente" | "registrando" | "pagado" | "cancelado" | "error";
interface FilaCobro { id: string; espacio_id: string; venta_id: string; venta: VentaValida; monto: number; estado: EstadoCobro; error: string | null; enlace: string | null; creado_por: string; folio: number | null; revisado_at: string | null; created_at: string }
const COLS = "id,espacio_id,venta_id,venta,monto,estado,error,enlace,creado_por,folio,revisado_at,created_at";

export type ResultadoCobro = { ok: true; id: string; enlace: string; qr: string; monto: number } | { ok: false; codigo: string };

/** Crea el cobro y su enlace. Solo contado con todos los precios; revisa la prueba antes de mandar a pagar. */
export async function crearCobroMp(espacio: Espacio, numero: string, v: VentaValida): Promise<ResultadoCobro> {
  if (!mpNegocioConfigurado()) return { ok: false, codigo: "mp_no_conectado" };
  if (v.forma !== "contado") return { ok: false, codigo: "mp_solo_contado" };
  if (v.total <= 0 || v.lineas.some((l) => l.precio == null)) return { ok: false, codigo: "mp_sin_precio" };
  const cuenta = await cuentaMpDe(espacio.id);
  if (!cuenta || cuenta.estado !== "conectada") return { ok: false, codigo: "mp_no_conectado" };
  const estado = evaluarPrueba(espacio, await store.contarMovimientos(espacio.id));
  if (!estado.permitido) return { ok: false, codigo: "bloqueado" };
  if (Number.isFinite(estado.restantes) && v.lineas.length > estado.restantes) return { ok: false, codigo: "cupo" };
  const pend = await db().from("asistente_cobros_mp").select("id", { count: "exact", head: true }).eq("espacio_id", espacio.id).eq("estado", "pendiente");
  if (pend.error) throw new Error("asistente_cobro_lectura");
  if ((pend.count ?? 0) >= MAX_PENDIENTES) return { ok: false, codigo: "mp_demasiados" };

  const venta: VentaValida = { ...v, formaPago: "mercadopago" };
  const ins = await db().from("asistente_cobros_mp").insert({ espacio_id: espacio.id, venta, monto: v.total, creado_por: numero }).select("id").single();
  if (ins.error || !ins.data) throw new Error("asistente_cobro_escritura");
  const id = ins.data.id as string;
  try {
    const titulo = `${espacio.nombre} · venta`;
    const pref = await crearPreferenciaMp(espacio.id, cuenta, { cobroId: id, titulo, monto: v.total, avisoUrl: `${sitio()}/api/asistente/mp/aviso?c=${id}&t=${firma(id)}` });
    const up = await db().from("asistente_cobros_mp").update({ mp_preference_id: pref.id, enlace: pref.enlace, updated_at: new Date().toISOString() }).eq("id", id);
    if (up.error) throw new Error("asistente_cobro_escritura");
    const qr = await QRCode.toString(pref.enlace, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    return { ok: true, id, enlace: pref.enlace, qr, monto: v.total };
  } catch (err) {
    await db().from("asistente_cobros_mp").delete().eq("id", id).eq("estado", "pendiente");
    const c = err instanceof Error ? err.message : "";
    return { ok: false, codigo: c === "mp_sin_permiso" || c === "mp_sin_token" ? "mp_sin_permiso" : "mp_fallo" };
  }
}

async function leer(espacioId: string, id: string): Promise<FilaCobro | null> {
  const { data, error } = await db().from("asistente_cobros_mp").select(COLS).eq("espacio_id", espacioId).eq("id", id).maybeSingle();
  if (error) throw new Error("asistente_cobro_lectura");
  return (data as FilaCobro | null) ?? null;
}

/**
 * Registra la venta de un cobro pagado. Solo una vez: se toma la fila con un UPDATE condicional (pendiente o
 * cancelado: si lo cancelaron y aun así pagaron, el dinero llegó y la venta se registra).
 */
async function confirmar(cobro: FilaCobro, pagoId: string): Promise<EstadoCobro> {
  const toma = await db().from("asistente_cobros_mp").update({ estado: "registrando", mp_payment_id: pagoId, updated_at: new Date().toISOString() })
    .eq("id", cobro.id).in("estado", ["pendiente", "cancelado"]).select("id");
  if (toma.error) throw new Error("asistente_cobro_escritura");
  if (!toma.data?.length) return (await leer(cobro.espacio_id, cobro.id))?.estado ?? "error";
  const espacio = await store.getEspacio(cobro.espacio_id);
  const r = await registrarVentaCaja(espacio, cobro.creado_por, cobro.venta, { ventaId: cobro.venta_id }).catch(() => ({ ok: false as const, codigo: "fallo" }));
  const fin = r.ok ? { estado: "pagado", folio: r.folio, pagado_at: new Date().toISOString(), error: null } : { estado: "error", error: `registro_${r.codigo}`.slice(0, 60), pagado_at: new Date().toISOString() };
  await db().from("asistente_cobros_mp").update({ ...fin, updated_at: new Date().toISOString() }).eq("id", cobro.id).eq("estado", "registrando");
  if (r.ok) await facturarSiSiempre(espacio, cobro.venta_id, cobro.venta.cliente);
  return fin.estado as EstadoCobro;
}

/** Aviso de Mercado Pago (URL firmada con el id del cobro). El cuerpo no decide nada: se consulta el pago. */
export async function procesarAvisoMp(cobroId: string, pagoId: string): Promise<void> {
  const { data, error } = await db().from("asistente_cobros_mp").select(COLS).eq("id", cobroId).maybeSingle();
  if (error) throw new Error("asistente_cobro_lectura");
  const cobro = data as FilaCobro | null;
  if (!cobro || cobro.estado === "pagado" || cobro.estado === "registrando" || cobro.estado === "error") return;
  const cuenta = await cuentaMpDe(cobro.espacio_id);
  if (!cuenta) return;
  const pago = await leerPagoMp(cobro.espacio_id, cuenta, pagoId);
  if (pago && pagoCubreCobro(pago, cobro, cuenta.mp_user_id)) await confirmar(cobro, pago.id);
}

/**
 * Estado para la caja (consulta cada pocos segundos mientras se espera). Si sigue pendiente, cada 8 s se busca el
 * pago en Mercado Pago por si el aviso no llegó.
 */
export async function estadoCobroMp(espacio: Espacio, id: string): Promise<{ estado: EstadoCobro; folio: number | null; error: string | null; ventaId: string } | null> {
  const cobro = await leer(espacio.id, id);
  if (!cobro) return null;
  if (cobro.estado === "pendiente" && (!cobro.revisado_at || Date.now() - Date.parse(cobro.revisado_at) > 8_000)) {
    await db().from("asistente_cobros_mp").update({ revisado_at: new Date().toISOString() }).eq("id", id);
    const cuenta = await cuentaMpDe(espacio.id);
    const pago = cuenta ? (await buscarPagosMp(espacio.id, cuenta, id)).find((p) => pagoCubreCobro(p, cobro, cuenta.mp_user_id)) : undefined;
    if (pago) {
      await confirmar(cobro, pago.id);
      const otra = await leer(espacio.id, id);
      return otra ? { estado: otra.estado, folio: otra.folio, error: otra.error, ventaId: otra.venta_id } : null;
    }
  }
  return { estado: cobro.estado, folio: cobro.folio, error: cobro.error, ventaId: cobro.venta_id };
}

/** Cancelar un enlace sin pagar (si después pagan, la venta igual se registra). Equipo: solo los suyos. */
export async function cancelarCobroMp(espacio: Espacio, id: string, numero: string, rol: string): Promise<{ ok: true } | { ok: false; codigo: string }> {
  const cobro = await leer(espacio.id, id);
  if (!cobro || cobro.estado !== "pendiente") return { ok: false, codigo: "cobro_no_encontrado" };
  if (rol === "equipo" && cobro.creado_por !== numero) return { ok: false, codigo: "sin_permiso" };
  const r = await db().from("asistente_cobros_mp").update({ estado: "cancelado", updated_at: new Date().toISOString() }).eq("id", id).eq("estado", "pendiente");
  if (r.error) throw new Error("asistente_cobro_escritura");
  return { ok: true };
}
