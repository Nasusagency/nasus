import { isAdminRequest } from "@/lib/admin/require-admin";
import { MIME_XLSX } from "@/lib/excel/escribir";
import { esMes, mesDe } from "@/lib/facturacion/reglas";
import { excelResultados } from "@/lib/resultados/excel";
import { leerResultados } from "@/lib/resultados/store";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Excel del estado de resultados (`?mes=2026-12`). Solo sesión de admin. */
export async function GET(req: Request) {
  if (!(await isAdminRequest(req))) return new Response("No encontrado", { status: 404 });
  const mes = new URL(req.url).searchParams.get("mes"), actual = mesDe(new Date());
  if (!esMes(mes) || mes > actual) return new Response("Mes no válido", { status: 400 });
  const l = await leerResultados(mes).catch(() => null);
  if (!l) return new Response("No se pudo armar el archivo.", { status: 502 });
  return new Response(excelResultados(l.datos, mes, mes === actual), { headers: { "content-type": MIME_XLSX, "content-disposition": `attachment; filename="resultados-${mes}.xlsx"`, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
