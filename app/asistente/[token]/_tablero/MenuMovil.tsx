"use client";

import { useEffect, useState, type ReactNode } from "react";

/** Barra superior en el celular con el menú desplegable. En compu no se muestra (va el lateral). */
export default function MenuMovil({ marca, pie, children }: { marca: ReactNode; pie: ReactNode; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [abierto]);
  return <div className="sticky top-0 z-30 border-b border-white/10 bg-[#050508]/95 backdrop-blur lg:hidden">
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">{marca}</div>
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
        className="shrink-0 rounded-lg border border-white/15 px-3 py-2 text-lg leading-none">{abierto ? "✕" : "☰"}</button>
    </div>
    {abierto && <div className="max-h-[calc(100dvh-4.5rem)] space-y-4 overflow-y-auto border-t border-white/10 px-4 py-4" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setAbierto(false); }}>
      {children}
      {pie}
    </div>}
  </div>;
}
