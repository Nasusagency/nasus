"use client";

import { useEffect, useRef, useState } from "react";
import type { Partido } from "@/lib/academia/futbol";

const W = 192, H = 104, DURA = 13_000;
/** 4-3-3 mirando a la derecha; el rival es el espejo. */
const PUESTOS: [number, number][] = [[10, 52], [38, 20], [34, 42], [34, 62], [38, 84], [66, 30], [62, 52], [66, 74], [94, 22], [98, 52], [94, 82]];

/** El partido en pixeles: 90 minutos en 13 segundos. Los goles ya están decididos por las reglas; aquí solo se ven. Con `saltar` se va directo al marcador final. */
export default function Cancha({ partido, color, nombre, onFin, saltar = false }: { partido: Partido; color: string; nombre: string; onFin: () => void; saltar?: boolean }) {
  const lienzo = useRef<HTMLCanvasElement>(null), fin = useRef(onFin);
  const [minuto, setMinuto] = useState(0);
  const [gol, setGol] = useState<"" | "nuestro" | "suyo">("");
  useEffect(() => { fin.current = onFin; });
  useEffect(() => {
    const x = lienzo.current?.getContext("2d");
    if (!x || saltar || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => { setMinuto(90); setGol(""); fin.current(); }, 0);
      return () => clearTimeout(t);
    }
    let cuadro = 0, inicio = 0, desde = [96, 52], hacia = [96, 52], pase = 0, dura = 600, visto = -1, festejo = 0;
    const casa = PUESTOS, visita = PUESTOS.map(([a, b]) => [W - a, b] as [number, number]);
    const pinta = (t: number) => {
      inicio ||= t;
      const p = Math.min(1, (t - inicio) / DURA), m = Math.floor(p * 90);
      if (m !== visto) {
        visto = m; setMinuto(m);
        const g = partido.goles.find((q) => q.minuto === m);
        if (g) { festejo = t + 1100; setGol(g.nuestro ? "nuestro" : "suyo"); desde = [g.nuestro ? 160 : 32, 52]; hacia = [g.nuestro ? W - 3 : 3, 47 + (m % 3) * 5]; pase = t; dura = 260; }
      }
      if (festejo && t > festejo) { festejo = 0; setGol(""); desde = [96, 52]; hacia = [96, 52]; pase = t; dura = 200; }
      if (!festejo && t - pase > dura) {
        desde = hacia;
        const pronto = partido.goles.find((q) => q.minuto > m && q.minuto - m < 6), lado = pronto ? pronto.nuestro : Math.random() < 0.5;
        const q = (lado ? casa : visita)[pronto ? 8 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 10)];
        hacia = [q[0] + (Math.random() - 0.5) * 14, q[1] + (Math.random() - 0.5) * 12]; pase = t; dura = 320 + Math.random() * 380;
      }
      const k = Math.min(1, (t - pase) / dura), bx = desde[0] + (hacia[0] - desde[0]) * k, by = desde[1] + (hacia[1] - desde[1]) * k;
      for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? "#0d1a1c" : "#0f2022"; x.fillRect(i * 16, 0, 16, H); }
      x.fillStyle = "rgba(246,243,236,.28)";
      for (const [a, b, c, d] of [[2, 2, W - 4, 1], [2, H - 3, W - 4, 1], [2, 2, 1, H - 4], [W - 3, 2, 1, H - 4], [96, 2, 1, H - 4], [2, 26, 24, 1], [2, 78, 24, 1], [26, 26, 1, 53], [W - 26, 26, 24, 1], [W - 26, 78, 24, 1], [W - 26, 26, 1, 53]]) x.fillRect(a, b, c, d);
      for (let a = 0; a < 40; a++) x.fillRect(Math.round(96 + Math.cos(a / 40 * 6.283) * 14), Math.round(52 + Math.sin(a / 40 * 6.283) * 14), 1, 1);
      x.fillStyle = "#f6f3ec"; x.fillRect(0, 42, 2, 21); x.fillRect(W - 2, 42, 2, 21);
      const quien = (l: [number, number][], c: string, s: number) => l.forEach(([a, b], i) => {
        const jala = i ? 0.24 : 0.04, px = Math.round(a + (bx - a) * jala + Math.sin(t / 420 + i * 1.7 + s) * 2), py = Math.round(b + (by - b) * jala + Math.cos(t / 510 + i * 2.3 + s) * 2);
        x.fillStyle = "#050508"; x.fillRect(px - 1, py + 3, 5, 1);
        x.fillStyle = "#e0b48c"; x.fillRect(px, py - 2, 2, 2);
        x.fillStyle = c; x.fillRect(px - 1, py, 4, 3);
        x.fillStyle = "#f6f3ec"; x.fillRect(px - 1 + (Math.floor(t / 130 + i) % 2) * 2, py + 3, 1, 1);
      });
      quien(casa, color, 0); quien(visita, "#8b8fa3", 9);
      x.fillStyle = "#fff"; x.fillRect(Math.round(bx), Math.round(by - Math.sin(k * 3.14) * 5), 2, 2);
      if (p >= 1 && !festejo) return fin.current();
      cuadro = requestAnimationFrame(pinta);
    };
    cuadro = requestAnimationFrame(pinta);
    return () => cancelAnimationFrame(cuadro);
  }, [partido, color, saltar]);

  const van = (n: boolean) => partido.goles.filter((g) => g.nuestro === n && g.minuto <= minuto).length;
  return <div>
    <div className="mb-3 flex items-center justify-between gap-3 text-center">
      <p className="min-w-0 flex-1 text-sm font-bold leading-tight sm:text-lg" style={{ color }}>{nombre}</p>
      <p className="font-pixel text-4xl tabular-nums sm:text-6xl">{van(true)} <span className="text-zinc-600">-</span> {van(false)}</p>
      <p className="min-w-0 flex-1 text-sm font-bold leading-tight text-zinc-400 sm:text-lg">{partido.rival}</p>
    </div>
    <div className="relative overflow-hidden rounded-2xl border-2 border-[#f6f3ec]/15">
      <canvas ref={lienzo} width={W} height={H} aria-hidden="true" className="block w-full" style={{ imageRendering: "pixelated", aspectRatio: `${W} / ${H}`, background: "#0d1a1c" }} />
      <p className="font-pixel absolute left-3 top-2 text-sm text-[#c4a882] sm:text-xl">{minuto}&apos;</p>
      {gol && <p role="status" className="ac-gol font-pixel absolute inset-0 flex items-center justify-center text-6xl sm:text-8xl" style={{ color: gol === "nuestro" ? color : "#8b8fa3" }}>{gol === "nuestro" ? "¡GOL!" : "GOL"}</p>}
    </div>
  </div>;
}
