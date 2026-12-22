"use client";

import { Analytics } from "@vercel/analytics/next";
import { rutaPrivada } from "@/lib/audiencia/core";

/** Vercel Analytics sin el panel ni las páginas con enlace secreto: su dirección no debe salir de aquí. */
export default function Analitica() {
  return <Analytics beforeSend={(e) => { try { return rutaPrivada(new URL(e.url).pathname) ? null : e; } catch { return null; } }} />;
}
