import { isAdminRequest } from "@/lib/admin/require-admin";
import { MIME_XLSX } from "@/lib/excel/escribir";
import { reporteMensual } from "@/lib/facturacion/reporte";
import { esMes } from "@/lib/facturacion/reglas";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Excel del mes para el contador (`?mes=2026-12`): resumen, comprobantes y cobros. Solo sesión de admin. */
export async function GET(req: Request) {
  if (!(await isAdminRequest(req))) return new Response("No encontrado", { status: 404 });
  const mes = new URL(req.url).searchParams.get("mes");
  if (!esMes(mes)) return new Response("Mes no válido", { status: 400 });
  const archivo = await reporteMensual(mes).catch(() => null);
  if (!archivo) return new Response("No se pudo armar el reporte.", { status: 502 });
  return new Response(archivo, { headers: { "content-type": MIME_XLSX, "content-disposition": `attachment; filename="facturacion-${mes}.xlsx"`, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
