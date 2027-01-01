"use client";

import { useState } from "react";
import { oficios, paraCasa, type Base, type Correo } from "@/lib/academia/mesa";
import { LISTA_PUESTOS } from "@/lib/academia/puestos";
import { Rotulo, Tecla, display, tarjeta } from "../_ui/Piezas";
import type { Libreto } from "./libreto";

const h2 = `${display} mt-12 text-2xl font-bold sm:text-3xl`;

/** Una decisión de las que tomaron, para platicarla con alguien de su casa. Viaja la pregunta; nunca quién jugó ni qué escogieron. */
function ParaCasa({ dilemas }: { dilemas: Correo[] }) {
  const [cual, setCual] = useState(0), [copiado, setCopiado] = useState(false), c = dilemas[cual], texto = paraCasa(c);
  const copiar = async () => { try { await navigator.clipboard.writeText(texto); setCopiado(true); } catch { /* sin permiso para copiar queda la foto */ } };
  return <section>
    <h2 className={h2}>Para platicarlo en casa</h2>
    <p className="mt-2 max-w-3xl text-base leading-relaxed text-zinc-400 sm:text-lg">Escojan una y pregúntensela a alguien de su casa. No le digan qué hicieron ustedes hasta que conteste.</p>
    {dilemas.length > 1 && <div role="group" aria-label="Cuál se llevan" className="mt-5 flex flex-wrap gap-2">{dilemas.map((x, i) => <button key={x.id} type="button" aria-pressed={i === cual} onClick={() => { setCual(i); setCopiado(false); }} className={`mi-press min-h-11 rounded-xl border-2 px-4 py-2 text-left text-base leading-snug ${i === cual ? "border-[var(--club)] bg-white/[0.06]" : "border-white/15 hover:border-white/40"}`}>{x.asunto}</button>)}</div>}
    <div key={c.id} className="mi-entra mt-4 rounded-2xl bg-[#f6f3ec] p-5 text-[#0d0d14] sm:p-7">
      <p className="text-sm text-[#5b5b66]">De: {c.de}</p>
      <p className={`${display} mt-1 text-xl font-bold sm:text-2xl`}>{c.asunto}</p>
      <p className="mt-3 whitespace-pre-line text-base leading-relaxed sm:text-lg">{c.cuerpo}</p>
      <ol className="mt-4 grid gap-2">{c.opciones!.map((o, i) => <li key={o.texto} className="flex gap-3 text-base font-bold sm:text-lg"><span className="font-pixel text-[#94702f]">{"ABC"[i]}</span>{o.texto}</li>)}</ol>
      <p className="mt-5 border-t-2 border-dashed border-[#0d0d14]/30 pt-4 text-base sm:text-lg"><b>¿Tú qué harías?</b> ¿Te ha tocado algo así en tu trabajo?</p>
    </div>
    <div className="mt-6 flex flex-wrap items-center gap-4">
      <a href={`https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer" className="mi-tecla inline-flex min-h-13 items-center rounded-xl px-6 py-3 text-base font-bold sm:text-lg">Mandarla por WhatsApp</a>
      <Tecla tono="noche" onClick={copiar}>{copiado ? "Copiada" : "Copiarla"}</Tecla>
      <p className="text-sm text-zinc-500">O tómenle foto. Solo va la pregunta.</p>
    </div>
  </section>;
}

export default function Final<E extends Base>({ l, e, otra }: { l: Libreto<E>; e: E; otra: () => void }) {
  const b = l.balance(e), luego = l.despues?.(e) ?? [];
  const dilemas = l.casa.filter((id) => e.bitacora.some((x) => x.id === id)).map((id) => l.motor.correo(id)).filter((c) => !!c?.opciones).slice(0, 3) as unknown as Correo[];
  return <section className="mi-entra">
    <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]"><l.Insignia {...e.club} className="h-32 sm:h-44" /><div><Rotulo>{e.club.nombre} · fin de temporada</Rotulo><h1 className={`${display} mt-2 text-balance text-4xl font-bold leading-tight sm:text-6xl`}>{b.titulo}</h1></div></div>
    <dl className="mt-8 grid gap-4 sm:grid-cols-2">{b.lecturas.map(([t, d, ok]) => <div key={t} className={`${tarjeta} border-l-4 p-5`} style={{ borderLeftColor: ok ? "var(--club)" : "#3f3f4d" }}><dt className="text-sm text-zinc-400">{t}</dt><dd className="mt-1 text-lg font-bold leading-snug sm:text-xl">{d}</dd></div>)}</dl>
    {luego.length > 0 && <><h2 className={h2}>Qué fue de cada quien</h2><ul className="mt-4 grid gap-3">{luego.map((t) => <li key={t} className="border-l-2 border-[#c4a882] pl-4 text-base leading-relaxed sm:text-xl">{t}</li>)}</ul></>}
    <h2 className={h2}>Ahora cuéntenlo ustedes</h2>
    <p className="mt-2 text-base text-zinc-400 sm:text-lg">De pie, un minuto cada quien, frente a toda la mesa.</p>
    <ul className="mt-5 grid gap-3">{LISTA_PUESTOS.map((k) => <li key={k} className={`${tarjeta} grid gap-1 p-4 sm:grid-cols-[14rem_1fr] sm:items-center sm:gap-6 sm:p-5`}><span className="font-bold" style={{ color: "var(--club)" }}>{e.gente[k] || l.puestos[k].nombre}</span><span className="text-base sm:text-xl">{l.preguntas[k]}</span></li>)}</ul>
    {dilemas.length > 0 && <ParaCasa dilemas={dilemas} />}
    <h2 className={h2}>Lo que hicieron hoy, en un trabajo se llama</h2>
    <ul className="mt-5 flex flex-wrap gap-2">{oficios(e).map((o) => <li key={o} className="rounded-lg border border-[#00f2ff]/40 px-3 py-2 text-sm font-bold text-[#00f2ff] sm:text-base">{o}</li>)}</ul>
    <details className={`${tarjeta} mt-10 p-5`}><summary className="cursor-pointer text-lg font-bold">Todas sus decisiones</summary>
      <ol className="mt-4 grid gap-4">{e.bitacora.map((x, i) => <li key={i} className="border-l-2 border-white/15 pl-4 text-sm sm:text-base"><p className="text-zinc-500">{l.tanda} {x.jornada} · {x.asunto}</p><p className="font-bold">{x.eligio}</p><p className="text-zinc-400">{x.paso}</p></li>)}</ol></details>
    <Tecla tono="papel" className="mt-10" onClick={otra}>Jugar otra vez</Tecla>
  </section>;
}
