import { NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { manifiestoTablero } from "@/lib/asistente/app";

/** Manifiesto de la app instalable: abre directo el tablero de ese espacio. Mismo acceso que el tablero (el token). */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  return new NextResponse(JSON.stringify(manifiestoTablero(token, espacio.nombre)), {
    headers: {
      "content-type": "application/manifest+json; charset=utf-8",
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "no-referrer",
    },
  });
}
