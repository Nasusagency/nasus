"use client";

import { useEffect, useRef } from "react";
import { azarDe, type Decision, type Persona } from "@/lib/simulador/core";

export interface Mensaje { i: number; p: Persona; texto: string; d: Decision }

const PIEL = ["#f1c9a5", "#d9a066", "#b97a4b", "#8d5524"], PELO = ["#2b1a12", "#4a2c1a", "#0f0f14", "#7a7a85"];
const BORDE: Partial<Record<Decision, string>> = { compra: "border-[#00f2ff]", a: "border-[#00f2ff]", tal_vez: "border-[#c4a882]", b: "border-[#c4a882]" };

/** La carita de cada quien, del mismo estilo que la multitud. */
function Cara({ m }: { m: Mensaje }) {
  const r = azarDe(`${m.i}-${m.p.edad}`), piel = PIEL[Math.floor(r() * 4)], pelo = m.p.edad > 62 ? "#c9c9d2" : PELO[Math.floor(r() * 4)];
  return <svg viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true" className="mt-0.5 h-8 w-8 shrink-0 rounded-md bg-white/10">
    <rect x="1" y="1" width="6" height={m.p.hombre ? 2 : 6} fill={pelo} /><rect x="2" y="2" width="4" height="4" fill={piel} /><rect x="3" y="3" width="1" height="1" fill="#0d0d14" /><rect x="5" y="3" width="1" height="1" fill="#0d0d14" /><rect x="1" y="7" width="6" height="1" fill={m.d === "compra" ? "#00f2ff" : m.d === "tal_vez" ? "#c4a882" : "#52525b"} />
  </svg>;
}

/** Tu oferta como mensaje y la gente contestando, como en WhatsApp. Son respuestas simuladas y así se dice. */
export default function Platica({ oferta, mensajes, vivo = false, className = "" }: { oferta: string; mensajes: Mensaje[]; vivo?: boolean; className?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => { if (vivo) caja.current?.scrollTo({ top: caja.current.scrollHeight, behavior: "smooth" }); }, [mensajes, vivo]);
  return <div className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0b141a] text-left ${className}`}>
    <p className="shrink-0 border-b border-white/10 bg-white/[.04] px-3 py-1.5 text-[11px] text-zinc-400">Respuestas simuladas</p>
    <div ref={caja} className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3 text-[13px] leading-snug sm:text-sm">
      <p className="ml-auto w-fit max-w-[85%] rounded-xl rounded-tr-sm bg-[#005c4b] px-3 py-2 text-[#f6f3ec]">{oferta}</p>
      {mensajes.map((m) => <div key={m.i} className={`flex max-w-[92%] gap-2 ${vivo ? "sim-llega" : ""}`}><Cara m={m} />
        <p className={`rounded-xl rounded-tl-sm border-l-2 bg-[#202c33] px-3 py-1.5 text-[#f6f3ec] ${BORDE[m.d] ?? "border-zinc-600"}`}><span className="block text-[11px] text-zinc-400">{m.p.hombre ? "Hombre" : "Mujer"}, {m.p.edad} · {m.p.estado}</span>{m.texto}</p></div>)}
    </div>
  </div>;
}
