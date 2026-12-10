import { NextRequest, NextResponse } from "next/server";
import { strToU8, zipSync } from "fflate";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { moduloActivo } from "@/lib/asistente/modulos";
import { leerFormClave, siteUrl } from "@/lib/asistente/leads-store";
import { pluginWordpress } from "@/lib/asistente/plugin-wordpress";

export const dynamic = "force-dynamic";

/** Plugin de WordPress del negocio (.zip): agrega el botón «Contáctanos» con su clave. Dueño o encargado. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return new NextResponse(null, { status: 401 });
  if (!puede(quien.rol, "modulos") || !moduloActivo(espacio.plan, espacio.modulos, "leads")) return new NextResponse(null, { status: 403 });
  const clave = await leerFormClave(espacio.id).catch(() => null);
  if (!clave) return new NextResponse(null, { status: 404 });
  const zip = zipSync({ "nasus-contacto/nasus-contacto.php": strToU8(pluginWordpress(siteUrl(), clave)) }, { level: 6 });
  return new NextResponse(Buffer.from(zip), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": 'attachment; filename="nasus-contacto.zip"',
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
