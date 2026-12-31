"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Puesto } from "@/lib/academia/futbol";
import type { VistaJuego } from "@/lib/academia/juegos";
import type { VistaJunta } from "@/lib/academia/junta";
import Cara from "../../_ui/Cara";

export type Manda = (x: { a: string } & Record<string, unknown>) => void;
export const lista = (x: string[]) => new Intl.ListFormat("es-MX").format(x);
export const reloj = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1_000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const opcion = "mi-press w-full rounded-xl border-2 border-white/12 bg-[#12121b] p-4 text-left text-base font-bold leading-snug transition-colors hover:border-[var(--club)] disabled:opacity-45 sm:text-lg";
export const elegida = "!border-[var(--club)] !bg-white/[0.08] !opacity-100";
export const nombreDe = (v: VistaJunta, p: Puesto) => v.gente.find((g) => g.p === p)?.nombre ?? "Alguien";
export const suyo = (v: VistaJunta, p: Puesto) => (p === v.yo ? "Tú" : nombreDe(v, p));

/** Quién señaló a quién, dicho desde quien lo lee: «Señalaste a Ana», «Te señaló», «Señaló a Beto». */
export const senalo = (v: VistaJunta, p: Puesto, a: Puesto | "nadie" | null | undefined) => { const tu = p === v.yo; return !a || a === "nadie" ? `No ${tu ? "señalaste" : "señaló"} a nadie` : a === v.yo ? "Te señaló" : `${tu ? "Señalaste" : "Señaló"} a ${nombreDe(v, a)}`; };

/** Milisegundos desde la última respuesta. Si el reloj está detenido, cero. */
export function useVan(corre: boolean, llego: number): number {
  const [x, setX] = useState({ de: 0, n: 0 });
  useEffect(() => {
    if (!corre) return;
    const f = () => setX({ de: llego, n: Date.now() - llego }), t0 = setTimeout(f, 0), t = setInterval(f, 250);
    return () => { clearTimeout(t0); clearInterval(t); };
  }, [corre, llego]);
  return corre && x.de === llego ? Math.min(Math.max(0, x.n), 12_000) : 0;
}

/** Las caras del equipo para señalar a alguien. */
export function Caritas({ v, color, sin, elegido, elegir, pie }: { v: VistaJunta; color: string; sin?: Puesto; elegido: string | null; elegir: (p: Puesto) => void; pie?: (p: Puesto) => ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 @xl:grid-cols-3">{v.gente.filter((g) => g.p !== sin).map((g) => <button key={g.p} type="button" aria-pressed={elegido === g.p} disabled={elegido !== null} onClick={() => elegir(g.p)} className={`${opcion} flex flex-col items-center gap-2 !p-3 text-center ${elegido === g.p ? elegida : ""}`}>
    <Cara jugador={g.nombre} color={color} className="h-16 w-16 @xl:h-20 @xl:w-20" /><span>{suyo(v, g.p)}</span>{pie?.(g.p)}</button>)}</div>;
}
/** A quién se espera, con nombre: nadie se queda viendo una pantalla sin saber qué pasa. */
export function Esperan({ v, van, texto = "Falta" }: { v: VistaJunta; van: Puesto[]; texto?: string }) {
  const no = v.gente.filter((g) => !van.includes(g.p) && g.p !== v.yo).map((g) => g.nombre);
  return <p role="status" className="mt-4 min-h-6 text-base text-zinc-400">{van.includes(v.yo) && no.length ? `${texto} ${lista(no)}…` : ""}</p>;
}
export const Nota = ({ children }: { children: ReactNode }) => <p className="mt-3 text-base leading-relaxed text-zinc-300">{children}</p>;
export const Solo = ({ titulo, children }: { titulo: string; children: ReactNode }) => <div className="mt-5 rounded-xl border-l-4 border-[var(--club)] bg-white/[0.05] p-4"><p className="text-sm text-zinc-400">{titulo}</p>{children}</div>;
export type De<K extends VistaJuego["j"]> = { v: VistaJunta; x: Extract<VistaJuego, { j: K }>; van: number; color: string; manda: Manda };
