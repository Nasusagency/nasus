"use client";

import { display } from "@/app/academia/_ui/Piezas";
import { dice, LARGO } from "@/lib/criterio/comun";
import { Area, Encabezado, lista, Sigue, Texto, useBorrador } from "../_ui/Piezas";
import type { Paso } from "./Decide";

/** Qué escogió cada quien y qué le pesó. Las razones no salen: se cuentan hablando. */
export function Eligieron({ de, faltaron, yo }: { de: readonly { id: string; nombre: string; quienes: readonly { id: string; nombre: string; pesa: readonly string[] }[] }[]; faltaron?: readonly string[]; yo?: string }) {
  return <ul className="mt-5 grid gap-4">{de.map((o) => <li key={o.id} className={`border-l-4 pl-4 ${o.quienes.length ? "border-[#00f2ff]" : "border-white/15 text-zinc-500"}`}><p className="text-lg font-bold leading-snug">{o.nombre}</p>{o.quienes.length ? <ul className="mt-1 grid gap-0.5">{o.quienes.map((q) => <li key={q.id} className="text-base leading-snug text-zinc-300"><b className="text-[#f6f3ec]">{q.id === yo ? "Tú" : q.nombre}</b>. Pesó más: {lista(q.pesa.map((x) => x[0].toLowerCase() + x.slice(1)))}.</li>)}</ul> : <p className="text-base">Nadie</p>}</li>)}{faltaron && faltaron.length > 0 && <li className="text-base text-zinc-400">{lista(faltaron)} no {faltaron.length > 1 ? "alcanzaron" : "alcanzó"} a decidir.</li>}</ul>;
}

export function Debate({ v, mandar, guarda, volver }: Paso) {
  const d = v.debate!, [x, pon, limpia] = useBorrador(guarda, { de: v.mio.oyo?.de ?? "", que: v.mio.oyo?.que ?? "" }), otros = v.gente.filter((g) => g.id !== v.yo.id), h3 = `${display} text-2xl font-bold leading-tight sm:text-3xl`;
  return <><Encabezado titulo="Ahora se decide hablando"><p>Deja el aparato en la mesa. Nadie ha leído tus razones: cuéntalas tú.</p></Encabezado>
    <section className="mt-10 rounded-2xl border-2 border-[#00f2ff] p-5 sm:p-7"><h2 className={h3}>{d.explicas ? `Te toca con ${lista(d.con)}` : "Te toca con quien modera"}</h2>
      <ol className="mt-4 grid max-w-2xl list-decimal gap-3 pl-6 text-lg leading-relaxed marker:font-bold marker:text-[#00f2ff]">{d.explicas
        ? d.explicas.opcion ? <><li>Explícale a {d.explicas.nombre} por qué crees que escogió «{d.explicas.opcion}».</li><li>Sigue hasta que te diga: «sí, eso es».</li><li>{d.con.length > 1 ? "Después le toca a quien sigue, hasta que los tres hayan explicado a alguien." : `Cambien: ahora ${d.explicas.nombre} explica lo tuyo.`}</li></> : <><li>{d.explicas.nombre} no alcanzó a decidir. Cuéntale qué escogiste y qué se pierde.</li><li>Pregúntale qué haría y qué le falta saber.</li></>
        : <><li>Di por qué alguien con buenas razones escogería lo contrario que tú.</li><li>Quien modera te va a contestar. Escucha completo antes de responder.</li></>}</ol></section>
    {d.defiende && <p className="mt-8 max-w-2xl border-l-4 border-[#c4a882] pl-4 text-lg leading-relaxed">{d.defiende.yo ? <><b>Todos escogieron lo mismo.</b> Te toca defender «{d.defiende.opcion}», aunque no sea lo tuyo. Búscale su mejor razón.</> : <><b>Todos escogieron lo mismo.</b> A {d.defiende.nombre} le toca defender «{d.defiende.opcion}».</>}</p>}
    {d.solo.length > 0 && <section className="mt-12"><h2 className={h3}>Esto solo lo sabes tú</h2><p className="mt-1 text-base text-zinc-400">Nadie más lo preguntó. Si no lo cuentas, el grupo no se entera.</p><ul className="mt-4 grid gap-4">{d.solo.map((l) => <li key={l.id} className="border-l-4 border-[#c4a882] pl-4 text-lg leading-relaxed"><span className="block text-base text-zinc-400"><b className="text-[#f6f3ec]">{l.a}</b>. {l.pregunta}</span>«{l.contesta}»</li>)}</ul></section>}
    <section className="mt-12"><h2 className={h3}>Qué escogió cada quien</h2><Eligieron de={d.eligieron} faltaron={d.faltaron} yo={v.yo.id} /></section>
    <section className="mt-12 border-t border-white/10 pt-10"><h2 className={h3}>Cuando terminen de hablar</h2>
      <fieldset className="mt-5"><legend className="text-xl font-bold leading-snug">¿Quién dijo lo mejor, entre quienes no piensan como tú?</legend><div className="mt-3 flex flex-wrap gap-2">{[...otros, { id: "modera", nombre: "Quien modera" }].map((g) => <button key={g.id} type="button" aria-pressed={x.de === g.id} onClick={() => pon({ de: g.id })} className={`mi-press min-h-11 rounded-xl border-2 px-4 py-2 text-base ${x.de === g.id ? "border-[#00f2ff] bg-[#00f2ff]/10" : "border-white/15 hover:border-white/40"}`}>{g.nombre}</button>)}</div></fieldset>
      <Area pregunta="¿Qué dijo?" valor={x.que} poner={(que) => pon({ que })} max={LARGO.oyo} filas={3} /></section>
    <Sigue falta={!x.de ? "Escoge quién lo dijo." : !dice(x.que) ? "Escribe qué dijo." : ""} hacer={async () => { if (await mandar({ a: "oyo", ...x })) { limpia(); volver?.(); } }} otro={volver && <Texto onClick={() => { limpia(); volver(); }}>Dejarlo como estaba</Texto>}>Guardar</Sigue></>;
}
