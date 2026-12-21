import { isAdminRequest } from "@/lib/admin/require-admin";
import { archivoFactura } from "@/lib/facturacion/store";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Descarga el XML, el PDF o el acuse de cancelación de una factura (desde Facturama). Solo sesión de admin; sin ella, 404. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; formato: string }> }) {
  if (!(await isAdminRequest(req))) return new Response("No encontrado", { status: 404 });
  const { id, formato } = await params;
  if ((formato !== "xml" && formato !== "pdf" && formato !== "acuse") || !/^[0-9a-f-]{36}$/i.test(id)) return new Response("No encontrado", { status: 404 });
  const r = await archivoFactura(id, formato);
  if (!r.ok) return new Response(r.codigo === "no_encontrado" ? "No encontrado" : "Facturama no devolvió el archivo.", { status: r.codigo === "no_encontrado" ? 404 : 502 });
  return new Response(new Uint8Array(r.data.bytes), {
    headers: {
      "content-type": formato === "xml" ? "application/xml" : "application/pdf",
      "content-disposition": `attachment; filename="${r.data.nombre}"`,
      "cache-control": "no-store", "x-content-type-options": "nosniff",
    },
  });
}
