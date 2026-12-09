import { cookies } from "next/headers";
import { normalizar } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";
import { accesoTablero, cookieTablero } from "@/lib/asistente/clave";
import { generarPdfTablero } from "@/lib/asistente/pdf";
import { cargarEsquema } from "@/lib/asistente/esquema-store";
import type { EsquemaNegocio } from "@/lib/asistente/esquema";
import { DIAS_ANUNCIOS, desdeHace, resumirAnuncios } from "@/lib/asistente/anuncios";
import { listarMetricas } from "@/lib/asistente/anuncios-sync";
import { moduloActivo } from "@/lib/asistente/modulos";
import { calcularFichas, filasDirectorio } from "@/lib/asistente/directorio";
import { filasAvanzadas } from "@/lib/asistente/inventario-avanzado";

export const dynamic = "force-dynamic";

/** PDF del espacio: mismo acceso que el Excel (enlace secreto + contraseña si el dueño puso una). */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const espacio = await store.getEspacioPorToken(token);
  if (!espacio) return new Response("No encontrado", { status: 404 });
  if (!accesoTablero(token, espacio.tablero_clave_hash, (await cookies()).get(cookieTablero(token))?.value)) {
    return Response.redirect(new URL(`/asistente/${token}`, req.url), 303);
  }
  const [productos, movs, pagos, esquema, tablas, contactos, metricas] = await Promise.all([
    store.listarProductos(espacio.id), store.listarMovimientos(espacio.id), store.listarPagos(espacio.id),
    cargarEsquema(espacio.id).catch((): EsquemaNegocio => ({ objetos: [], campos: [] })),
    store.listarObjetosConRegistros(espacio.id, 300).catch(() => []),
    moduloActivo(espacio.plan, espacio.modulos, "directorio") || moduloActivo(espacio.plan, espacio.modulos, "inventario_avanzado") ? store.listarContactos(espacio.id).catch(() => []) : null,
    moduloActivo(espacio.plan, espacio.modulos, "anuncios") ? listarMetricas(espacio.id, desdeHace(DIAS_ANUNCIOS)).catch(() => null) : null,
  ]);
  const avanzado = moduloActivo(espacio.plan, espacio.modulos, "inventario_avanzado");
  const conDirectorio = moduloActivo(espacio.plan, espacio.modulos, "directorio");
  const fichas = contactos ? calcularFichas(contactos, movs, pagos, productos) : [];
  let pdf: Uint8Array;
  try {
    pdf = await generarPdfTablero(espacio.nombre, productos, movs, pagos, new Date(), { esquema, tablas, directorio: conDirectorio ? filasDirectorio(fichas) : undefined, avanzado: avanzado ? filasAvanzadas(productos, movs, fichas) : undefined, anuncios: metricas ? resumirAnuncios(metricas, desdeHace(DIAS_ANUNCIOS)) : undefined });
  } catch (err) {
    console.error("[asistente/pdf]", err instanceof Error ? err.name : "error");
    return new Response("No se pudo generar el PDF", { status: 500 });
  }
  const archivo = `inventario-${normalizar(espacio.nombre).replace(/\s+/g, "-").slice(0, 40) || "nasus"}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${archivo}"`,
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
      "referrer-policy": "no-referrer",
    },
  });
}
