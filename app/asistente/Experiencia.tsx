"use client";

import { useEffect, useState } from "react";
import Demo from "./Demo";
import Registro from "./Registro";

const BOLT = "M13 2 4 14h6l-1 8 9-12h-6z";
const display = "font-[family-name:var(--font-display)]";

function Rayo({ className = "", relleno = false }: { className?: string; relleno?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={BOLT} className={relleno ? "asi-bolt-fill" : "asi-bolt"} fill={relleno ? "#00f2ff" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" pathLength={1} />
    </svg>
  );
}

/** Una sola pantalla, sin scroll: entras y ya estás probando. Intro corta con rayo, luego demo + registro. */
export default function Experiencia({ conTarjeta, precioBasica, tarjetaOk }: { conTarjeta: boolean; precioBasica: number; tarjetaOk: boolean }) {
  const [intro, setIntro] = useState<"carga" | "sale" | "fin">("carga");
  const [registro, setRegistro] = useState(tarjetaOk);

  useEffect(() => {
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = setTimeout(() => setIntro("sale"), reducido ? 0 : 1500);
    const b = setTimeout(() => setIntro("fin"), reducido ? 0 : 2100);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);

  return (
    <main className="fixed inset-0 flex flex-col overflow-hidden bg-[#f6f3ec] text-[#0d0d14]">
      <style>{`
        .asi-bolt{stroke-dasharray:1;stroke-dashoffset:1;animation:asi-draw 1s ease-out .15s forwards}
        .asi-bolt-fill{stroke-dasharray:1;stroke-dashoffset:0;animation:asi-flash 2.4s ease-in-out infinite}
        .asi-bar{transform-origin:left;transform:scaleX(0);animation:asi-bar 1.35s cubic-bezier(.5,0,.2,1) forwards}
        .asi-in{animation:asi-in .35s ease-out both}
        .asi-up{animation:asi-in .6s ease-out both}
        .asi-pulse{animation:asi-pulse 1.6s ease-in-out infinite}
        @keyframes asi-draw{to{stroke-dashoffset:0}}
        @keyframes asi-bar{to{transform:scaleX(1)}}
        @keyframes asi-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        @keyframes asi-pulse{50%{opacity:.35}}
        @keyframes asi-flash{0%,100%{filter:drop-shadow(0 0 0 #00f2ff)}50%{filter:drop-shadow(0 0 5px #00f2ff)}}
        @media (prefers-reduced-motion:reduce){.asi-bolt,.asi-bar,.asi-in,.asi-up,.asi-pulse,.asi-bolt-fill{animation:none!important;stroke-dashoffset:0;transform:none}}
      `}</style>

      {intro !== "fin" && (
        <div className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-[#0d0d14] text-[#00f2ff] transition-transform duration-500 ease-in ${intro === "sale" ? "-translate-y-full" : ""}`}>
          <Rayo className="h-16 w-16" />
          <p className={`${display} text-sm font-bold tracking-[.3em] text-[#f6f3ec]`}>NASUS ASSISTANT</p>
          <div className="h-[3px] w-48 overflow-hidden rounded bg-white/15"><div className="asi-bar h-full bg-[#00f2ff]" /></div>
        </div>
      )}

      <header className="flex shrink-0 items-center justify-between px-5 py-3 sm:px-8">
        <span className={`${display} flex items-center gap-2 text-xs font-bold tracking-[.2em]`}><Rayo relleno className="h-4 w-4 text-[#0d0d14]" />NASUS ASSISTANT</span>
        <button type="button" onClick={() => setRegistro(true)} className="rounded-lg bg-[#0d0d14] px-4 py-2 text-xs font-semibold text-[#f6f3ec]">Probar 5 días gratis</button>
      </header>

      <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-4 px-5 pb-5 sm:px-8 lg:grid-cols-[.9fr_1.1fr] lg:grid-rows-1 lg:items-center lg:gap-10 lg:pb-8">
        <section className="asi-up">
          <p className="mb-2 text-[10px] uppercase tracking-[.25em] text-[#94702f] sm:text-xs">Para distribuidores y negocios con almacén</p>
          <h1 className={`${display} text-[1.55rem] font-bold leading-[1.1] sm:text-4xl lg:text-5xl`}>
            Lo que entra, lo que sale y quién te debe,{" "}
            <span className="inline-block bg-[#00f2ff] px-2">por WhatsApp.</span>
          </h1>
          <p className="mt-3 hidden max-w-md text-sm leading-relaxed text-zinc-700 sm:mt-5 sm:block sm:text-base">
            Escríbele como a un empleado. Anota tus entradas, salidas, ventas y cobros, te dice cuánto queda y quién te debe. Sin app nueva. Pruébalo aquí mismo →
          </p>
          <ul className="mt-5 hidden max-w-md space-y-2 text-sm text-zinc-700 lg:block">
            <li>✓ Tu equipo ya usa WhatsApp: escriben como hablan.</li>
            <li>✓ Todo queda guardado y lo bajas a Excel cuando quieras.</li>
            <li>✓ 5 días gratis. Cancelas cuando quieras.</li>
          </ul>
          <button type="button" onClick={() => setRegistro(true)} className="mt-6 hidden rounded-lg bg-[#0d0d14] px-6 py-3 text-sm font-semibold text-[#f6f3ec] lg:inline-block">Registrar mi WhatsApp</button>
        </section>
        <section className="asi-up min-h-0 [animation-delay:.15s] max-lg:h-full lg:h-[min(640px,100%)]">
          <Demo onProbar={() => setRegistro(true)} />
        </section>
      </div>

      {registro && <Registro onCerrar={() => setRegistro(false)} conTarjeta={conTarjeta} precioBasica={precioBasica} tarjetaOk={tarjetaOk} />}
    </main>
  );
}
