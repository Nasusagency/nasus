import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
import { SERVICIOS, type EstadoSolicitud, type ServicioId } from "./conexiones";

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_supabase");
  return c;
}

export interface Solicitud { id: string; espacio_id: string; servicio: ServicioId; estado: EstadoSolicitud; dato: string | null; nota: string | null; motivo: string | null; updated_at: string }
const COLS = "id,espacio_id,servicio,estado,dato,nota,motivo,updated_at";

export async function solicitudesDe(espacioId: string): Promise<Solicitud[]> {
  const { data, error } = await db().from("asistente_conexiones").select(COLS).eq("espacio_id", espacioId);
  if (error) throw new Error("asistente_conexiones_lectura");
  return (data ?? []) as Solicitud[];
}

export async function cuentasAnunciosDe(espacioId: string): Promise<{ meta_ad_account_id: string | null; google_ads_customer_id: string | null; anuncios_error: string | null; anuncios_sync_at: string | null }> {
  const { data } = await db().from("asistente_espacios").select("meta_ad_account_id,google_ads_customer_id,anuncios_error,anuncios_sync_at").eq("id", espacioId).maybeSingle();
  return (data as never) ?? { meta_ad_account_id: null, google_ads_customer_id: null, anuncios_error: null, anuncios_sync_at: null };
}

/** El negocio pide una conexión. Avisa a la agencia (sin el ID completo). */
export async function solicitar(espacio: { id: string; nombre: string }, servicio: ServicioId, dato: string | null, nota: string): Promise<void> {
  const { error } = await db().from("asistente_conexiones").upsert({
    espacio_id: espacio.id, servicio, estado: "solicitada", dato, nota: nota || null, motivo: null, updated_at: new Date().toISOString(),
  }, { onConflict: "espacio_id,servicio" });
  if (error) throw new Error("asistente_conexion_guardar");
  const nombre = SERVICIOS.find((s) => s.id === servicio)?.nombre ?? servicio;
  const sitio = (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
  await avisarAdmin(`🔌 ${espacio.nombre.slice(0, 80)} pidió conectar ${nombre} (Nasus Assistant). Revísalo en /admin/asistente.`, {
    motivo: `Conectar ${nombre}`.slice(0, 60), contacto: espacio.nombre.slice(0, 60), enlace: `${sitio}/admin/asistente`,
  }).catch(() => null);
}

export async function cancelar(espacioId: string, servicio: ServicioId): Promise<void> {
  const { error } = await db().from("asistente_conexiones").delete().eq("espacio_id", espacioId).eq("servicio", servicio).eq("estado", "solicitada");
  if (error) throw new Error("asistente_conexion_cancelar");
}

// ── Agencia ─────────────────────────────────────────────────────────────────

export async function solicitudesPendientes(): Promise<Solicitud[]> {
  const { data, error } = await db().from("asistente_conexiones").select(COLS).eq("estado", "solicitada").order("updated_at").limit(500);
  if (error) throw new Error("asistente_conexiones_lectura");
  return (data ?? []) as Solicitud[];
}

/** La agencia cierra la solicitud: atendida (ya conectada o en contacto) o rechazada con motivo para el cliente. */
export async function resolver(espacioId: string, servicio: ServicioId, estado: "atendida" | "rechazada", motivo: string | null): Promise<void> {
  const { error } = await db().from("asistente_conexiones").update({ estado, motivo, updated_at: new Date().toISOString() }).eq("espacio_id", espacioId).eq("servicio", servicio);
  if (error) throw new Error("asistente_conexion_resolver");
}
