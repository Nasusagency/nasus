"use client";

import { useState, type ReactNode } from "react";
import { NOMBRE_FRENO, compararPareado, palabrasDe, pesos, type Accion, type Voto } from "@/lib/simulador/core";
import type { Resultado } from "@/lib/simulador/motor";
import { precioTexto, soloDetalle, soloProducto, type Campos, type Corrida, type Mezcla } from "./useSimulacion";

const display = "font-[family-name:var(--font-display)]";
const recorte = (v: number) => (v >= 100 ? Math.round(v / 5) * 5 : Math.round(v));
export const titulo = (c: Campos) => [c.producto, precioTexto(c)].filter(Boolean).join(" ");
export const titularDe = (r: Resultado) => r.gana === "empate" ? "Empate: la diferencia es tan chica que pudo ser suerte." : r.gana ? `Gana la versión ${r.gana.toUpperCase()}.` : r.resumen?.titular ?? `${r.conteos.compra ?? 0} de ${r.conteos.total} ${palabrasDe(r).harian}.`;
const TONO = { una: ["text-[#00f2ff]", "text-[#c4a882]", "text-zinc-500"], dos: ["text-[#00f2ff]", "text-zinc-500", "text-[#c4a882]"] };

/** Los tres conteos en grande. La multitud de abajo dice lo mismo. */
export function Cuentas({ cuenta, dos = false, accion }: { cuenta: number[]; dos?: boolean; accion?: Accion | null }) {
  return <div className="grid grid-cols-3 text-center" aria-hidden="true">
    {cuenta.map((c, i) => <div key={i}>
      <p className={`font-pixel text-5xl tabular-nums sm:text-6xl ${TONO[dos ? "dos" : "una"][i]}`}>{c}</p>
      <p className="mt-1 text-[11px] uppercase tracking-widest text-zinc-400">{(dos ? ["Eligen A", "Ninguna", "Eligen B"] : [palabrasDe({ accion: accion ?? "compra" }).hacen, "Tal vez", "No"])[i]}</p>
    </div>)}
  </div>;
}

/** El producto dice una cosa y los detalles otra: se pregunta antes de gastar la simulación. */
export function Cual({ m, pregunta = true, onProbar, onCorregir }: { m: Mezcla; pregunta?: boolean; onProbar: (c: Campos, junto: boolean) => void; onCorregir: () => void }) {
  const precio = precioTexto(m.campos), con = (t: string) => `${t}${precio && ` a ${precio}`}`;
  const boton = "mi-press min-h-12 rounded-xl border-2 border-[#00f2ff]/60 px-4 py-2 text-base font-bold leading-snug text-[#f6f3ec] transition-colors hover:bg-[#00f2ff]/10";
  return <div role="alert" className="sim-sube mx-auto mt-3 max-w-xl rounded-2xl border border-[#c4a882]/60 bg-[#0b0b12]/95 p-4 text-center">
    <p className="text-sm leading-snug text-zinc-200 sm:text-base">Arriba dice «{m.a}» y en los detalles dice «{m.b}».{pregunta && " ¿Cuál pruebo?"}</p>
    <div className="mt-3 grid gap-2 sm:grid-cols-2"><button type="button" onClick={() => onProbar(soloProducto(m), true)} className={boton}>{con(m.a)}</button><button type="button" onClick={() => onProbar(soloDetalle(m), true)} className={boton}>{con(m.b)}</button></div>
    <div className="mt-1 flex flex-wrap justify-center gap-x-5">{([["Es lo mismo, pruébalo así", () => onProbar(m.campos, true)], ["Corregir", onCorregir]] as const).map(([t, f]) => <button key={t} type="button" onClick={f} className="mi-press min-h-11 text-sm text-zinc-400 underline underline-offset-4 hover:text-white">{t}</button>)}</div>
  </div>;
}

/** Qué los frena, de más a menos. */
export function Frenos({ r, max = 5 }: { r: Resultado; max?: number }) {
  const tope = Math.max(1, ...r.frenos.map((f) => f.n));
  if (!r.frenos.length) return <p>Casi nadie puso peros.</p>;
  return <ul className="space-y-2.5">{r.frenos.slice(0, max).map((f) => <li key={f.freno}>
    <div className="flex justify-between gap-3"><span>{NOMBRE_FRENO[f.freno]}</span><span className="tabular-nums text-zinc-400">{f.n}</span></div>
    <div className="mt-1 h-1.5 rounded bg-white/[.06]"><div className="sim-barra h-full rounded bg-[#c4a882]" style={{ width: `${(f.n / tope) * 100}%` }} /></div>
  </li>)}</ul>;
}

export function Grupo({ r }: { r: Resultado }) {
  return r.grupo ? <p><b className="text-[#f6f3ec]">Destacan: {r.grupo.grupo}.</b> Su interés es de {r.grupo.dentro} de 100, contra {r.grupo.fuera} en los demás.</p> : <p>Ningún grupo sobresale con claridad: reaccionan parecido por edad, ingreso y lugar.</p>;
}

