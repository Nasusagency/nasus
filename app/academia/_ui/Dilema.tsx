"use client";

import { useState, type ReactNode } from "react";
import type { Dilema as Datos } from "@/lib/academia/dilema";
import { display } from "./Piezas";

const Dicho = ({ de, children }: { de: string; children: ReactNode }) => <li className="border-l-4 border-[var(--r)] pl-4 text-base leading-snug"><span className="block text-sm text-[var(--s)]">{de}</span>{children}</li>;

/**
 * Una decisión de la semana. Quien la lee escoge primero y después ve qué votó esa persona, por qué y qué pasó; lo que escoge se queda en
 * su pantalla. `abierto`: quien guía la ve ya contestada. En papel sale completa.
 */
export default function Dilema({ d, apodo, voz, abierto = false }: { d: Datos; apodo: string; voz: "tu" | "su"; abierto?: boolean }) {
  const [mio, setMio] = useState<number | null>(null), su = voz === "su", visto = abierto || mio !== null, luego = visto ? "" : "hidden print:block";
  const marcas = (i: number) => [
    mio === i && (su ? "Tú" : "Hoy"),
    d.primero === d.final ? d.final === i && (su ? apodo : "Tu voto") : [d.primero === i && (su ? `${apodo}, al principio` : "Tu primer voto"), d.final === i && (su ? `${apodo}, al final` : "Tu último voto")],
    d.firmo === i && "Lo que se firmó",
  ].flat().filter((x) => typeof x === "string");
  return <article className="break-inside-avoid rounded-2xl border border-[var(--r)] p-5 sm:p-7 print:p-3">
    <p className="text-sm text-[var(--s)]">{d.dia}</p><h3 className={`${display} mt-1 text-balance text-2xl font-bold leading-tight print:text-lg`}>{d.asunto}</h3>
    <p className="mt-3 text-lg leading-relaxed print:text-base print:leading-snug">{d.cuerpo}</p>
    {(d.suya || d.mesa.length > 0) && <ul className="mt-5 grid gap-3 print:mt-3 print:gap-2">{d.suya && <Dicho de={su ? `Solo ${apodo} lo sabía` : "Solo tú lo sabías"}>«{d.suya}»</Dicho>}{d.mesa.map((x) => <Dicho key={x} de="Alguien más lo contó">«{x}»</Dicho>)}</ul>}
    <fieldset className="mt-6 print:mt-3"><legend className="text-lg font-bold print:hidden">{visto ? "Qué se decidió" : su ? "¿Tú qué harías?" : "¿Hoy qué harías?"}</legend>
      <div className="mt-3 grid gap-3 print:gap-1.5">{d.opciones.map((t, i) => <button key={t} type="button" aria-pressed={mio === i} disabled={mio !== null} onClick={() => setMio(i)} className={`mi-press rounded-xl border-2 px-4 py-3 text-left text-base font-bold leading-snug transition-colors print:border print:py-1.5 ${mio === i ? "border-[#00f2ff]" : visto && d.final === i ? "border-[var(--m)]" : "border-[var(--r)] enabled:hover:border-[var(--s)]"}`}>
        {t}<span className={luego}>{marcas(i).length > 0 && <span className="mt-2 flex flex-wrap gap-2 text-sm font-normal text-[var(--s)]">{marcas(i).map((m) => <span key={m} className="rounded-md border border-[var(--r)] px-2 py-0.5 text-[var(--t)]">{m}</span>)}</span>}</span></button>)}</div></fieldset>
    <div aria-live="polite" className={luego}>
      <ul className="mt-5 grid gap-3 print:mt-3 print:gap-2">
        {d.pesaba && <Dicho de={su ? `Por qué lo votó ${apodo}` : "Por qué lo votaste"}>{d.pesaba}</Dicho>}
        <Dicho de="Qué pasó">{d.firmo === null && "Se acabó el día y nadie firmó. "}{d.paso}</Dicho>
        {d.diario && <Dicho de="En el periódico, días después"><b>{d.diario.titular}</b><span className="mt-1 block">{d.diario.nota}</span></Dicho>}</ul>
      <h4 className="mt-6 text-lg font-bold print:mt-3 print:text-base">{su ? "Para platicarlo" : "Para pensarlo"}</h4>
      <ul className="mt-2 grid gap-2 text-base leading-relaxed">{[...(mio === null ? [] : [mio === d.final ? d.igual : d.otra]), ...d.preguntas].map((x) => <li key={x} className="border-l-4 border-[var(--m)] pl-4">{x}</li>)}</ul></div>
  </article>;
}
