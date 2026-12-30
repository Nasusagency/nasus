import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import { alCorriente, type Paso, type Semana } from "./semana";

/** Partidas de «La semana» (`academia_semanas`, 0110). Nunca escribe en consola lo que pasa en una partida. */
const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";
export const esCodigo = (v: unknown): v is string => typeof v === "string" && /^[a-z2-9]{7}$/.test(v);
export const huella = (llave: string) => createHash("sha256").update(llave).digest("hex");
export const nuevaLlave = () => randomBytes(24).toString("base64url");
export const galleta = (codigo: string) => `nasus_semana_${codigo}`;
const base = () => { const c = createServiceClient(); if (!c) throw new Error("sin_base"); return c; };

export async function crearSemana(estado: Semana): Promise<string> {
  const codigo = Array.from({ length: 7 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
  const { error } = await base().from("academia_semanas").insert({ codigo, estado });
  if (error) throw new Error(error.code || "crear");
  return codigo;
}
export async function borrarSemana(codigo: string): Promise<void> {
  const { error } = await base().from("academia_semanas").delete().eq("codigo", codigo);
  if (error) throw new Error(error.code || "borrar");
}
export async function listaSemanas(): Promise<{ codigo: string; estado: Semana }[]> {
  const { data, error } = await base().from("academia_semanas").select("codigo, estado").order("creada_at", { ascending: false }).limit(20);
  if (error) throw new Error(error.code || "lista");
  const ahora = Date.now();
  return (data ?? []).map((x) => ({ codigo: x.codigo as string, estado: alCorriente(x.estado as Semana, ahora) }));
}
async function leer(codigo: string): Promise<{ estado: Semana; version: number } | null> {
  const { data, error } = await base().from("academia_semanas").select("estado, version").eq("codigo", codigo).maybeSingle();
  if (error) throw new Error(error.code || "leer");
  return data as { estado: Semana; version: number } | null;
}

/**
 * Lee la partida, la pone al corriente con la hora y le aplica `hacer`. Si alguien más guardó en medio, vuelve a empezar
 * con lo nuevo: dos firmas a la vez nunca se pisan. Regresa null si la partida no existe.
 */
export async function conSemana(codigo: string, hacer?: (e: Semana) => Paso): Promise<Paso | null> {
  for (let i = 0; i < 8; i++) {
    const f = await leer(codigo);
    if (!f) return null;
    const hoy = alCorriente(f.estado, Date.now()), r = hacer ? hacer(hoy) : { e: hoy };
    if (r.e === f.estado) return r;
    const { data, error } = await base().from("academia_semanas").update({ estado: r.e, version: f.version + 1, actualizada_at: new Date().toISOString() }).eq("codigo", codigo).eq("version", f.version).select("codigo");
    if (error) throw new Error(error.code || "guardar");
    if (data?.length) return r;
    await new Promise((ok) => setTimeout(ok, 20 + Math.random() * 60 * (i + 1)));
  }
  throw new Error("ocupada");
}

/** Quién es, según la cookie de ese celular. Se compara contra la huella guardada, no contra la llave. */
export function quienEs(e: Semana, cookie: string | undefined): Puesto | null {
  const [p, llave] = (cookie ?? "").split("."), puesto = LISTA_PUESTOS.find((x) => x === p);
  return puesto && llave && e.jugadores[puesto]?.llave === huella(llave) ? puesto : null;
}
