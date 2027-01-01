"use client";

import type { ReactNode } from "react";
import { CLIMAS, FAMILIAS, GIROS, LUGARES, PROBLEMAS, deQueEs, leerEmpresa, mundoDe, nombreSugerido, type Clima, type Empresa, type Familia, type ProblemaId } from "@/lib/academia/empresa-mundo";
import Dibujo from "../_ui/Dibujo";
import Lugar from "../_ui/Lugar";
import { Tecla, campo, display } from "../_ui/Piezas";

/** Lo que va escogiendo quien guía. Se manda tal cual; el servidor lo vuelve a revisar. */
export type Borrador = { giro: string; cosas: string; art: "los" | "las"; familia: Familia; lugar: string; donde: string; clima: Clima; problema: ProblemaId };
export const EMPIEZA_CON: Borrador = { giro: "globos", cosas: "", art: "los", familia: "usa", lugar: "oslo", donde: "", clima: "normal", problema: "deuda" };
export const empresaDe = (b: Borrador): Empresa | null => leerEmpresa(b);

export const al = <T,>(x: readonly T[]) => x[Math.floor(Math.random() * x.length)];
export const boton = (si: boolean) => `mi-press min-h-11 rounded-xl border-2 text-left text-sm font-bold leading-tight ${si ? "border-[#00f2ff] bg-[#00f2ff]/10" : "border-white/12 text-zinc-300"}`;
export const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => <fieldset className="min-w-0"><legend className={`${display} text-xl font-bold`}>{titulo}</legend><div className="mt-3">{children}</div></fieldset>;
export const chico = "text-sm text-zinc-400";

/** Qué vende, dónde está y en qué lío anda. Arriba se ve cómo va quedando. */
export function ArmaEmpresa({ b, pon, color, nombre }: { b: Borrador; pon: (x: Borrador) => void; color: string; nombre: string }) {
  const e = empresaDe(b), x = mundoDe({ giro: b.giro, cosas: b.cosas, art: b.art, familia: b.familia, lugar: b.lugar, donde: b.donde, clima: b.clima, problema: b.problema }, ""), va = (y: Partial<Borrador>) => pon({ ...b, ...y });
  const debe = PROBLEMAS.find((p) => p.id === b.problema)!;
  return <div className="grid gap-7" style={{ "--club": color } as React.CSSProperties}>
    <div className="grid items-center overflow-hidden rounded-2xl border border-white/10 sm:grid-cols-2"><Lugar c={{ lugar: b.lugar, clima: x.clima, dibujo: x.dibujo, cosas: x.cosas }} color={color} nombre={nombre || (e ? nombreSugerido(e) : "Tu empresa")} aficion={b.problema === "desconocida" ? 12 : 45} animo={b.problema === "equipo" ? 18 : 50} />
      <div className="flex flex-wrap items-center justify-between gap-4 p-4"><div className="min-w-0"><p className={`${display} text-2xl font-bold leading-tight`}>{nombre.trim() || (e ? nombreSugerido(e) : "Falta algo")}</p><p className="text-base text-zinc-300">{e ? deQueEs(e) : "Di qué vende y en dónde."}</p><p className={chico}>{debe.cuenta}</p></div>
        <Tecla tono="noche" onClick={() => va({ giro: al(GIROS).id, lugar: al(LUGARES).id, problema: al(PROBLEMAS).id })}>Sorpréndeme</Tecla></div></div>
    <Parte titulo="¿Qué venden?"><div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-8">{[...GIROS.map((g) => [g.id, g.cosas, g.dibujo] as const), ["otro", "otra cosa", "caja"] as const].map(([id, n, d]) => <button key={id} type="button" aria-pressed={b.giro === id} onClick={() => va({ giro: id })} className={`${boton(b.giro === id)} flex flex-col items-center gap-1.5 !p-2 !text-xs sm:!text-sm`}><Dibujo id={d} className="h-10 w-10" /><span className="text-center first-letter:uppercase">{n}</span></button>)}</div>
      {b.giro === "otro" && <div className="mi-entra mt-4 grid gap-4 sm:grid-cols-[1fr_auto_1fr]"><label className={chico}>Qué, en plural<input value={b.cosas} maxLength={24} onChange={(y) => va({ cosas: y.target.value })} placeholder="lámparas de papel" className={`${campo} mt-1`} /></label>
        <label className={chico}>Se dice<select value={b.art} onChange={(y) => va({ art: y.target.value as "los" | "las" })} className={`${campo} mt-1`}><option value="los">los</option><option value="las">las</option></select></label>
        <label className={chico}>Qué clase de cosa<select value={b.familia} onChange={(y) => va({ familia: y.target.value as Familia })} className={`${campo} mt-1`}>{FAMILIAS.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}</select></label>
        <p className={`${chico} sm:col-span-3`}>Algo que se fabrique y quepa en cajas. Sin marcas ni nombres de personas.</p></div>}</Parte>
    <Parte titulo="¿Dónde?"><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[...LUGARES.map((l) => [l.id, l.ciudad, l.pais] as const), ["otro", "Otro lugar", "Tú lo escribes"] as const].map(([id, n, p]) => <button key={id} type="button" aria-pressed={b.lugar === id} onClick={() => va({ lugar: id })} className={`${boton(b.lugar === id)} p-3`}>{n}<span className="block text-xs font-normal text-zinc-400">{p}</span></button>)}</div>
      {b.lugar === "otro" && <div className="mi-entra mt-4 grid gap-4 sm:grid-cols-2"><label className={chico}>Una ciudad, un pueblo o un lugar inventado<input value={b.donde} maxLength={24} onChange={(y) => va({ donde: y.target.value })} placeholder="Monterrey" className={`${campo} mt-1`} /></label><label className={chico}>Qué clima hace<select value={b.clima} onChange={(y) => va({ clima: y.target.value as Clima })} className={`${campo} mt-1`}>{CLIMAS.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label></div>}</Parte>
    <Parte titulo="¿En qué lío anda?"><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{PROBLEMAS.map((p) => <button key={p.id} type="button" aria-pressed={b.problema === p.id} onClick={() => va({ problema: p.id })} className={`${boton(b.problema === p.id)} p-3 !text-base`}>{p.nombre}<span className="mt-1 block text-sm font-normal text-zinc-400">{p.cuenta}</span></button>)}</div></Parte>
  </div>;
}
