import { cookies } from "next/headers";
import { apagar, prender } from "@/lib/academia/avisos-store";
import { conSemana, esCodigo, galleta, quienEs } from "@/lib/academia/semana-store";
import { leerAparato, llavePublica } from "@/lib/push/web-push";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { mismoOrigen } from "@/lib/simulador/flujo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ codigo: string }> };
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });

/** La llave que el navegador necesita para poder recibir avisos. No es secreta. */
export async function GET() { const publica = llavePublica(); return publica ? json({ publica }) : json({ error: "Los avisos no están listos." }, 503); }

/** Prender o apagar los avisos en este aparato. La cookie dice quién es. */
export async function POST(req: Request, { params }: Ctx) {
  const { codigo } = await params;
  if (!esCodigo(codigo)) return json({ error: "Esa partida no existe." }, 404);
  if (!mismoOrigen(req)) return json({ error: "origen" }, 403);
  const b = await req.json().catch(() => null) as { a?: unknown; sub?: unknown; prueba?: unknown } | null, c = (await cookies()).get(galleta(codigo))?.value;
  try {
    const s = await conSemana(codigo), p = s && quienEs(s.e, c);
    if (!p) return (await permitirUso("academia-codigo", ipDe(req.headers), 1_500, 3_600_000)) ? json({ error: "Entra otra vez a la partida." }, 401) : json({ error: "Demasiados intentos. Espera un rato." }, 429);
    const aparato = leerAparato(b?.sub);
    if (!aparato || (b?.a !== "prender" && b?.a !== "apagar")) return json({ error: "Este navegador no deja mandarte avisos." }, 400);
    if (b.a === "apagar") { await apagar(codigo, aparato.endpoint); return json({ ok: true }); }
    if (!(await permitirUso("academia-avisos", `${codigo}.${p}`, 40, 3_600_000))) return json({ error: "Demasiados intentos. Espera un rato." }, 429);
    return json({ ok: await prender(codigo, p, aparato, b.prueba === true) });
  } catch (err) { console.error("[academia] prender", err instanceof Error ? err.message.slice(0, 40) : "error"); return json({ error: "Se cortó la conexión. Intenta otra vez." }, 502); }
}
