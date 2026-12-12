import "server-only";
/**
 * Cuentas de redes del negocio (asistente_redes_cuentas). Tokens solo en Vault; aquí id, nombre visible y estado.
 * Todo filtrado por espacio_id. Nunca en consola (solo códigos).
 */
import { createServiceClient } from "@/lib/supabase/service";
import { claveVault, type CuentaConectada, type RedId } from "./redes";

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_supabase");
  return c;
}

export interface CuentaRed { id: string; red: RedId; cuenta_id: string; nombre: string | null; estado: "conectada" | "con_error"; error: string | null; token_expira_at: string | null; updated_at: string }
const COLS = "id,red,cuenta_id,nombre,estado,error,token_expira_at,updated_at";

export async function cuentasRedesDe(espacioId: string): Promise<CuentaRed[]> {
  const { data, error } = await db().from("asistente_redes_cuentas").select(COLS).eq("espacio_id", espacioId).order("created_at");
  if (error) throw new Error("asistente_redes_lectura");
  return (data ?? []) as CuentaRed[];
}

/** Guarda las cuentas que regresó el proveedor: primero el token en Vault, luego la fila. */
export async function guardarCuentas(espacioId: string, miembroId: string | null, cuentas: CuentaConectada[]): Promise<number> {
  let n = 0;
  for (const c of cuentas) {
    const { error: ev } = await db().rpc("asistente_redes_token_guardar", { clave: claveVault(espacioId, c.red, c.cuentaId), token: JSON.stringify(c.token) });
    if (ev) throw new Error("asistente_redes_vault");
    const { error } = await db().from("asistente_redes_cuentas").upsert({
      espacio_id: espacioId, red: c.red, cuenta_id: c.cuentaId, nombre: c.nombre, estado: "conectada", error: null,
      token_expira_at: c.token.expira ?? null, conectada_por: miembroId, updated_at: new Date().toISOString(),
    }, { onConflict: "espacio_id,red,cuenta_id" });
    if (error) throw new Error("asistente_redes_guardar");
    n++;
  }
  return n;
}

/** Desconecta: borra la fila; el trigger de la migración 0064 borra su token de Vault. */
export async function desconectar(espacioId: string, cuentaRowId: string): Promise<boolean> {
  const { data, error } = await db().from("asistente_redes_cuentas").delete().eq("espacio_id", espacioId).eq("id", cuentaRowId).select("id");
  if (error) throw new Error("asistente_redes_borrar");
  return (data ?? []).length > 0;
}

/** Para publicar (fase siguiente): token de una cuenta del espacio. */
export async function tokenDe(espacioId: string, red: RedId, cuentaId: string): Promise<CuentaConectada["token"] | null> {
  const { data, error } = await db().rpc("asistente_redes_token_leer", { clave: claveVault(espacioId, red, cuentaId) });
  if (error || typeof data !== "string") return null;
  try { return JSON.parse(data); } catch { return null; }
}

/** ¿El miembro sigue en el espacio como dueño o encargado? (se revisa otra vez al regresar de la red). */
export async function miembroPuedeConectar(espacioId: string, miembroId: string): Promise<boolean> {
  const { data, error } = await db().from("asistente_miembros").select("rol").eq("espacio_id", espacioId).eq("id", miembroId).maybeSingle();
  if (error) throw new Error("asistente_redes_miembro");
  return data?.rol === "dueno" || data?.rol === "encargado";
}
