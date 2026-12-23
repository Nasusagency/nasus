"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Persona, Voto } from "@/lib/simulador/core";
import { pesos } from "@/lib/simulador/core";
import { Escenario, type Forma } from "./escenario";

export interface MandoMultitud { /** `espera`: siguen de ociosos (se cambian de lugar, saludan) en vez de hacerse para atrás. */ poner: (p: Persona[], dos?: boolean, espera?: boolean) => void; decidir: (i: number, grupo: number, voto: Voto) => void; acto: (m: "multitud" | "desfile" | Forma) => void; ola: (derecha?: boolean) => void; tecla: () => void; fiesta: () => void }
type Globo = { id: number; x: number; y: number; texto: string; borde: string };

const BORDE: Record<Voto["d"], string> = { compra: "border-[#00f2ff]/70", a: "border-[#00f2ff]/70", tal_vez: "border-[#c4a882]/70", b: "border-[#c4a882]/70", no: "border-white/20", ninguna: "border-white/20" };

/** Canvas con la gente, los globos con lo que van pensando y la ficha de quien toques. Lo mismo se dice en texto abajo. */
export default function Multitud({ inicial, mando, mudo = false, className = "" }: { inicial: Persona[]; mando: Ref<MandoMultitud>; /** Sin globos: lo que dicen ya se lee en el chat. */ mudo?: boolean; className?: string }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const esc = useRef<Escenario | null>(null);
  const gente = useRef<Persona[]>(inicial);
  const votos = useRef(new Map<number, Voto>());
  const ultimoGlobo = useRef(0);
  const [globos, setGlobos] = useState<Globo[]>([]);
  const [ficha, setFicha] = useState<{ p: Persona; v: Voto | null } | null>(null);

  useEffect(() => {
    if (!lienzo.current) return;
    const e = new Escenario(lienzo.current);
    esc.current = e;
    e.poner(gente.current, true);
    return () => { e.destruir(); esc.current = null; };
  }, []);

  useImperativeHandle(mando, () => ({
    poner(p, dos = false, espera = false) { gente.current = p; votos.current = new Map(); setGlobos([]); setFicha(null); esc.current?.poner(p, espera, dos); },
    decidir(i, grupo, voto) {
      votos.current.set(i, voto);
      esc.current?.decidir(i, grupo);
      const ahora = performance.now();
      if (!voto.pienso || ahora - ultimoGlobo.current < 620) return;
      ultimoGlobo.current = ahora;
      const c = esc.current?.cabeza(i), ancho = caja.current?.clientWidth ?? 0;
      if (!c || !ancho) return;
      const mitad = Math.min(118, ancho / 2 - 8);
      const g: Globo = { id: i, x: Math.min(ancho - mitad - 4, Math.max(mitad + 4, c.x)), y: Math.max(64, c.y), texto: voto.pienso, borde: BORDE[voto.d] };
      setGlobos((v) => [...v.filter((x) => Math.abs(x.x - g.x) > 150), g].slice(ancho < 640 ? -1 : -3));
    },
    acto: (m) => { setFicha(null); setGlobos([]); esc.current?.elegir(-1); esc.current?.acto(m); },
    ola: (d) => esc.current?.ola(d), tecla: () => esc.current?.tecla(), fiesta: () => esc.current?.fiesta(),
  }), []);

  // Los globos se van solos cuando ya nadie habla.
  useEffect(() => { if (!globos.length) return; const t = setTimeout(() => setGlobos([]), 3800); return () => clearTimeout(t); }, [globos]);

  const punto = (e: React.PointerEvent) => { const r = lienzo.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  return <div ref={caja} className={`relative ${className}`}>
    <canvas ref={lienzo} aria-hidden="true" className="absolute inset-0 h-full w-full cursor-pointer"
      onPointerMove={(e) => { if (e.pointerType === "mouse") esc.current?.mover(...punto(e)); }} onPointerLeave={() => esc.current?.salir()}
      onClick={(e) => { const [x, y] = punto(e as unknown as React.PointerEvent); const i = esc.current?.en(x, y) ?? -1; esc.current?.elegir(i); setGlobos([]); setFicha(i >= 0 && gente.current[i] ? { p: gente.current[i], v: votos.current.get(i) ?? null } : null); }} />
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {!mudo && globos.map((g) => <p key={g.id} style={{ left: g.x, top: g.y }} className={`sim-globo absolute w-max max-w-[min(236px,calc(100%-16px))] rounded-lg border bg-[#0d0d14]/95 px-3 py-2 text-[11px] leading-snug text-[#f6f3ec] shadow-lg ${g.borde}`}>{g.texto}</p>)}
    </div>
    {ficha && <div role="status" className="sim-sube absolute left-1/2 top-2 z-10 w-[min(340px,calc(100%-24px))] -translate-x-1/2 rounded-xl border border-[#c4a882]/60 bg-[#0d0d14]/95 p-3 text-xs leading-relaxed text-zinc-300 shadow-2xl">
      <button type="button" aria-label="Cerrar ficha" onClick={() => { esc.current?.elegir(-1); setFicha(null); }} className="absolute right-1 top-1 grid h-9 w-9 place-items-center text-zinc-400 hover:text-white">✕</button>
      <p className="pr-8 font-[family-name:var(--font-display)] text-sm font-bold text-[#f6f3ec]">{ficha.p.hombre ? "Hombre" : "Mujer"}, {ficha.p.edad} años · {ficha.p.estado}</p>
      <p className="mt-1">{ficha.p.estudios[0].toUpperCase() + ficha.p.estudios.slice(1)} · viven {ficha.p.integrantes} en casa con {pesos(ficha.p.ingresoHogar)} al mes</p>
      <p className="mt-2 border-t border-white/10 pt-2 text-[#f6f3ec]">{ficha.v ? `«${ficha.v.pienso}»` : "Todavía no ve tu idea."}</p>
    </div>}
  </div>;
}
