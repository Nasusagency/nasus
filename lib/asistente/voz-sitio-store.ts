import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { registrarConsumo } from "@/lib/consumo/log";
import { liveModels } from "@/lib/live/config";
import { abrirVoz } from "@/lib/live/sesion";
import * as store from "./store";
import { calcularStock, evaluarPrueba } from "./core";
import { gastoMesMxn } from "./esquema-store";
import { estadoPresupuesto } from "./presupuesto";
import { catalogo } from "./whatsapp-ia";
import { VOZ_PRODUCTOS, incluyeVoz, instruccionesVoz, topesVoz } from "./voz-sitio";

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

export const vozSitioLista = () => process.env.ASISTENTE_VOZ_SITIO === "true" && !!process.env.OPENAI_API_KEY;

export interface ConfigVoz { activa: boolean; instrucciones: string | null; precios: boolean }
export async function configVoz(espacioId: string): Promise<ConfigVoz> {
  const { data, error } = await db().from("asistente_espacios").select("voz_activa,voz_instrucciones,voz_precios").eq("id", espacioId).single();
  if (error) throw new Error("asistente_voz_lectura");
  return { activa: !!data.voz_activa, instrucciones: data.voz_instrucciones as string | null, precios: !!data.voz_precios };
}
export async function guardarVoz(espacioId: string, c: ConfigVoz): Promise<void> {
  const { error } = await db().from("asistente_espacios").update({ voz_activa: c.activa, voz_instrucciones: c.instrucciones, voz_precios: c.precios }).eq("id", espacioId);
  if (error) throw new Error("asistente_voz_guardar");
}
/** Minutos usados este mes (hora de México), hacia arriba. */
export async function minutosVozMes(espacioId: string): Promise<number> {
  const mes = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }).slice(0, 7);
  const { data } = await db().from("asistente_voz_sesiones").select("segundos").eq("espacio_id", espacioId).gte("created_at", `${mes}-01T06:00:00Z`).limit(1000);
  return Math.ceil((data ?? []).reduce((s, r) => s + Number(r.segundos), 0) / 60);
}

/** Lo mínimo para decidir si una página pública puede ofrecer la voz de ese negocio. */
export async function vozPorClave(clave: string): Promise<{ id: string; nombre: string } | null> {
  if (!vozSitioLista()) return null;
  const { data } = await db().from("asistente_espacios").select("id,nombre,plan,estado,prueba_vence_at,mp_estado,limite_movimientos,voz_activa").eq("form_clave", clave).maybeSingle();
  if (!data?.voz_activa || !incluyeVoz(data.plan) || !evaluarPrueba(data as Parameters<typeof evaluarPrueba>[0], 0).permitido) return null;
  return { id: data.id as string, nombre: data.nombre as string };
}

/** Reserva minutos y abre la conversación. Falla cerrado: sin reserva no se llama a OpenAI. */
export async function abrirVozNegocio(espacioId: string, sdp: string, ipHash: string): Promise<{ ok: true; sdp: string; maxSeconds: number } | { ok: false; motivo: string }> {
  const t = topesVoz();
  const [espacio, gasto] = await Promise.all([store.getEspacio(espacioId), gastoMesMxn(espacioId).catch(() => 0)]);
  if (estadoPresupuesto(espacio.plan, gasto) === "tope") return { ok: false, motivo: "mes" };
  const { data, error } = await db().rpc("asistente_voz_reservar", { p_espacio: espacioId, p_ip_hash: ipHash, p_segundos: t.sesion, p_ip_max: t.porPersonaDia, p_dia_max: t.diaSeg, p_mes_max: t.mesSeg });
  const r = (Array.isArray(data) ? data[0] : data) as { ok?: boolean; motivo?: string; sesion?: string } | null;
  if (error || !r) { console.error("[asistente/voz] reservar"); return { ok: false, motivo: "no_disponible" }; }
  if (!r.ok || !r.sesion) return { ok: false, motivo: r.motivo ?? "no_disponible" };
  let respuesta: string | null = null;
  try {
    const [cfg, productos, movs] = await Promise.all([configVoz(espacioId), store.listarProductos(espacioId), store.listarMovimientos(espacioId)]);
    const i = instruccionesVoz({ negocio: espacio.nombre, sector: espacio.sector, instrucciones: cfg.instrucciones, catalogo: catalogo(calcularStock(productos, movs), cfg.precios).split("\n").slice(0, VOZ_PRODUCTOS).join("\n") });
    respuesta = await abrirVoz(sdp, i.voz, i.respaldo);
  } catch { console.error("[asistente/voz] abrir"); }
  if (!respuesta) {
    await db().from("asistente_voz_sesiones").delete().eq("id", r.sesion).eq("espacio_id", espacioId);
    return { ok: false, motivo: "no_disponible" };
  }
  registrarConsumo({ provider: "openai", model: liveModels().model, feature: "asistente_voz_sitio", seconds: t.sesion, cliente: espacioId });
  return { ok: true, sdp: respuesta, maxSeconds: t.sesion };
}
