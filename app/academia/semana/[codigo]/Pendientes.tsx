"use client";

/** Los pendientes: lo que te pide la gente, con fecha. Se le puede preguntar, pedir más días, pasárselo a alguien del equipo o contestar. */
import { useState } from "react";
import type { Hace } from "@/lib/academia/bandeja";
import { diaDe } from "@/lib/academia/dias";
import type { Puesto } from "@/lib/academia/puestos";
import type { Accion, Vista } from "@/lib/academia/semana";
import Cara from "../../_ui/Cara";
import { Rotulo, tarjeta } from "../../_ui/Piezas";
import { opcion } from "./PiezasJuego";

type Hacer = (x: Accion) => Promise<boolean>;
type Uno = NonNullable<Vista["pendientes"]>[number];
const chica = "mi-press min-h-11 rounded-lg border-2 border-white/15 px-3 py-1.5 text-left text-sm font-bold text-zinc-200 transition-colors hover:border-[var(--club)]";
/** «hoy», «mañana» o «el jueves». Del viernes al lunes no es mañana. */
const cuando = (dia: number, hoy: number) => (dia <= hoy ? "hoy" : dia === hoy + 1 && hoy % 5 ? "mañana" : `el ${diaDe(dia).toLowerCase()}`);
/** Lo que trae esta persona y se vence hoy. */
export const venceHoy = (v: Vista) => (v.pendientes ?? []).filter((x) => !x.fin && !x.con && x.vence <= v.dia);

