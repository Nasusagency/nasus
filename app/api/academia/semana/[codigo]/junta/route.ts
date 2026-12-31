import { cookies } from "next/headers";
import { after } from "next/server";
import { avisa, avisaCadaRato } from "@/lib/academia/avisos-store";
import { hacerEnSala, verSala, type RespuestaJunta } from "@/lib/academia/junta-store";
import { esCodigo, galleta } from "@/lib/academia/semana-store";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { mismoOrigen } from "@/lib/simulador/flujo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ codigo: string }> };
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });
const noHay = () => json({ error: "Esa junta no existe." }, 404);
/** Así son los nombres de los acuerdos (0110). Si no es de esa partida, `puedeJunta` no lo deja pasar. */
const esAcuerdo = (id: string) => /^[a-z-]{3,20}$/.test(id) && id !== "linea";
const falla = (err: unknown) => { console.error("[academia] junta", err instanceof Error ? err.message.slice(0, 40) : "error"); return json({ error: "Se cortó la conexión. Intenta otra vez." }, 502); };
/** Quien no trae una cookie buena puede estar adivinando códigos: se cuenta con las demás visitas sin entrar. */
async function contestar(req: Request, r: RespuestaJunta | "nadie" | null) {
  if ((!r || r === "nadie") && !(await permitirUso("academia-codigo", ipDe(req.headers), 1_500, 3_600_000))) return json({ error: "Demasiados intentos. Espera un rato." }, 429);
  return !r ? noHay() : r === "nadie" ? json({ error: "Entra otra vez a la partida." }, 401) : json(r, r.error ? 409 : 200);
}

/** La sala de una junta, desde el celular de cada quien: la cookie dice qué puesto es y solo recibe lo suyo. */
export async function GET(req: Request, { params }: Ctx) {
  const { codigo } = await params, id = new URL(req.url).searchParams.get("id") ?? "";
  if (!esCodigo(codigo) || !esAcuerdo(id)) return noHay();
  try {
    const r = await verSala(codigo, id, (await cookies()).get(galleta(codigo))?.value);
    // A alguien se le apagó la pantalla o se salió: el reloj está detenido y hay que buscarle ya, no en la siguiente vuelta.
    if (r && r !== "nadie" && r.dentro && r.junta.etapa !== "fin" && r.junta.gente.some((g) => g.falta)) after(() => avisaCadaRato(codigo));
    return await contestar(req, r);
  } catch (err) { return falla(err); }
}
export async function POST(req: Request, { params }: Ctx) {
  const { codigo } = await params;
  if (!esCodigo(codigo)) return noHay();
  if (!mismoOrigen(req)) return json({ error: "origen" }, 403);
  const b = await req.json().catch(() => null) as (Record<string, unknown> & { a: string }) | null;
  if (!b || typeof b.a !== "string" || typeof b.id !== "string" || !esAcuerdo(b.id)) return json({ error: "datos" }, 400);
  try {
    const r = await hacerEnSala(codigo, b.id, (await cookies()).get(galleta(codigo))?.value, b);
    if (["abrir", "entrar", "salir"].includes(b.a) && r && r !== "nadie" && !r.error) after(() => avisa(codigo));
    return await contestar(req, r);
  } catch (err) { return falla(err); }
}
