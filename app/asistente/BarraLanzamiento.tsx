"use client";

import { useSyncExternalStore } from "react";
import { promocionVigente } from "@/lib/asistente/planes";

/** Reloj de un segundo compartido por la barra (sin setState en efectos). */
function suscribir(aviso: () => void) {
  const id = window.setInterval(aviso, 1000);
  return () => window.clearInterval(id);
}
const ahoraSeg = () => Math.floor(Date.now() / 1000);

const dos = (n: number) => String(n).padStart(2, "0");

/** «🔥 Precio de lanzamiento · termina en 6d 03h 12m 09s». Muestra la promoción vigente y se oculta sola al terminar. */
export default function BarraLanzamiento({ compacta = false, className = "" }: { compacta?: boolean; className?: string }) {
  const seg = useSyncExternalStore(suscribir, ahoraSeg, () => null);
  const promo = seg === null ? null : promocionVigente(seg * 1000);
  if (!promo || seg === null) return null; // en el servidor no se sabe la hora del visitante: aparece al cargar
  const resta = Math.max(0, Math.floor(Date.parse(promo.hasta) / 1000) - seg);
  const d = Math.floor(resta / 86400), h = Math.floor((resta % 86400) / 3600), m = Math.floor((resta % 3600) / 60), s = resta % 60;

  return <div role="note" className={`rounded-xl border border-[#c4a882] bg-[#0d0d14] text-[#f6f3ec] ${compacta ? "px-3 py-2" : "px-4 py-3"} ${className}`}>
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <p className={`font-semibold ${compacta ? "text-xs" : "text-sm"}`}>{promo.emoji} {promo.etiqueta} <span className="font-normal text-zinc-400">· hasta el {promo.hastaTexto}</span></p>
      <p className={`font-mono tabular-nums text-[#c4a882] ${compacta ? "text-xs" : "text-sm"}`} aria-live="off">
        {d === null ? " " : <>termina en <b>{d}d {dos(h)}h {dos(m)}m {dos(s)}s</b></>}
      </p>
    </div>
    <p className={`mt-1 text-zinc-400 ${compacta ? "text-[11px]" : "text-xs"}`}>Entra ahora y <b className="text-[#f6f3ec]">conservas tu precio</b> mientras sigas activo.</p>
  </div>;
}
