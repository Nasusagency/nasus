import { cookies } from "next/headers";
import { entregaBasica } from "@/lib/academia/resultado-store";
import { esCodigo, galleta, quienEs } from "@/lib/academia/semana-store";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });

/** Cómo le fue a quien pregunta, cuando ya terminó: solo lo suyo y solo lo básico. Lo completo no sale hacia su celular. */
export async function GET(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params, c = (await cookies()).get(galleta(codigo))?.value, nada = () => json({ error: "Tu resultado sale aquí cuando termine la semana." }, 404);
  if (!esCodigo(codigo)) return nada();
  try {
    const hoja = c ? await entregaBasica(codigo, (e) => (e.fase === "final" ? quienEs(e, c) : null)) : null;
    if (hoja) return json({ hoja });
    // Sin una cookie buena puede ser alguien adivinando códigos: se cuenta igual que al entrar.
    return (await permitirUso("academia-codigo", ipDe(req.headers), 1_500, 3_600_000)) ? nada() : json({ error: "Demasiados intentos. Espera un rato." }, 429);
  } catch (err) { console.error("[academia] resultado", err instanceof Error ? err.message.slice(0, 40) : "error"); return json({ error: "Se cortó la conexión. Intenta otra vez." }, 502); }
}
