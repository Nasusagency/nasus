"use client";

import { useEffect, useRef, useState } from "react";
import { DIBUJOS, FONDOS, type Dibujo } from "@/lib/articulos/portada";
import { mil, type Estreno as Datos } from "@/lib/academia/canal";

const W = 192, H = 104, DURA = 12_000;
const PIEL = ["#e0b48c", "#b57f58", "#8a5a3c", "#f0cfae"], ROPA = ["#f6f3ec", "#c4a882", "#3c6f74", "#8b8fa3", "#a5563f"];
const sale = (p: number) => 1 - (1 - p) ** 2.2;
/** Al azar, pero siempre igual para la misma persona de la plaza. */
const fijo = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** Cara de pixeles para cada cuenta inventada: cinco por cinco, igual de los dos lados. */
function Monito({ nombre }: { nombre: string }) {
  let h = 7;
  for (const c of nombre) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const color = ["#00f2ff", "#c4a882", "#f2545b", "#7bd88f", "#a78bfa", "#ff9f43"][h % 6];
  return <svg viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden="true" className="h-9 w-9 shrink-0 rounded-md bg-[#1a1a26] p-1">{Array.from({ length: 15 }, (_, i) => h >> (i + 4) & 1 ? [i % 3, 4 - i % 3].map((x) => <rect key={`${i}-${x}`} x={x} y={Math.floor(i / 3)} width="1" height="1" fill={color} />) : null)}</svg>;
}

