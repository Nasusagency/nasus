import type { ReactNode } from "react";

/** Piezas que comparten los juegos de la academia. */
export const display = "font-[family-name:var(--font-display)]";
export const tarjeta = "rounded-2xl border border-white/10 bg-[#0b0b12]";
export const campo = "[color-scheme:dark] w-full rounded-xl border-2 border-white/15 bg-[#050508] px-4 py-3 text-base text-[#f6f3ec] outline-none placeholder:text-zinc-600 focus:border-[#00f2ff]/70";

export const Tecla = ({ children, tono = "", className = "", ...p }: { children: ReactNode; tono?: "" | "papel" | "noche"; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <button type="button" {...p} className={`mi-tecla ${tono && `mi-tecla--${tono}`} min-h-13 rounded-xl px-6 py-3 text-base font-bold sm:text-lg ${className}`}>{children}</button>;
/** Una pregunta que se contesta con un toque. */
export function Toques<T extends string>({ pregunta, de, elegido, elegir, className = "" }: { pregunta: string; de: readonly (readonly [T, string])[]; elegido: T | ""; elegir: (x: T) => void; className?: string }) {
  return <fieldset className={className}><legend className="text-lg font-bold leading-snug">{pregunta}</legend><div className="mt-3 flex flex-wrap gap-2">{de.map(([k, t]) => <button key={k} type="button" aria-pressed={elegido === k} onClick={() => elegir(k)} className={`mi-press min-h-11 rounded-xl border-2 px-4 py-2 text-left text-base leading-snug transition-colors ${elegido === k ? "border-[#00f2ff] bg-[#00f2ff]/10" : "border-white/15 hover:border-white/40"}`}>{t}</button>)}</div></fieldset>;
}
/** Tres caminos para escoger uno, cada uno con lo que implica. */
export function Opciones<T extends string | number>({ titulo, valor, poner, lista }: { titulo: string; valor: T; poner: (v: T) => void; lista: { v: T; nombre: string; dice: string }[] }) {
  return <fieldset className="mt-8"><legend className="text-lg font-bold sm:text-xl">{titulo}</legend><div className="mt-3 grid gap-3 sm:grid-cols-3">{lista.map((o) => <label key={o.v} className={`cursor-pointer rounded-xl border-2 p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#f6f3ec] ${o.v === valor ? "border-[var(--club)] bg-white/[0.06]" : "border-white/10 hover:border-white/30"}`}>
    <input type="radio" name={titulo} checked={o.v === valor} onChange={() => poner(o.v)} className="sr-only" /><span className="block text-lg font-bold">{o.nombre}</span><span className="text-sm text-zinc-400 sm:text-base">{o.dice}</span></label>)}</div></fieldset>;
}
export const Rotulo = ({ children, className = "" }: { children: ReactNode; className?: string }) => <p className={`font-pixel text-sm uppercase tracking-wide text-[#c4a882] ${className}`}>{children}</p>;
export const Titulo = ({ children }: { children: ReactNode }) => <h1 className={`${display} text-balance text-2xl font-bold leading-tight sm:text-4xl`}>{children}</h1>;

export function Escudo({ nombre, color, className = "" }: { nombre: string; color: string; className?: string }) {
  const letras = nombre.split(/\s+/).filter((p) => !/^(del|las|los)$/i.test(p) && (p.length > 2 || /^[A-Z]+$/.test(p))).map((p) => p[0]).join("").slice(0, 2).toUpperCase() || nombre[0]?.toUpperCase();
  return <svg viewBox="0 0 12 14" shapeRendering="crispEdges" aria-hidden="true" className={className}>
    <path d="M1 0h10v9h-1v2H9v1H7v1H5v-1H3v-1H2V9H1z" fill={color} /><path d="M2 1h8v7H9v2H8v1H7v1H5v-1H4v-1H3V8H2z" fill="#0b0b12" />
    <text x="6" y="7.6" textAnchor="middle" fontSize="4.6" fontWeight="700" fill={color} style={{ fontFamily: "var(--font-pixel)" }}>{letras}</text>
  </svg>;
}
