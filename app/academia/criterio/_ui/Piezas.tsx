"use client";

import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
import { Tecla, campo, display } from "@/app/academia/_ui/Piezas";
import { SEGURO, type Seguro } from "@/lib/criterio/comun";

/** Lo que se repite en las pantallas de Nasus Criterio, de quien participa y de quien modera. */
export type Mandar = (x: Record<string, unknown>) => Promise<boolean>;
export const lista = (x: readonly string[]) => new Intl.ListFormat("es-MX").format(x);
export const cifra = (n: number) => n.toLocaleString("es-MX");

export const Encabezado = ({ antes, titulo, children }: { antes?: ReactNode; titulo: ReactNode; children?: ReactNode }) => <header>{antes && <p className="text-base text-[#c4a882]">{antes}</p>}<h1 className={`${display} mt-1 text-balance text-3xl font-bold leading-tight sm:text-5xl`}>{titulo}</h1>{children && <div className="mt-4 max-w-2xl text-lg leading-relaxed text-zinc-300">{children}</div>}</header>;
/** El botón que sigue, siempre a la mano del pulgar. */
export const Barra = ({ children }: { children: ReactNode }) => <div className="sticky bottom-0 z-10 -mx-5 mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 bg-[#050508] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0">{children}</div>;
/** El mismo botón, cuando hay algo que llenar. Si falta algo lo dice ahí mismo, en vez de quedarse apagado sin explicar. */
export function Sigue({ falta, hacer, children, otro }: { falta: string; hacer: () => unknown; children: ReactNode; otro?: ReactNode }) {
  const [dijo, setDijo] = useState(false), [va, setVa] = useState(false);
  return <Barra>{dijo && falta && <p role="alert" className="mi-entra w-full text-lg font-bold text-[#c4a882]">{falta}</p>}<Tecla disabled={va} onClick={async () => { setDijo(!!falta); if (falta) return; setVa(true); await hacer(); setVa(false); }}>{children}</Tecla>{otro}</Barra>;
}
export const Texto = ({ children, ...p }: { children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" {...p} className={`min-h-11 text-base text-zinc-300 underline underline-offset-4 hover:text-white ${p.className ?? ""}`}>{children}</button>;

/** Una respuesta escrita. El contador sale solo cuando ya casi no cabe. */
export function Area({ pregunta, pista, valor, poner, max, filas = 4, claro = false }: { pregunta: ReactNode; pista?: ReactNode; valor: string; poner: (t: string) => void; max: number; filas?: number; claro?: boolean }) {
  const id = useId(), van = [...valor].length;
  return <div className="mt-8"><label htmlFor={id} className="block text-balance text-xl font-bold leading-snug">{pregunta}</label>{pista && <p id={`${id}p`} className="mt-1 max-w-2xl text-base leading-relaxed text-zinc-400">{pista}</p>}
    <textarea id={id} aria-describedby={pista ? `${id}p` : undefined} value={valor} rows={filas} maxLength={max} onChange={(e) => poner(e.target.value)} className={`${claro ? "w-full rounded-sm border-2 border-transparent bg-[#f6f3ec] p-5 text-base text-[#0d0d14] outline-none focus:border-[#00f2ff] sm:text-lg" : campo} mt-3 block resize-y leading-relaxed`} />
    {van > max * 0.8 && <p className="mt-1 text-sm text-[#c4a882]">Te quedan {max - van} letras.</p>}</div>;
}
/** Una opción con lo que implica. Se escoge una. */
export function Escoge<T extends string>({ nombre, de, valor, poner, columnas = "sm:grid-cols-2" }: { nombre: string; de: readonly { id: T; nombre: string; dice?: string }[]; valor: T | ""; poner: (x: T) => void; columnas?: string }) {
  const g = useId();
  return <fieldset className="mt-6"><legend className="sr-only">{nombre}</legend><div className={`grid gap-3 ${columnas}`}>{de.map((o) => <label key={o.id} className={`mi-press flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#f6f3ec] sm:p-5 ${valor === o.id ? "border-[#00f2ff] bg-[#00f2ff]/10" : "border-white/15 hover:border-white/40"}`}>
    <input type="radio" name={g} value={o.id} checked={valor === o.id} onChange={() => poner(o.id)} className="sr-only" /><span aria-hidden="true" className={`mt-1 h-5 w-5 shrink-0 border-2 ${valor === o.id ? "border-[#00f2ff] bg-[#00f2ff]" : "border-white/40"}`} /><span><span className="block text-lg font-bold leading-snug">{o.nombre}</span>{o.dice && <span className="mt-1 block text-base leading-relaxed text-zinc-300">{o.dice}</span>}</span></label>)}</div></fieldset>;
}
export const Confianza = ({ valor, poner }: { valor: Seguro | 0; poner: (x: Seguro) => void }) => <fieldset className="mt-8"><legend className="text-xl font-bold leading-snug">¿Qué tanto confías en lo que decidiste?</legend>
  <div className="mt-4 grid max-w-xl grid-cols-5 gap-2">{SEGURO.map((t, i) => { const n = (i + 1) as Seguro; return <button key={t} type="button" aria-pressed={valor === n} onClick={() => poner(n)} className="mi-press group flex flex-col justify-end gap-2 text-center"><span aria-hidden="true" className={`block w-full border-2 transition-colors ${valor >= n ? "border-[#00f2ff] bg-[#00f2ff]" : "border-white/20 group-hover:border-white/50"}`} style={{ height: `${1 + i * 0.65}rem` }} /><span className={`min-h-10 text-xs leading-tight sm:text-sm ${valor === n ? "font-bold text-[#f6f3ec]" : "text-zinc-400"}`}>{t}</span></button>; })}</div></fieldset>;

/** Lo que se va escribiendo queda en este aparato: si se recarga la página, no se pierde. */
export function useBorrador<T extends object>(clave: string, inicial: T): [T, (x: Partial<T>) => void, () => void] {
  const [x, setX] = useState<T>(() => { try { const g = localStorage.getItem(clave); return g ? { ...inicial, ...JSON.parse(g) as Partial<T> } : inicial; } catch { return inicial; } });
  useEffect(() => { try { localStorage.setItem(clave, JSON.stringify(x)); } catch { /* sin espacio o en privado: sigue sin guardar */ } }, [clave, x]);
  return [x, useCallback((y) => setX((z) => ({ ...z, ...y })), []), useCallback(() => { try { localStorage.removeItem(clave); } catch { /* nada que borrar */ } }, [clave])];
}
/** Cuánto falta, contado con la hora del servidor. */
export function useReloj(cada = 1_000): number { const [t, setT] = useState(0); useEffect(() => { const f = () => setT(Date.now()), a = setTimeout(f, 0), i = setInterval(f, cada); return () => { clearTimeout(a); clearInterval(i); }; }, [cada]); return t; }
export const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1_000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
