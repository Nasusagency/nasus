import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { esTipoImport, formatoArchivo, MAX_BYTES, PLANTILLAS, textoResumen } from "@/lib/asistente/importar";
import { analizar, deshacerImportacion, ErrorImport, importar, leerArchivo, tiposPermitidos } from "@/lib/asistente/importar-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const esId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v);

/**
 * Subir un Excel o CSV desde el tablero, o deshacer una importación. Dueño o encargado (sesión o
 * contraseña); el soporte de Nasus también puede cargarlo por el negocio y queda como origen «soporte».
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return new NextResponse(null, { status: 401 });
  if (quien.via !== "soporte" && !puede(quien.rol, "importar")) return NextResponse.json({ error: "sin_permiso", mensaje: "Solo el dueño o el encargado pueden importar." }, { status: 403 });
  if (espacio.estado === "vencido") return NextResponse.json({ error: "vencido", mensaje: "Tu asistente no está activo." }, { status: 403 });

  try {
    if ((req.headers.get("content-type") ?? "").includes("application/json")) {
      const b = await req.json().catch(() => null) as Record<string, unknown> | null;
      if (b?.accion !== "deshacer" || (b.id !== undefined && !esId(b.id))) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
      const r = await deshacerImportacion(espacio.id, b.id as string | undefined);
      if (!r) return NextResponse.json({ error: "nada", mensaje: "No hay importación para deshacer." }, { status: 404 });
      return NextResponse.json({ ok: true, mensaje: `Deshice la importación de ${PLANTILLAS[r.tipo].nombre.toLowerCase()} (${r.anulados} registros anulados).` });
    }

    if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) return NextResponse.json({ error: "grande", mensaje: "El archivo pasa de 2 MB." }, { status: 413 });
    const form = await req.formData().catch(() => null);
    const archivo = form?.get("archivo");
    if (!(archivo instanceof File)) return NextResponse.json({ error: "datos_invalidos", mensaje: "Elige un archivo." }, { status: 400 });
    if (archivo.size > MAX_BYTES) return NextResponse.json({ error: "grande", mensaje: "El archivo pasa de 2 MB." }, { status: 413 });
    const formato = formatoArchivo(archivo.name, archivo.type);
    if (!formato) return NextResponse.json({ error: "formato", mensaje: "Sube un Excel (.xlsx) o un CSV." }, { status: 415 });
    const pedido = form?.get("tipo");
    const forzado = esTipoImport(pedido) ? pedido : null;

    const hojas = await leerArchivo(new Uint8Array(await archivo.arrayBuffer()), formato);
    const a = analizar(hojas, tiposPermitidos(espacio), forzado);
    const r = await importar(espacio, a, { origen: quien.via === "soporte" ? "soporte" : "tablero", numero: null });
    return NextResponse.json({ ok: true, id: r.id, tipo: r.tipo, resumen: textoResumen(r), errores: r.errores.slice(0, 50) });
  } catch (err) {
    if (err instanceof ErrorImport) return NextResponse.json({ error: err.codigo, mensaje: err.mensaje }, { status: 422 });
    console.error("[asistente/importar]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo", mensaje: "No pude guardar la importación. Intenta de nuevo." }, { status: 500 });
  }
}
