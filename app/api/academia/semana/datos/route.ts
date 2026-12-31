import { isAdminRequest } from "@/lib/admin/require-admin";
import { LISTA_PUESTOS } from "@/lib/academia/futbol";
import { avisosDados } from "@/lib/academia/avisos-store";
import { deQueEs } from "@/lib/academia/empresa-mundo";
import { guionDe } from "@/lib/academia/guion";
import { hojas } from "@/lib/academia/medir";
import { comoSeLlama } from "@/lib/academia/niveles";
import type { Semana } from "@/lib/academia/semana";
import { conSemana, decisiones, esCodigo } from "@/lib/academia/semana-store";
import { MIME_XLSX, escribirXlsx } from "@/lib/excel/escribir";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Con esto se vuelve a armar la misma historia, y se sabe con cuáles se puede comparar. */
const historia = (e: Semana) => `${comoSeLlama(e.nivel)}. ${e.empresa ? deQueEs(e.empresa) : "El club"}. Edición ${e.edicion ?? 1} de la historia, semilla ${e.semilla}. Solo se comparan partidas de la misma edición.`;

/** Todas las decisiones de una partida en Excel (`?codigo=`). Solo sesión de admin (404 sin ella). */
export async function GET(req: Request) {
  if (!(await isAdminRequest(req))) return new Response("Not found", { status: 404 });
  const codigo = new URL(req.url).searchParams.get("codigo");
  if (!esCodigo(codigo)) return new Response("Código no válido", { status: 400 });
  try {
    const [s, datos, avisos] = await Promise.all([conSemana(codigo), decisiones(codigo), avisosDados(codigo)]);
    if (!s) return new Response("Esa partida ya no existe.", { status: 404 });
    const libro = escribirXlsx(hojas(s.e.club.nombre, guionDe(s.e), Object.fromEntries(LISTA_PUESTOS.map((p) => [p, s.e.jugadores[p]?.apodo])), datos, avisos, historia(s.e), s.e.faltas));
    return new Response(libro, { headers: { "content-type": MIME_XLSX, "content-disposition": `attachment; filename="semana-${codigo}.xlsx"`, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  } catch (err) { console.error("[academia] datos", err instanceof Error ? err.message.slice(0, 40) : "error"); return new Response("No se pudo armar el archivo.", { status: 502 }); }
}
