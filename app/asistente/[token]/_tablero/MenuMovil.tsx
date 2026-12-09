"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Barra superior en el celular con el menú como cajón lateral. En compu no se muestra (va el lateral fijo).
 * Se cierra con ✕, tocando fuera, con Escape, al elegir una sección o deslizándolo hacia la izquierda.
 */
export default function MenuMovil({ marca, pie, children }: { marca: ReactNode; pie: ReactNode; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const [dx, setDx] = useState(0);
  const inicio = useRef<{ x: number; y: number; horizontal: boolean | null } | null>(null);

  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    window.addEventListener("keydown", tecla);
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", tecla); document.body.style.overflow = previo; };
  }, [abierto]);

  const cerrar = () => { setAbierto(false); setDx(0); };
  // Solo cuenta un gesto horizontal: el vertical es para desplazar el menú.
  const alTocar = (e: React.TouchEvent) => { const t = e.touches[0]; inicio.current = { x: t.clientX, y: t.clientY, horizontal: null }; };
  const alMover = (e: React.TouchEvent) => {
    const i = inicio.current; if (!i) return;
    const t = e.touches[0]; const mx = t.clientX - i.x, my = t.clientY - i.y;
    if (i.horizontal === null && Math.abs(mx) + Math.abs(my) > 8) i.horizontal = Math.abs(mx) > Math.abs(my);
    if (i.horizontal) setDx(Math.min(0, mx));
  };
  const alSoltar = () => { inicio.current = null; if (dx < -70) cerrar(); else setDx(0); };

  return <div className="sticky top-0 z-30 border-b border-white/[.07] bg-[#050508]/90 backdrop-blur-md lg:hidden">
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">{marca}</div>
      <button type="button" onClick={() => setAbierto(true)} aria-expanded={abierto} aria-controls="menu-tablero" aria-label="Abrir menú"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[.03] active:scale-95">
        <span aria-hidden className="flex flex-col gap-[5px]"><i className="block h-[2px] w-5 rounded bg-current" /><i className="block h-[2px] w-5 rounded bg-current" /><i className="block h-[2px] w-3.5 rounded bg-current" /></span>
      </button>
    </div>
    {/* Portal: la barra tiene backdrop-blur, que encierra a los hijos «fixed» dentro de ella. */}
    {abierto && createPortal(<div className="fixed inset-0 z-50">
      <button type="button" aria-label="Cerrar menú" tabIndex={-1} onClick={cerrar} className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
      <div id="menu-tablero" role="dialog" aria-modal="true" aria-label="Menú"
        onTouchStart={alTocar} onTouchMove={alMover} onTouchEnd={alSoltar} onTouchCancel={alSoltar}
        style={dx ? { transform: `translateX(${dx}px)`, transition: "none" } : undefined}
        onClick={(e) => { if ((e.target as HTMLElement).closest("a")) cerrar(); }}
        className="nt-cajon-lado absolute inset-y-0 left-0 flex w-[86vw] max-w-[320px] flex-col gap-5 overflow-y-auto border-r border-white/10 bg-[#07070c] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl transition-transform">
        <div className="flex items-start justify-between gap-3">
          {marca}
          <button type="button" onClick={cerrar} aria-label="Cerrar menú" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-white/10">✕</button>
        </div>
        {children}
        <div className="mt-auto">{pie}</div>
      </div>
    </div>, document.body)}
  </div>;
}
