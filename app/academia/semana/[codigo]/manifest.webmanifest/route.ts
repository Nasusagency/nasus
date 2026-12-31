import { ACADEMY } from "@/lib/academia/niveles";
import { esCodigo } from "@/lib/academia/semana-store";

/** Para poder agregar la partida a la pantalla de inicio: abre directo ahí y, en iPhone, es lo que permite recibir avisos. */
export async function GET(_req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params, aqui = `/academia/semana/${codigo}`, icono = (a: string, n: number, purpose = "any") => ({ src: `/academia/${a}.png`, sizes: `${n}x${n}`, type: "image/png", purpose });
  if (!esCodigo(codigo)) return new Response(null, { status: 404 });
  return new Response(JSON.stringify({
    id: aqui, name: ACADEMY, short_name: ACADEMY, description: "Un trabajo de verdad, con tu equipo.", lang: "es-MX", start_url: aqui, scope: aqui, display: "standalone", background_color: "#050508", theme_color: "#050508",
    icons: [icono("icono-192", 192), icono("icono-512", 512), icono("icono-maskable-512", 512, "maskable")],
  }), { headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
}
