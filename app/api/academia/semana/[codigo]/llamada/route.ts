import { cookies } from "next/headers";
import { after } from "next/server";
import { avisa, volvio } from "@/lib/academia/avisos-store";
import { esSesion } from "@/lib/academia/linea";
import { hacerLlamada, verLlamadas, type RespuestaLinea } from "@/lib/academia/linea-store";
import { esCodigo, galleta } from "@/lib/academia/semana-store";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { mismoOrigen } from "@/lib/simulador/flujo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ codigo: string }> };
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });
const noHay = () => json({ error: "Esa partida no existe o ya se borró." }, 404);
const falla = (err: unknown) => { console.error("[academia] llamada", err instanceof Error ? err.message.slice(0, 40) : "error"); return json({ error: "Se cortó la conexión. Intenta otra vez." }, 502); };
/** Quien no trae una cookie buena puede estar adivinando códigos: se cuenta con las demás visitas sin entrar. */
async function contestar(req: Request, r: RespuestaLinea | "nadie" | "datos" | null) {
  if (r === "datos") return json({ error: "No se pudo." }, 400);
  if ((!r || r === "nadie") && !(await permitirUso("academia-codigo", ipDe(req.headers), 1_500, 3_600_000))) return json({ error: "Demasiados intentos. Espera un rato." }, 429);
  return !r ? noHay() : r === "nadie" ? json({ error: "Entra otra vez a la partida." }, 401) : json(r, r.error ? 409 : 200);
}

/** Las llamadas entre compañeros. La cookie dice quién es; `s` distingue este celular de otro de la misma persona. */
export async function GET(req: Request, { params }: Ctx) {
  const { codigo } = await params, q = new URL(req.url).searchParams, s = q.get("s"), visto = Number(q.get("v") ?? 0), enfrente = !q.has("o");
  if (!esCodigo(codigo)) return noHay();
  if (!esSesion(s) || !Number.isSafeInteger(visto) || visto < 0) return json({ error: "datos" }, 400);
  try { return await contestar(req, await verLlamadas(codigo, (await cookies()).get(galleta(codigo))?.value, s, visto, enfrente, (p) => after(() => volvio(codigo, p)))); } catch (err) { return falla(err); }
}
export async function POST(req: Request, { params }: Ctx) {
  const { codigo } = await params;
  if (!esCodigo(codigo)) return noHay();
  if (!mismoOrigen(req)) return json({ error: "origen" }, 403);
  const b = await req.json().catch(() => null) as (Record<string, unknown> & { a: string; s: string }) | null;
  if (!b || typeof b.a !== "string" || !esSesion(b.s)) return json({ error: "datos" }, 400);
  try {
    const r = await hacerLlamada(codigo, (await cookies()).get(galleta(codigo))?.value, b);
    if (b.a === "marcar" && r && typeof r !== "string" && !r.error) after(() => avisa(codigo));
    return await contestar(req, r);
  } catch (err) { return falla(err); }
}
