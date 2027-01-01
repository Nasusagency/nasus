"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { campo, display } from "@/app/academia/_ui/Piezas";
import type { Cuenta } from "@/lib/criterio/futuros";
import type { Vista } from "@/lib/criterio/sesion";
import { cifra, Texto } from "./Piezas";

/** Los mil futuros: el dibujo, los números y el «¿y si…?». Los colores se distinguen también sin ver bien el rojo; el número va siempre al lado. */
export type LosMil = NonNullable<NonNullable<Vista["futuros"]>["mil"]>;
type Metrica = LosMil["metricas"][number];
export const COMOS = ["bien", "costo", "herida"] as const;
export type Como = (typeof COMOS)[number];
export const TONO: Record<Como, string> = { bien: "#0a9aa5", costo: "#ca8f0c", herida: "#d62a4b" };
const DE_LETRA: Record<string, Como> = { b: "bien", c: "costo", h: "herida" };
export const Cuadro = ({ como, className = "h-4 w-4" }: { como: Como; className?: string }) => <span aria-hidden="true" className={`inline-block shrink-0 [print-color-adjust:exact] ${className}`} style={{ background: TONO[como] }} />;

/** Mil cuadros: aparecen por número y luego se juntan por color. `elegido` lleva marco. */
export function Mosaico({ todos, elegido, elegir }: { todos: string; elegido: number | null; elegir: (n: number) => void }) {
  const caja = useRef<HTMLDivElement>(null), lienzo = useRef<HTMLCanvasElement>(null), mide = useRef({ cols: 40, paso: 8 }), salio = useRef(false), marca = useRef(elegido);
  const { orden, lugar } = useMemo(() => { const o = COMOS.flatMap((k) => [...todos].flatMap((x, i) => (DE_LETRA[x] === k ? [i] : []))), l: number[] = []; o.forEach((i, k) => { l[i] = k; }); return { orden: o, lugar: l }; }, [todos]);
  /** De 0 a 1 van apareciendo; de 1 a 2 se acomodan. */
  const pinta = useCallback((t: number) => {
    const c = lienzo.current, g = c?.getContext("2d"), ancho = caja.current?.clientWidth ?? 0; if (!c || !g || !ancho) return;
    const cols = ancho < 640 ? 40 : 50, paso = ancho / cols, alto = Math.ceil(todos.length / cols) * paso, dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(ancho * dpr), h = Math.round(alto * dpr); mide.current = { cols, paso };
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; c.style.height = `${alto}px`; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, ancho, alto);
    const j = Math.max(0, Math.min(1, t - 1)), s = j * j * (3 - 2 * j), lado = paso - (paso > 12 ? 2 : 1), hasta = Math.min(1, t) * todos.length, donde = (i: number) => { const k = lugar[i]; return [((i % cols) * (1 - s) + (k % cols) * s) * paso, (Math.floor(i / cols) * (1 - s) + Math.floor(k / cols) * s) * paso]; };
    for (let i = 0; i < hasta; i++) { const [x, y] = donde(i); g.fillStyle = TONO[DE_LETRA[todos[i]]]; g.fillRect(x, y, lado, lado); }
    const m = marca.current; if (m !== null && t >= 2) { const [x, y] = donde(m); g.fillStyle = "#f6f3ec"; g.fillRect(x - 3, y - 3, lado + 6, lado + 6); g.fillStyle = TONO[DE_LETRA[todos[m]]]; g.fillRect(x, y, lado, lado); }
  }, [todos, lugar]);
  useEffect(() => {
    if (salio.current || matchMedia("(prefers-reduced-motion: reduce)").matches) { salio.current = true; pinta(2); return; }
    let cuadro = 0, t0 = 0;
    const anda = (ms: number) => { t0 ||= ms; const s = (ms - t0) / 1_000, t = s < 1.4 ? s / 1.4 : s < 2 ? 1 : Math.min(2, 1 + (s - 2) / 1.1); pinta(t); if (t < 2) cuadro = requestAnimationFrame(anda); else salio.current = true; };
    cuadro = requestAnimationFrame(anda); return () => cancelAnimationFrame(cuadro);
  }, [pinta]);
  useEffect(() => { marca.current = elegido; if (salio.current) pinta(2); }, [elegido, pinta]);
  useEffect(() => { const o = new ResizeObserver(() => { if (salio.current) pinta(2); }); if (caja.current) o.observe(caja.current); return () => o.disconnect(); }, [pinta]);
  return <div ref={caja}><canvas ref={lienzo} aria-hidden="true" className="block w-full cursor-pointer" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(), { cols, paso } = mide.current, n = orden[Math.floor((e.clientY - r.top) / paso) * cols + Math.floor((e.clientX - r.left) / paso)]; if (n !== undefined) elegir(n); }} /></div>;
}

