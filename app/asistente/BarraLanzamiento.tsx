"use client";

import { useSyncExternalStore } from "react";
import { FIN_LANZAMIENTO_MS, LANZAMIENTO } from "@/lib/asistente/planes";

/** Reloj de un segundo compartido por la barra (sin setState en efectos). */
function suscribir(aviso: () => void) {
  const id = window.setInterval(aviso, 1000);
  return () => window.clearInterval(id);
}
const ahoraSeg = () => Math.floor(Date.now() / 1000);

const dos = (n: number) => String(n).padStart(2, "0");

/** «🔥 Precio de lanzamiento · termina en 54d 03h 12m 09s». Se oculta sola al terminar. */
export default function BarraLanzamiento({ compacta = false, className = "" }: { compacta?: boolean; className?: string }) {
  const seg = useSyncExternalStore(suscribir, ahoraSeg, () => null);
  if (seg !== null && seg * 1000 > FIN_LANZAMIENTO_MS) return null;
  const resta = seg === null ? null : Math.max(0, Math.floor(FIN_LANZAMIENTO_MS / 1000) - seg);
  const d = resta === null ? null : Math.floor(resta / 86400), h = resta === null ? 0 : Math.floor((resta % 86400) / 3600),
    m = resta === null ? 0 : Math.floor((resta % 3600) / 60), s = resta === null ? 0 : resta % 60;

  return <div role="note" className={`rounded-xl border border-[#c4a882] bg-[#0d0d14] text-[#f6f3ec] ${compacta ? "px-3 py-2" : "px-4 py-3"} ${className}`}>
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <p className={`font-semibold ${compacta ? "text-xs" : "text-sm"}`}>🔥 {LANZAMIENTO.etiqueta} <span className="font-normal text-zinc-400">· hasta el {LANZAMIENTO.hastaTexto}</span></p>
      <p className={`font-mono tabular-nums text-[#c4a882] ${compacta ? "text-xs" : "text-sm"}`} aria-live="off">
        {d === null ? " " : <>termina en <b>{d}d {dos(h)}h {dos(m)}m {dos(s)}s</b></>}
      </p>
    </div>
    <p className={`mt-1 text-zinc-400 ${compacta ? "text-[11px]" : "text-xs"}`}>Entra ahora y <b className="text-[#f6f3ec]">conservas tu precio</b> mientras sigas activo.</p>
  </div>;
}
