import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import * as store from "@/lib/asistente/store";
import { COLOR_APP, nombreCorto } from "@/lib/asistente/app";

export const viewport: Viewport = { themeColor: COLOR_APP };

/** El manifiesto hace instalable el tablero (ícono en el celular, abre en pantalla completa) en todas sus secciones. */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const valido = /^[0-9a-f]{64}$/.test(token);
  const espacio = valido ? await store.getEspacioPorToken(token).catch(() => null) : null;
  return {
    title: "Tu tablero · Nasus Assistant",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
    ...(espacio ? {
      manifest: `/asistente/${token}/manifest.webmanifest`,
      icons: { apple: "/asistente/apple-touch-icon.png" },
      appleWebApp: { capable: true, title: nombreCorto(espacio.nombre), statusBarStyle: "black-translucent" as const },
    } : {}),
  };
}

export default function LayoutTablero({ children }: { children: ReactNode }) {
  return children;
}
