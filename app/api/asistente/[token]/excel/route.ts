import * as XLSX from "xlsx";
import { calcularSaldos, calcularStock, normalizar } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";
import { cookies } from "next/headers";
import { accesoTablero, cookieTablero } from "@/lib/asistente/clave";

export const dynamic = "force-dynamic";

const fechaMX = (iso: string) => new Intl.DateTimeFormat("es-MX", { dateStyle: "short", timeStyle: "short", timeZone: "America/Mexico_City" }).format(new Date(iso));
// Una celda que empieza con = + - @ se interpreta como fórmula en Excel: se neutraliza con comilla.
const seguro = (v: string | null | undefined) => (v && /^[=+\-@\t\r]/.test(v) ? `'${v}` : (v ?? ""));

/** Excel del espacio: el enlace secreto del tablero es el acceso, más la contraseña si el dueño puso una. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const espacio = await store.getEspacioPorToken(token);
  if (!espacio) return new Response("No encontrado", { status: 404 });
  // Con contraseña, el Excel exige la misma cookie que el tablero: sin ella se manda a ponerla.
  if (!accesoTablero(token, espacio.tablero_clave_hash, (await cookies()).get(cookieTablero(token))?.value)) {
    return Response.redirect(new URL(`/asistente/${token}`, _req.url), 303);
  }

  const [productos, movs, pagos] = await Promise.all([store.listarProductos(espacio.id), store.listarMovimientos(espacio.id), store.listarPagos(espacio.id)]);
  const nombre = new Map(productos.map((p) => [p.id, p]));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(calcularStock(productos, movs).map((f) => ({
    Producto: seguro(f.producto.nombre), Unidad: seguro(f.producto.unidad), Hay: f.stock, Estado: f.bajo ? "Bajo" : "OK",
  }))), "Inventario");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(movs.map((m) => ({
    Fecha: fechaMX(m.created_at), Tipo: m.tipo === "entrada" ? "Entrada" : "Salida", Producto: seguro(nombre.get(m.producto_id)?.nombre),
    Cantidad: m.cantidad, Unidad: seguro(nombre.get(m.producto_id)?.unidad), Con: seguro(m.contraparte), Monto: m.monto ?? "",
    "A deber": m.fiado ? "Sí" : "", Nota: seguro(m.nota), Anulado: m.anulado_at ? "Sí" : "",
  }))), "Movimientos");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(calcularSaldos(movs, pagos).map((s) => ({ Cliente: seguro(s.contraparte), Debe: s.saldo }))), "Por cobrar");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  const archivo = `inventario-${normalizar(espacio.nombre).replace(/\s+/g, "-").slice(0, 40) || "nasus"}.xlsx`;
  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${archivo}"`,
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
      "referrer-policy": "no-referrer",
    },
  });
}
