"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Chat from "./ChatCliente";
import Rayo from "../../_ui/Rayo";
import { ayudaDeSeccion, MANUAL_RUTA, type Bloque } from "@/lib/asistente/manual";
import type { SeccionId } from "@/lib/asistente/menu-tablero";

export const EVENTO_AYUDA = "nasus:ayuda";
type Pestana = "chat" | "guia";

/**
 * Lugar de la mascota. Hoy es el rayo; cuando exista la mascota se cambia solo aquí
 * y aparece en el botón flotante y en la cabecera del panel.
 */
function Mascota({ grande = false }: { grande?: boolean }) {
  return <span className={`relative grid place-items-center rounded-full bg-[#0d0d14] text-[#00f2ff] ring-1 ring-[#c4a882]/60 ${grande ? "h-10 w-10" : "h-12 w-12"}`}>
    <Rayo className={grande ? "h-5 w-5" : "h-6 w-6"} />
  </span>;
}

function BloqueAyuda({ b }: { b: Bloque }) {
  if (b.tipo === "p") return <p>{b.texto}</p>;
  if (b.tipo === "consejo") return <p className="rounded-lg border-l-2 border-[#c4a882] bg-[#c4a882]/10 px-3 py-2 text-[#f6f3ec]"><b className="text-[#c4a882]">Tip:</b> {b.texto}</p>;
  if (b.tipo === "palabras") return <dl className="space-y-1.5">{b.items.map(([k, v]) => <div key={k}><dt className="inline font-mono text-xs font-bold text-[#00f2ff]">{k}</dt> <dd className="inline">— {v}</dd></div>)}</dl>;
  if (b.tipo === "pasos") return <ol className="space-y-1.5">{b.items.map((t, i) => <li key={t} className="flex gap-2"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 font-mono text-[11px]">{i + 1}</span><span>{t}</span></li>)}</ol>;
  return <ul className="space-y-1.5">{b.items.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-[#c4a882]">{b.tipo === "ejemplos" ? "›" : "·"}</span><span>{b.tipo === "ejemplos" ? `«${t}»` : t}</span></li>)}</ul>;
}

/** Botón flotante de ayuda (abajo a la derecha) con el chat del asistente y la ayuda de la pantalla. */
export default function Ayuda({ token, seccion, sugerencias, puedeEscribir, listas }: { token: string; seccion: SeccionId; sugerencias: string[]; puedeEscribir: boolean; listas: string[] }) {
  const [abierto, setAbierto] = useState(false);
  const [pestana, setPestana] = useState<Pestana>("chat");
  const [arrastre, setArrastre] = useState(0);
  const inicioY = useRef<number | null>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const apartados = ayudaDeSeccion(seccion);

  const abrir = useCallback((p?: Pestana) => { if (p) setPestana(p); setAbierto(true); }, []);
  const cerrar = useCallback(() => { setAbierto(false); setArrastre(0); boton.current?.focus(); }, []);

  // Otros botones del tablero lo abren con un evento; ?ayuda=chat|guia lo abre al cargar.
  useEffect(() => {
    const alEvento = (e: Event) => abrir((e as CustomEvent<Pestana>).detail === "guia" ? "guia" : "chat");
    window.addEventListener(EVENTO_AYUDA, alEvento);
    const q = new URLSearchParams(window.location.search).get("ayuda");
    const t = q === "chat" || q === "guia" ? setTimeout(() => abrir(q), 0) : undefined;
    return () => { window.removeEventListener(EVENTO_AYUDA, alEvento); if (t) clearTimeout(t); };
  }, [abrir]);

  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar(); };
    window.addEventListener("keydown", tecla);
    const previo = document.body.style.overflow;
    if (window.matchMedia("(max-width: 1023px)").matches) document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => { window.removeEventListener("keydown", tecla); document.body.style.overflow = previo; };
  }, [abierto, cerrar]);

  // Deslizar hacia abajo para cerrar (celular): se arrastra desde la cabecera.
  const alBajar = (e: React.PointerEvent) => { if (e.pointerType === "mouse") return; inicioY.current = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const alMover = (e: React.PointerEvent) => { if (inicioY.current !== null) setArrastre(Math.max(0, e.clientY - inicioY.current)); };
  const alSoltar = () => { if (inicioY.current === null) return; inicioY.current = null; if (arrastre > 90) cerrar(); else setArrastre(0); };

  return <>
    {!abierto && <button ref={boton} type="button" onClick={() => abrir()} aria-label="Ayuda: pregúntale a tu asistente"
      className="group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 flex items-center gap-2 rounded-full p-1 pr-1 shadow-[0_8px_30px_rgba(0,0,0,.5)] transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00f2ff] sm:bg-[#0d0d14] sm:pr-4 sm:ring-1 sm:ring-white/10 lg:right-6">
      <span className="nt-flota"><Mascota /></span>
      <span className="hidden font-[family-name:var(--font-display)] text-sm font-semibold tracking-wide text-[#f6f3ec] sm:inline">Ayuda</span>
    </button>}

    {abierto && <div className="fixed inset-0 z-50" role="presentation">
      <button type="button" aria-label="Cerrar ayuda" tabIndex={-1} onClick={cerrar} className="absolute inset-0 bg-black/60 backdrop-blur-[2px] lg:bg-black/30" />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Ayuda de Nasus Assistant"
        style={arrastre ? { transform: `translateY(${arrastre}px)`, transition: "none" } : undefined}
        className="nt-ayuda-panel absolute inset-x-0 bottom-0 flex h-[88dvh] flex-col rounded-t-2xl border-t border-white/10 bg-[#0b0b12] text-[#f6f3ec] shadow-2xl outline-none transition-transform lg:inset-y-0 lg:left-auto lg:right-0 lg:h-full lg:w-[440px] lg:rounded-none lg:border-l lg:border-t-0">
        <div onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar} className="shrink-0 touch-none select-none">
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/20 lg:hidden" aria-hidden />
          <div className="flex items-center gap-3 px-4 pb-3 pt-3">
            <Mascota grande />
            <div className="min-w-0 flex-1">
              <p className="font-[family-name:var(--font-display)] text-base font-bold leading-tight">¿En qué te ayudo?</p>
              <p className="text-xs text-zinc-500">Tu asistente y la guía de esta pantalla</p>
            </div>
            <button type="button" onClick={cerrar} aria-label="Cerrar" className="grid h-9 w-9 place-items-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white">✕</button>
          </div>
          <div role="tablist" aria-label="Ayuda" className="mx-4 mb-3 grid grid-cols-2 rounded-lg bg-white/5 p-1 text-sm">
            {([["chat", "Pregúntale"], ["guia", "Cómo funciona"]] as const).map(([id, nombre]) =>
              <button key={id} type="button" role="tab" aria-selected={pestana === id} onClick={() => setPestana(id)}
                className={`rounded-md py-1.5 font-semibold transition ${pestana === id ? "bg-[#c4a882] text-[#050508]" : "text-zinc-400 hover:text-white"}`}>{nombre}</button>)}
          </div>
        </div>

        <div className="min-h-0 flex-1 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {pestana === "chat"
            ? <Chat token={token} sugerencias={sugerencias} puedeEscribir={puedeEscribir} compacto />
            : <div className="nt-entra h-full space-y-5 overflow-y-auto pb-6 text-sm leading-relaxed text-zinc-300">
              {apartados.map((a) => <section key={a.id} className="space-y-3">
                <h3 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-base font-bold text-[#f6f3ec]"><span aria-hidden>{a.icono}</span>{a.titulo}{a.depende && !listas.includes(a.depende) && <span className="rounded-full bg-white/10 px-2 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wider text-zinc-300">Llega pronto</span>}</h3>
                <p>{a.resumen}</p>
                {a.bloques.map((b, i) => <BloqueAyuda key={i} b={b} />)}
              </section>)}
              <a href={`${MANUAL_RUTA}#${apartados[0].id}`} target="_blank" rel="noopener" className="flex items-center justify-between rounded-xl border border-white/10 px-4 py-3 font-semibold text-[#f6f3ec] hover:border-[#c4a882]">
                Ver el manual completo <span aria-hidden className="text-[#c4a882]">→</span>
              </a>
            </div>}
        </div>
      </div>
    </div>}
  </>;
}

/** Botón que abre la ayuda desde cualquier parte del tablero (p. ej. Inicio). */
export function AbrirAyuda({ pestana = "chat", className, children }: { pestana?: Pestana; className?: string; children: React.ReactNode }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new CustomEvent(EVENTO_AYUDA, { detail: pestana }))}>{children}</button>;
}