/** Cuántos de cada uno, con un botón para ver uno por dentro. */
export function Leyenda({ todos, como, ver }: { todos: string; como: LosMil["como"]; ver: (n: number) => void }) {
  const de = (k: Como) => [...todos].flatMap((x, i) => (DE_LETRA[x] === k ? [i] : []));
  return <ul className="mt-5 divide-y divide-white/10 border-y border-white/10">{COMOS.map((k) => { const l = de(k); return <li key={k} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"><Cuadro como={k} className="h-5 w-5" /><span className={`${display} w-14 text-2xl font-bold tabular-nums`}>{cifra(l.length)}</span><span className="min-w-0 flex-1 basis-52 text-base leading-snug sm:text-lg">{como[k]}</span>{l.length > 0 && <Texto onClick={() => ver(l[Math.floor(Math.random() * l.length)])}>Ver uno</Texto>}</li>; })}</ul>;
}

export const valor = (m: Metrica, n: number) => (m.de === "pesos" ? `${n < 0 ? "−" : ""}$${cifra(Math.abs(n))}` : cifra(n));
const UNIDAD: Record<Metrica["de"], string> = { mil: "de cada mil futuros", cien: "de cada cien personas", pesos: "en un futuro típico" };
/** Una barra con su número. El dinero sale del centro: a la izquierda falta, a la derecha sobra. */
const Barrita = ({ m, n, tope, nombre, tono }: { m: Metrica; n: number; tope: number; nombre: string; tono: string }) => { const plata = m.de === "pesos", p = (Math.abs(n) / tope) * (plata ? 50 : 100); return <div className="flex items-center gap-3"><dt className="w-24 shrink-0 text-sm leading-tight text-[var(--s,#a1a1aa)] sm:w-44 print:w-28">{nombre}</dt><span aria-hidden="true" className="relative h-3 flex-1 bg-[var(--r,rgb(255_255_255/.1))] [print-color-adjust:exact]"><span className="absolute inset-y-0 transition-[width,left] duration-500 motion-reduce:transition-none [print-color-adjust:exact]" style={{ width: `${p}%`, left: plata ? `${n < 0 ? 50 - p : 50}%` : 0, background: tono }} />{plata && <span className="absolute -inset-y-1 left-1/2 w-px bg-[var(--s,#a1a1aa)]" />}</span><dd className={`shrink-0 text-right text-base font-bold tabular-nums ${plata ? "w-24" : "w-12"}`}>{valor(m, n)}</dd></div>; };
/** Cada cosa que se mide, con las filas que se comparan. La que importa va en color y las demás en gris. */
export function Barras({ metricas, filas, tope }: { metricas: LosMil["metricas"]; filas: readonly { id: string; nombre: string; mia: boolean; cuenta: Cuenta }[]; /** El dinero más grande que se compara. */ tope: number }) {
  return <div className="mt-6 grid gap-x-12 gap-y-7 lg:grid-cols-2 print:mt-4 print:grid-cols-2 print:gap-x-8 print:gap-y-5">{metricas.map((m) => <div key={m.id} className="break-inside-avoid"><p className="text-base font-bold leading-snug">{m.nombre} <span className="font-normal text-[var(--s,#a1a1aa)]">{UNIDAD[m.de]}</span></p><dl className="mt-2 grid gap-1.5">{filas.map((f) => <Barrita key={f.id} m={m} n={f.cuenta[m.id]} nombre={f.nombre} tope={m.de === "mil" ? 1_000 : m.de === "cien" ? 100 : tope} tono={f.mia ? "var(--m,#00f2ff)" : "#71717a"} />)}</dl></div>)}</div>;
}
export const topeDe = (cuentas: readonly Cuenta[]) => Math.max(1, ...cuentas.map((c) => Math.abs(c.caja)));

/** Cambia una cosa y mira qué se mueve. Es la misma suerte: la diferencia es solo por lo que se decidió. */
export function YSi({ mil, pregunta, opciones }: { mil: LosMil; pregunta: string; opciones: readonly { id: string; nombre: string }[] }) {
  const suyo: Record<string, string> = mil.plan ?? { opcion: opciones[0].id, ...Object.fromEntries(mil.ajustes.map((a) => [a.id, a.opciones[0].id])) }, [x, setX] = useState(suyo), clave = (p: Record<string, string>) => [p.opcion, ...mil.ajustes.map((a) => p[a.id])].join("."), otro = clave(x) !== clave(suyo);
  const preguntas = [{ id: "opcion", pregunta, de: opciones.map((o) => ({ id: o.id, texto: o.nombre })) }, ...mil.ajustes.map((a) => ({ id: a.id, pregunta: a.pregunta, de: a.opciones }))];
  const filas = [...(mil.plan ? [{ id: "suyo", nombre: "Lo tuyo", mia: true, cuenta: mil.tabla[clave(suyo)] }] : []), { id: "asi", nombre: mil.plan ? "Cambiándole" : "Así", mia: !mil.plan, cuenta: mil.tabla[clave(x)] }];
  return <><div className="mt-5 grid gap-4 sm:grid-cols-2">{preguntas.map((q) => <label key={q.id} className="flex flex-col justify-end text-base leading-snug text-zinc-300">{q.pregunta}<select value={x[q.id]} onChange={(e) => setX({ ...x, [q.id]: e.target.value })} className={`${campo} mt-1.5 ${x[q.id] !== suyo[q.id] ? "!border-[#00f2ff]" : ""}`}>{q.de.map((o) => <option key={o.id} value={o.id}>{o.texto}</option>)}</select></label>)}</div>
    {mil.plan && <p className="mt-3 min-h-11">{otro ? <Texto onClick={() => setX(suyo)}>Regresar a lo mío</Texto> : <span className="text-base text-zinc-400">Así lo decidiste tú.</span>}</p>}
    <Barras metricas={mil.metricas} filas={filas} tope={topeDe(Object.values(mil.tabla))} /></>;
}
