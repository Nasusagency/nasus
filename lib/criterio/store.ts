import "server-only";
import { base, espera, huella, nuevoCodigo } from "@/lib/academia/llaves";
import { CASOS } from "./casos";
import type { Paso, Sesion } from "./sesion";

/** Sesiones de Nasus Criterio (`criterio_sesiones`, migración 0114). Nunca escribe en consola lo que alguien puso. */
export const galleta = (codigo: string) => `nasus_criterio_${codigo}`;
const falla = (error: { code?: string } | null, que: string) => { if (error) throw new Error(error.code || que); };

export async function crearSesion(estado: Sesion): Promise<string> {
  const codigo = nuevoCodigo(), { error } = await base().from("criterio_sesiones").insert({ codigo, estado });
  falla(error, "crear"); return codigo;
}
export async function borrarSesion(codigo: string): Promise<void> {
  const { error } = await base().from("criterio_sesiones").delete().eq("codigo", codigo); falla(error, "borrar");
}
/** Las últimas. Una sesión de un caso que ya no está en el código no se puede abrir, pero sí borrar. */
export async function listaSesiones(): Promise<{ codigo: string; creada: string; estado: Sesion }[]> {
  const { data, error } = await base().from("criterio_sesiones").select("codigo, creada_at, estado").order("creada_at", { ascending: false }).limit(30);
  falla(error, "lista"); return (data ?? []).map((x) => ({ codigo: x.codigo as string, creada: x.creada_at as string, estado: x.estado as Sesion })).filter((x) => CASOS.some((c) => c.id === x.estado.caso));
}
/** En qué versión va, sin traer la sesión: es lo que preguntan las pantallas cada pocos segundos. */
export async function versionDe(codigo: string): Promise<number | null> {
  const { data, error } = await base().from("criterio_sesiones").select("version").eq("codigo", codigo).maybeSingle();
  falla(error, "version"); return (data as { version: number } | null)?.version ?? null;
}

/** Lee la sesión y le aplica `hacer`. Si alguien guardó en medio, vuelve a empezar con lo nuevo: dos respuestas a la vez no se pisan. Null = no existe. */
export async function conSesion<R extends Paso>(codigo: string, hacer: (e: Sesion) => R): Promise<{ r: R; version: number } | null> {
  for (let i = 0; i < 8; i++) {
    const { data, error } = await base().from("criterio_sesiones").select("estado, version").eq("codigo", codigo).maybeSingle();
    falla(error, "leer"); if (!data) return null;
    const f = data as { estado: Sesion; version: number }, r = hacer(f.estado);
    if (r.e === f.estado) return { r, version: f.version };
    const g = await base().from("criterio_sesiones").update({ estado: r.e, version: f.version + 1, actualizada_at: new Date().toISOString() }).eq("codigo", codigo).eq("version", f.version).select("version");
    falla(g.error, "guardar"); if (g.data?.length) return { r, version: f.version + 1 };
    await espera(i);
  }
  throw new Error("ocupada");
}

/** Quién es, según la cookie de su aparato. */
export function quienEs(e: Sesion, cookie: string | undefined): string | null {
  const [id, llave] = (cookie ?? "").split("."), p = e.personas.find((q) => q.id === id);
  return p?.llave && llave && p.llave === huella(llave) ? p.id : null;
}
