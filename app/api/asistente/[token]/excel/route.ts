import * as XLSX from "xlsx";
import { calcularSaldos, calcularStock, normalizar } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";
import { cookies } from "next/headers";
import { accesoTablero, cookieTablero } from "@/lib/asistente/clave";
import { cargarEsquema } from "@/lib/asistente/esquema-store";
import { camposActivos, mostrarValor, type CampoDef, type EsquemaNegocio } from "@/lib/asistente/esquema";
import { DIAS_ANUNCIOS, desdeHace } from "@/lib/asistente/anuncios";
import { listarMetricas } from "@/lib/asistente/anuncios-sync";
import { moduloActivo } from "@/lib/asistente/modulos";
import { calcularFichas, filasDirectorio } from "@/lib/asistente/directorio";
import { filasAvanzadas } from "@/lib/asistente/inventario-avanzado";

/** Columnas de campos propios para una fila (texto neutralizado contra fórmulas). */
const extras = (cols: CampoDef[], extra: Record<string, unknown> | null | undefined) =>
  Object.fromEntries(cols.map((c) => [c.nombre, seguroTexto(mostrarValor(c, extra?.[c.clave]))]));
const seguroTexto = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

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

  const [productos, movs, pagos, esquema, tablas, contactos, metricas] = await Promise.all([
    store.listarProductos(espacio.id), store.listarMovimientos(espacio.id), store.listarPagos(espacio.id),
    cargarEsquema(espacio.id).catch((): EsquemaNegocio => ({ objetos: [], campos: [] })),
    store.listarObjetosConRegistros(espacio.id, 5000).catch(() => []),
    moduloActivo(espacio.plan, espacio.modulos, "directorio") || moduloActivo(espacio.plan, espacio.modulos, "inventario_avanzado") ? store.listarContactos(espacio.id).catch(() => []) : null,
    moduloActivo(espacio.plan, espacio.modulos, "anuncios") ? listarMetricas(espacio.id, desdeHace(DIAS_ANUNCIOS)).catch(() => null) : null,
  ]);
  const avanzado = moduloActivo(espacio.plan, espacio.modulos, "inventario_avanzado");
  const conDirectorio = moduloActivo(espacio.plan, espacio.modulos, "directorio");
  const nombre = new Map(productos.map((p) => [p.id, p]));
  const colsProd = camposActivos(esquema.campos, "productos");
  const colsMov = camposActivos(esquema.campos, "movimientos");

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(calcularStock(productos, movs).map((f) => ({
    Producto: seguro(f.producto.nombre), Unidad: seguro(f.producto.unidad), Hay: f.stock, Estado: f.bajo ? "Bajo" : "OK",
    ...extras(colsProd, f.producto.extra),
  }))), "Inventario");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(movs.map((m) => ({
    Fecha: fechaMX(m.created_at), Tipo: m.tipo === "entrada" ? "Entrada" : "Salida", Producto: seguro(nombre.get(m.producto_id)?.nombre),
    Cantidad: m.cantidad, Unidad: seguro(nombre.get(m.producto_id)?.unidad), Con: seguro(m.contraparte), Monto: m.monto ?? "",
    "A deber": m.fiado ? "Sí" : "", Nota: seguro(m.nota), Anulado: m.anulado_at ? "Sí" : "",
    ...extras(colsMov, m.extra),
  }))), "Movimientos");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(calcularSaldos(movs, pagos).map((s) => ({ Cliente: seguro(s.contraparte), Debe: s.saldo }))), "Por cobrar");

  // Una hoja por tabla propia (Excel limita el nombre a 31 caracteres y no admite : \ / ? * [ ]).
  const usadas = new Set(["Inventario", "Movimientos", "Por cobrar"]);
  const fichas = contactos ? calcularFichas(contactos, movs, pagos, productos) : [];
  if (avanzado) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(filasAvanzadas(productos, movs, fichas).map((f) => ({
      Producto: seguro(f.producto), SKU: seguro(f.sku), Unidad: seguro(f.unidad), Costo: f.costo ?? "", Precio: f.precio ?? "", Margen: f.margen ?? "",
      "Vendido 30 días": f.vendido, "Ganancia 30 días": f.utilidad ?? "", "Vende al día": f.consumoDia, "Mínimo": f.minimo ?? "",
      "Mínimo sugerido": f.minimoSugerido ? "Sí" : "", "Alcanza (días)": f.alcanza ?? "", Pedir: f.pedir || "", Proveedor: seguro(f.proveedor),
    }))), "Reorden y márgenes");
    usadas.add("Reorden y márgenes");
  }
  if (conDirectorio && contactos) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(filasDirectorio(fichas).map((f) => ({
      Nombre: seguro(f.nombre), Tipo: f.tipo, "Teléfono": f.telefono, Productos: seguro(f.productos), Vendido: f.vendido, Comprado: f.comprado,
      Debe: f.debe, "Última vez": f.ultima ? fechaMX(f.ultima) : "", Nota: seguro(f.nota),
    }))), "Clientes y proveedores");
    usadas.add("Clientes y proveedores");
  }
  if (metricas) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(metricas.map((m) => ({
      Fecha: m.fecha, Plataforma: m.plataforma === "meta" ? "Meta" : "Google", "Campaña": seguro(m.campana), Impresiones: m.impresiones, Clics: m.clics, Gasto: m.gasto, Resultados: m.conversiones ?? 0, Chats: m.conversaciones ?? 0, "Valor de ventas": m.valor ?? 0, Moneda: m.moneda,
    }))), "Anuncios");
    usadas.add("Anuncios");
  }
  for (const t of tablas) {
    const cols = camposActivos(esquema.campos, `o:${t.clave}`);
    let hoja = t.nombre.replace(/[:\\/?*[\]]/g, " ").slice(0, 31).trim() || t.clave.slice(0, 31);
    while (usadas.has(hoja)) hoja = `${hoja.slice(0, 28)} ${usadas.size}`;
    usadas.add(hoja);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(t.registros.map((r) => ({ Fecha: fechaMX(r.created_at), ...extras(cols, r.datos) }))), hoja);
  }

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