function Pendiente({ v, x, abierto, hacer }: { v: Vista; x: Uno; abierto: boolean; hacer: Hacer }) {
  // Con lo que había al abrir: si alguien te pasa otra cosa mientras lees, esta no se cierra.
  const [abre] = useState(abierto), [pasa, setPasa] = useState(false), hoy = x.vence <= v.dia, sigue = !x.fin && !x.con && !v.yo.listo, hay = v.equipo.filter((q) => q.apodo);
  const mueve = (hace: Hace, mas: { i?: number; a_quien?: Puesto } = {}) => hacer({ a: "asunto", id: x.id, hace, ...mas });
  return <li><details open={abre} className={`${tarjeta} ${hoy && !x.fin && !x.con ? "!border-2 !border-[#c4a882]/60" : ""}`}>
    <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden"><Cara de={x.de} color={v.club.color} />
      <span className="min-w-0 flex-1"><span className="block text-sm text-zinc-400">{x.de}</span><span className="block text-lg font-bold leading-snug">{x.asunto}</span>
        <span className={`block text-sm ${x.fin ? "text-[#00f2ff]" : hoy && !x.con ? "font-bold text-[#c4a882]" : "text-zinc-400"}`}>{x.fin ? (x.con ? `Lo resolvió ${x.con}` : "Resuelto") : `${x.con ? `Lo tiene ${x.con}. ` : ""}Vence ${cuando(x.vence, v.dia)}`}</span></span>
      <span aria-hidden="true" className="font-pixel text-2xl leading-none text-[var(--club)] transition-transform [[open]>summary>&]:rotate-45">+</span></summary>
    <div className="px-4 pb-4">
      {x.te && <p className="mb-2 text-sm text-zinc-400">Te lo pasó {x.te}.</p>}
      <p className="text-base leading-relaxed">{x.dice}</p>
      {x.ves && <p className="mt-3 border-l-4 border-[#c4a882] pl-3 text-base leading-snug text-zinc-200">{x.ves}</p>}
      {x.pregunta && <div className="mt-4 grid gap-2"><p className="ml-auto max-w-[85%] rounded-2xl rounded-br-none bg-white/15 px-4 py-2.5 text-base">{x.pregunta.dice}</p>
        {x.pregunta.contesta ? <p className="max-w-[85%] justify-self-start rounded-2xl rounded-bl-none border border-white/15 px-4 py-2.5 text-base font-bold">{x.pregunta.contesta}</p>
          : !x.fin && <p className={`text-sm ${hoy ? "text-[#c4a882]" : "text-zinc-400"}`}>Te contesta {cuando(v.dia + 1, v.dia)}.{hoy && " Pero esto vence hoy: pide más días."}</p>}</div>}
      {x.sabes && <div className="mt-4 rounded-xl border-l-4 border-[var(--club)] bg-white/[0.05] p-4"><p className="text-sm text-zinc-400">{!x.sabes.quien ? "Esto lo sabes tú" : x.sabes.quien === "El becario" ? "El becario averiguó esto" : `${x.sabes.quien} sabía esto`}</p><p className="mt-1 text-base font-bold leading-relaxed">{x.sabes.dice}</p><p className="mt-1 text-sm text-zinc-400">{x.sabes.quien ? x.sabes.de.replace(/^Tu(?= )/, "Su").replace(/ tu(?= )/g, " su") : x.sabes.de}</p></div>}
      {x.fin ? <p className="mi-entra mt-4 border-l-4 border-[#00f2ff] pl-4 text-lg font-bold leading-snug">{x.fin.texto && <span className="block text-sm font-normal text-zinc-400">{x.fin.texto}</span>}{x.fin.paso}</p>
      : x.con ? !v.yo.listo && <button type="button" onClick={() => mueve("tomar")} className={`${chica} mt-4`}>Pedírselo de vuelta a {x.con}</button>
      : sigue && <><div className="mt-4 grid gap-3">{x.opciones.map((o) => <button key={o.i} type="button" disabled={o.horas > v.yo.horas} onClick={() => mueve("resolver", { i: o.i })} className={`${opcion} !text-base`}>{o.texto}<span className="mt-1 block text-sm font-normal text-zinc-400">{o.horas === 1 ? "1 hora" : `${o.horas} horas`}</span></button>)}</div>
        {(x.puede.preguntar || x.puede.mas || x.puede.regresar || (x.puede.pasar && hay.length > 0)) && <p className="mt-4 text-sm text-zinc-400">O antes de contestar</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          {x.puede.preguntar && <button type="button" onClick={() => mueve("preguntar")} className={chica}>Preguntarle algo más</button>}
          {x.puede.mas && <button type="button" onClick={() => mueve("mas")} className={chica}>Pedirle más días</button>}
          {x.puede.regresar && x.te && <button type="button" onClick={() => mueve("regresar")} className={chica}>Regresárselo a {x.te}{x.sabes?.quien === "" ? " con lo que sé" : ""}</button>}
          {x.puede.pasar && hay.length > 0 && <button type="button" aria-expanded={pasa} onClick={() => setPasa(!pasa)} className={chica}>Pasárselo a alguien</button>}</div>
        {pasa && x.puede.pasar && <div className="mi-entra mt-3"><p className="text-sm text-zinc-400">¿Quién puede saber de esto?</p><div className="mt-2 grid grid-cols-2 gap-2">{hay.map((q) => <button key={q.puesto} type="button" onClick={() => mueve("pasar", { a_quien: q.puesto }).then((si) => { if (si) setPasa(false); })} className={`${opcion} flex items-center gap-2 !p-2 !text-sm`}><Cara jugador={q.apodo!} color={v.club.color} className="h-9 w-9" /><span className="min-w-0">{q.apodo}<span className="block text-xs font-normal leading-tight text-zinc-400">{q.cargo}</span></span></button>)}</div></div>}</>}
    </div></details></li>;
}

export default function Pendientes({ v, hacer }: { v: Vista; hacer: Hacer }) {
  const x = v.pendientes ?? []; if (!x.length) return null;
  return <section><Rotulo>Te lo pidieron</Rotulo>
    {v.dia <= 3 && <p className="mt-2 text-base leading-relaxed text-zinc-300">Cada cosa tiene su fecha. Casi nadie lo dice todo a la primera: pregunta, o búscalo con tu equipo.</p>}
    <ul className="mt-3 grid gap-3">{x.map((y) => <Pendiente key={y.id} v={v} x={y} abierto={x.length === 1} hacer={hacer} />)}</ul></section>;
}
/** En la noche: cómo acabó lo que se cerró hoy. */
export const Cerrados = ({ v }: { v: Vista }) => (v.pendientes ?? []).map((x) => x.fin && <section key={x.id} className="mt-5"><p className="text-sm text-zinc-400">{x.asunto}{x.fin.texto === null && <b className="text-[#c4a882]"> · Se pasó la fecha</b>}</p><p className="mt-1 text-lg font-bold leading-snug">{x.fin.paso.replace(/\.?$/, ".")}</p></section>);