export const frasesDe = (r: Resultado, cadaUna = 2) => r.frases.filter((f, i, l) => l.filter((x) => x.d === f.d).indexOf(f) < cadaUna);
export const bordeDe = (d: Voto["d"]) => d === "compra" || d === "a" ? "border-[#00f2ff]" : d === "tal_vez" || d === "b" ? "border-[#c4a882]" : "border-zinc-600";

/** Al cambiar el precio: qué hizo la misma gente. Solo se compara si de verdad opinó la misma gente. */
export function Cambio({ c, anterior }: { c: Corrida; anterior: Corrida | null }) {
  const cambio = anterior && !c.b && JSON.stringify(anterior.personas) === JSON.stringify(c.personas) ? compararPareado(anterior.votos, c.votos) : null;
  if (!cambio || !anterior) return null;
  return <div className="rounded-2xl border border-[#00f2ff]/40 bg-[#00f2ff]/[.06] p-4 text-sm text-[#f6f3ec]">
    <p>La misma gente, de {precioTexto(anterior.campos) || "sin precio"} a <b>{precioTexto(c.campos)}</b>: <b className="text-[#00f2ff]">{cambio.suben} se animaron más</b> y <b className="text-[#c4a882]">{cambio.bajan} se echaron para atrás</b>.</p>
    <p className="mt-1 text-xs text-zinc-400">{cambio.claro ? "El cambio es claro." : "La diferencia es chica: pudo ser suerte."}</p>
  </div>;
}

/** Dos precios sugeridos y uno libre. */
export function OtroPrecio({ precio, onPrecio, grande = false }: { precio: number; onPrecio: (p: number) => void; grande?: boolean }) {
  const [propio, setPropio] = useState("");
  const boton = grande ? "mi-tecla mi-tecla--papel min-h-16 rounded-xl px-6 text-2xl font-bold" : "mi-press min-h-11 rounded-lg border border-white/20 px-4 font-semibold text-[#f6f3ec] transition hover:border-[#00f2ff]";
  return <div className={`flex flex-wrap items-center gap-2 ${grande ? "justify-center gap-4" : ""}`}>
    {[0.8, 1.2].map((m) => { const p = Math.max(1, recorte(precio * m)); return <button key={m} type="button" onClick={() => onPrecio(p)} className={boton}>{pesos(p)}</button>; })}
    <form onSubmit={(e) => { e.preventDefault(); const v = Number(propio); if (v > 0) onPrecio(v); }} className="flex gap-2">
      <input value={propio} onChange={(e) => setPropio(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" aria-label="Otro precio" placeholder="Otro" maxLength={9} className={`w-24 rounded-lg border border-white/15 bg-white/[.04] px-3 text-base text-[#f6f3ec] focus:border-[#00f2ff] focus:outline-none ${grande ? "min-h-14" : ""}`} />
      <button className="mi-press min-h-11 rounded-lg border border-[#00f2ff]/60 px-4 font-semibold text-[#00f2ff]">Probar</button>
    </form>
  </div>;
}

export function Caja({ titulo, children, tono = "" }: { titulo: string; children: ReactNode; tono?: string }) {
  return <section className={`rounded-2xl border border-white/10 bg-white/[.025] p-4 sm:p-5 ${tono}`}><h3 className={`${display} text-xs font-bold uppercase tracking-[.2em] text-[#c4a882]`}>{titulo}</h3><div className="mt-3 text-sm leading-relaxed text-zinc-300">{children}</div></section>;
}

export const ESTILO = `
.sim-llega{transform-origin:0 100%;animation:sim-llega .32s cubic-bezier(.23,1,.32,1) both}
.sim-sube{animation:sim-sube .5s cubic-bezier(.16,1,.3,1) both}
.sim-globo{transform:translate(-50%,-100%);animation:sim-globo .28s cubic-bezier(.2,1.3,.4,1) both}
.sim-barra{transform-origin:left;animation:sim-barra .9s cubic-bezier(.16,1,.3,1) both}
.sim-marco{background:linear-gradient(110deg,#c4a882,#00f2ff,#c4a882);background-size:220% 100%;animation:sim-marco 7s linear infinite}
@keyframes sim-llega{from{opacity:0;transform:translateY(10px) scale(.96)}}
@keyframes sim-sube{from{opacity:0;transform:translateY(14px)}}
@keyframes sim-globo{from{opacity:0;transform:translate(-50%,-82%) scale(.9)}}
@keyframes sim-barra{from{transform:scaleX(0)}}
@keyframes sim-marco{to{background-position:220% 0}}
@media (prefers-reduced-motion:reduce){.sim-llega,.sim-sube,.sim-globo,.sim-barra,.sim-marco{animation:none}}
`;
