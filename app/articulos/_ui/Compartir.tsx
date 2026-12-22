"use client";

import { useRef, useState } from "react";

/**
 * Copiar o mandar el artículo. El de WhatsApp usa api.whatsapp.com y no wa.me a
 * propósito: AcquisitionTracker cuenta los wa.me como contacto comercial y
 * dispararía la conversión de Google Ads.
 */
export default function Compartir({ url, titulo }: { url: string; titulo: string }) {
  const [copiado, setCopiado] = useState<"si" | "no" | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  async function copiar() {
    let ok = true;
    try { await navigator.clipboard.writeText(`${url}?de=compartido`); } catch { ok = false; }
    setCopiado(ok ? "si" : "no");
    clearTimeout(reloj.current);
    reloj.current = setTimeout(() => setCopiado(null), 2000);
  }
  const boton = "mi-press inline-flex min-h-11 items-center gap-2 rounded-lg border border-zinc-800 px-4 text-sm text-zinc-300 transition-colors hover:border-[#c4a882] hover:text-zinc-100";
  return <div>
    <p className="mb-3 font-display text-sm font-bold text-zinc-100">Compartir</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={copiar} className={boton}>
        <span aria-live="polite" key={copiado ?? "x"} className={copiado ? "mi-pop" : undefined}>{copiado === "si" ? "Enlace copiado" : copiado === "no" ? "No se pudo copiar" : "Copiar enlace"}</span>
      </button>
      <a href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`${titulo}\n${url}?de=compartido`)}`} target="_blank" rel="noopener noreferrer" className={boton}>WhatsApp</a>
    </div>
  </div>;
}