/** Sale el video: la plaza se llena frente a la pantalla, sube el contador y van cayendo los comentarios. Lo que pasa ya lo decidieron las reglas; aquí solo se ve. */
export default function Estreno({ d, nombre, dibujo, color, listo, onFin }: { d: Datos; nombre: string; dibujo: Dibujo; color: string; listo: boolean; onFin: () => void }) {
  const lienzo = useRef<HTMLCanvasElement>(null), cuenta = useRef<HTMLSpanElement>(null), fin = useRef(onFin);
  const [hasta, setHasta] = useState(0), total = d.comentarios.length;
  useEffect(() => { fin.current = onFin; });
  useEffect(() => {
    const x = lienzo.current?.getContext("2d");
    if (!x) return;
    const { fondo, filas } = DIBUJOS[dibujo] as { fondo: keyof typeof FONDOS; filas: readonly string[] }, tono = FONDOS[fondo], gente = Math.max(10, Math.min(130, Math.round(d.vistas / 1400)));
    const plaza = Array.from({ length: gente }, (_, i) => ({ x: 6 + fijo(i, 1) * (W - 14), y: 62 + Math.sqrt(fijo(i, 2)) * 33, lado: fijo(i, 3) < 0.5 ? -6 : W + 4, entra: fijo(i, 4) * 0.72, i })).sort((a, b) => a.y - b.y);
    const pinta = (p: number, t: number) => {
      const apagon = !!d.falla && p > 0.5 && p < 0.58;
      x.fillStyle = "#07070f"; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { x.fillStyle = Math.sin(t / 600 + i * 2.1) > 0.2 ? "#3a3a52" : "#20202e"; x.fillRect(Math.floor(fijo(i, 7) * W), Math.floor(fijo(i, 8) * 40), 1, 1); }
      // Edificios con ventanas prendidas.
      for (let i = 0; i < 8; i++) {
        const bx = i < 4 ? i * 14 - 4 : W - (i - 3) * 14 + 4, alto = 22 + Math.floor(fijo(i, 9) * 22);
        x.fillStyle = "#0e0e19"; x.fillRect(bx, 58 - alto, 13, alto + 2);
        for (let v = 0; v < 12; v++) if (fijo(i * 13 + v, 10) > 0.5) { x.fillStyle = "#4a3f2c"; x.fillRect(bx + 2 + (v % 3) * 4, 61 - alto + Math.floor(v / 3) * 6, 2, 3); }
      }
      x.fillStyle = "#10101b"; x.fillRect(0, 58, W, H - 58);
      x.fillStyle = "#171724"; for (let i = 0; i < 9; i++) x.fillRect(0, 62 + i * 5, W, 1);
      // La pantalla.
      x.fillStyle = "#2a2a3a"; x.fillRect(62, 52, 3, 12); x.fillRect(W - 65, 52, 3, 12); x.fillRect(56, 4, 80, 50);
      x.fillStyle = apagon ? "#000" : tono.base; x.fillRect(58, 6, 76, 46);
      if (!apagon) {
        const arriba = Math.round(6 + (42 - filas.length * 3) / 2 + Math.sin(t / 300));
        filas.forEach((f, r) => { for (let c = 0; c < f.length; c++) if (f[c] !== ".") { x.fillStyle = f[c] === "#" ? tono.a : tono.b; x.fillRect(75 + c * 3, arriba + r * 3, 3, 3); } });
        x.fillStyle = color; x.fillRect(58, 50, Math.round(76 * p), 2);
      }
      // Quien llega camina hasta su lugar y de vez en cuando brinca.
      for (const q of plaza) {
        const k = Math.max(0, Math.min(1, (p - q.entra) / 0.14)); if (!k) continue;
        const seVa = d.falla && q.i % 8 === 0 && p > 0.6 ? Math.min(1, (p - 0.6) / 0.2) : 0; if (seVa >= 1) continue;
        const camina = k < 1 || seVa > 0, px = Math.round(q.lado + (q.x - q.lado) * (1 - (1 - k) ** 2) * (1 - seVa)), brinca = camina ? Math.floor(t / 110 + q.i) % 2 : Math.sin(t / 170 + q.i * 1.9) > 0.86 ? 2 : 0, py = Math.round(q.y) - brinca;
        x.fillStyle = "#07070f"; x.fillRect(px - 1, Math.round(q.y) + 6, 5, 1);
        x.fillStyle = PIEL[q.i % 4]; x.fillRect(px, py - 1, 3, 2);
        x.fillStyle = q.i % 5 ? "#15151f" : "#5a3a28"; x.fillRect(px, py - 2, 3, 1);
        x.fillStyle = q.i % 6 ? ROPA[q.i % 5] : color; x.fillRect(px, py + 1, 3, 4);
        x.fillStyle = "#22222e"; x.fillRect(px + (camina && Math.floor(t / 110) % 2 ? 1 : 0), py + 5, 1, 1); x.fillRect(px + 2, py + 5, 1, 1);
        if (q.i % 9 === 3 && !camina) { x.fillStyle = "#d8f9ff"; x.fillRect(px + 3, py, 1, 2); }
      }
    };
    if (listo || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => { pinta(1, 0); setHasta(total); if (cuenta.current) cuenta.current.textContent = mil(d.vistas); fin.current(); }, 0);
      return () => clearTimeout(t);
    }
    let cuadro = 0, inicio = 0, visto = 0;
    const paso = (t: number) => {
      inicio ||= t;
      const p = Math.min(1, (t - inicio) / DURA), n = Math.min(total, Math.floor((p - 0.12) / 0.8 * total) + 1);
      pinta(p, t);
      if (cuenta.current) cuenta.current.textContent = mil(Math.max(1_000, d.vistas * sale(p)));
      if (n > visto) { visto = n; setHasta(n); }
      if (p >= 1) return fin.current();
      cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [d, dibujo, color, listo, total]);

  return <>
    <div className="relative overflow-hidden rounded-2xl border-2 border-[#f6f3ec]/15">
      <canvas ref={lienzo} width={W} height={H} aria-hidden="true" className="block w-full" style={{ imageRendering: "pixelated", aspectRatio: `${W} / ${H}`, background: "#07070f" }} />
      <p className="absolute left-3 top-2 leading-none sm:left-5 sm:top-4"><span ref={cuenta} className="font-pixel text-xl tabular-nums sm:text-4xl" style={{ textShadow: "0 3px 0 #050508" }}>1 mil</span><span className="block text-xs text-zinc-300 sm:text-base">vistas</span></p>
    </div>
    <section aria-label={`Comentarios de ${nombre}`} className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <ul className="grid gap-2">{d.comentarios.slice(0, hasta).map((c) => <li key={c.dice} className="mi-entra flex gap-3 rounded-xl bg-white/[0.05] p-3"><Monito nombre={c.de} /><span className="min-w-0"><span className="block truncate text-xs text-zinc-400 sm:text-sm">{c.de}</span><span className="block text-base leading-snug sm:text-lg">{c.dice}</span></span></li>)}</ul>
    </section>
  </>;
}
