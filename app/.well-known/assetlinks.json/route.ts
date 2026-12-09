import { NextResponse } from "next/server";
import { ANDROID_PAQUETE_DEFAULT, assetLinks, huellasAndroid } from "@/lib/asistente/app";

export const dynamic = "force-dynamic";

/**
 * Digital Asset Links para la app de Android (TWA): sin esto la app muestra la barra de dirección y los
 * enlaces de nasus.mx no se abren en ella. La huella es pública (es del certificado, no la llave).
 */
export function GET() {
  const body = assetLinks(process.env.ANDROID_APP_PACKAGE || ANDROID_PAQUETE_DEFAULT, huellasAndroid(process.env.ANDROID_APP_SHA256));
  return NextResponse.json(body, { headers: { "cache-control": "public, max-age=3600" } });
}
