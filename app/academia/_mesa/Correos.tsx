"use client";

import { useEffect, useRef, useState } from "react";
import Escena from "@/app/_ui/Escena";
import type { Lectura } from "@/lib/academia/correo-ia";
import { nivelDe, type Anotacion, type Base, type Medidas, type Nivel, type Secreto } from "@/lib/academia/mesa";
import { pesos } from "@/lib/academia/puestos";
import { Rotulo, Tecla, Titulo, campo, display, tarjeta } from "../_ui/Piezas";
import type { Libreto, Paso } from "./libreto";

const MIN = 25, MAX = 900;
const alInicio = (t: string) => t[0].toUpperCase() + t.slice(1);

function Cambios({ d, aficion }: { d: Medidas; aficion: string }) {
  const hay = ([["caja", "Caja"], ["aficion", aficion], ["animo", "Ánimo"], ["confianza", "Confianza"]] as [keyof Medidas, string][]).filter(([k]) => d[k]);
  return <ul className="flex flex-wrap gap-2">{hay.map(([k, n]) => <li key={k} className={`rounded-lg border px-3 py-1.5 text-sm font-bold tabular-nums sm:text-base ${d[k] > 0 ? "border-[#00f2ff]/50 text-[#00f2ff]" : "border-[#c4a882]/50 text-[#c4a882]"}`}>{n} {d[k] > 0 ? "+" : "−"}{k === "caja" ? pesos(Math.abs(d[k])) : Math.abs(d[k])}</li>)}
    {!hay.length && <li className="text-sm text-zinc-400">Por ahora nada cambia en los números.</li>}</ul>;
}

/** Ocupa toda la pantalla para que nadie más la alcance a leer de reojo. */
function Lectura1({ s, quien, tapar }: { s: Secreto; quien: string; tapar: () => void }) {
  const caja = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = caja.current; d?.showModal(); return () => d?.close(); }, []);
  return <dialog ref={caja} onCancel={(v) => { v.preventDefault(); tapar(); }} aria-label={`Solo para ${quien}`} className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-[#050508] p-5 text-[#f6f3ec] sm:p-10">
    <div className="mx-auto grid min-h-full max-w-3xl content-center gap-6">
      <Rotulo>Solo para {quien}</Rotulo>
      <p className={`${display} text-pretty text-2xl font-bold leading-snug sm:text-4xl sm:leading-snug`}>{s.dice}</p>
      <p className="text-base text-zinc-400 sm:text-lg">Puedes contarlo, contar una parte o callártelo.</p>
      <div><Tecla onClick={tapar}>Ya lo leí, taparlo</Tecla></div>
    </div>
  </dialog>;
}
/** La tarjeta de una sola persona: se lee antes de decidir, con los ojos de los demás cerrados. */
function Carta({ s, quien, leida, leer }: { s: Secreto; quien: string; leida: boolean; leer: (v: boolean) => void }) {
  const [abierta, setAbierta] = useState(false);
  if (leida) return <p className="mt-4 flex flex-wrap items-center justify-between gap-x-4 rounded-xl border border-dashed border-[#c4a882]/50 px-4 py-2 text-sm text-zinc-300 sm:text-base"><span><b className="text-[#c4a882]">{alInicio(quien)}</b> ya sabe algo más de esto.</span><button type="button" onClick={() => leer(false)} className="min-h-11 text-sm text-zinc-400 underline underline-offset-4 hover:text-[#f6f3ec]">Leerlo otra vez</button></p>;
  return <div className="mi-entra mt-4 rounded-2xl border-2 border-dashed border-[#c4a882] p-5 sm:p-6">
    <p className={`${display} text-2xl font-bold leading-tight sm:text-3xl`}>Hay una tarjeta solo para {quien}</p>
    <p className="mt-2 text-base leading-relaxed text-zinc-300 sm:text-lg">Los demás cierran los ojos, de verdad, hasta que la lea en silencio y la tape.</p>
    <Tecla tono="papel" className="mt-5" onClick={() => setAbierta(true)}>Ya cerraron los ojos</Tecla>
    {abierta && <Lectura1 s={s} quien={quien} tapar={() => { setAbierta(false); leer(true); }} />}
  </div>;
}
/** Al terminar se destapa. Primero se adivina: es la parte que hace platicar. */
function Destape({ s, quien }: { s: Secreto; quien: string }) {
  const [abierta, setAbierta] = useState(false);
  if (s.calla) return <p className="mt-6 rounded-xl border border-dashed border-[#c4a882]/50 px-4 py-3 text-base text-zinc-300 sm:text-lg"><b className="text-[#c4a882]">{alInicio(quien)}</b> sabe algo que todavía no toca destapar. Va a regresar.</p>;
  return <div className="mt-6 rounded-2xl border-2 border-dashed border-[#c4a882] p-5">
    <p className="text-sm text-zinc-400 sm:text-base">Lo que solo sabía <b className="text-[#c4a882]">{quien}</b></p>
    {abierta ? <div className="mi-entra"><p className="mt-2 text-lg leading-relaxed sm:text-xl">{s.dice}</p><p className={`${display} mt-3 text-xl font-bold leading-snug sm:text-2xl`}>{s.luego}</p></div>
      : <><p className={`${display} mt-1 text-xl font-bold leading-snug sm:text-2xl`}>¿Qué creen que era? Díganlo antes de destaparla.</p><Tecla tono="noche" className="mt-4" onClick={() => setAbierta(true)}>Destaparla</Tecla></>}
  </div>;
}

/** Correo que se contesta escribiendo. La IA responde como el personaje; sin ella, la propia mesa revisa su correo. */
function Escribir<E extends Base>({ l, e, id, enviar }: { l: Libreto<E>; e: E; id: string; enviar: (n: Nivel) => void }) {
  const c = l.motor.correo(id)!, w = c.escribe!;
  const [texto, setTexto] = useState(""), [estado, setEstado] = useState<"" | "enviando" | "mesa" | "pausa" | "corto">(""), [lectura, setLectura] = useState<Lectura | null>(null), [marca, setMarca] = useState([false, false, false]);
  const mandar = async () => {
    if (texto.trim().length < MIN) return setEstado("corto");
    setEstado("enviando");
    try {
      const r = await fetch("/api/academia/correo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ juego: l.id, id, texto, club: e.club.nombre }), signal: AbortSignal.timeout(28_000) });
      if (!r.ok) throw new Error();
      const x = await r.json() as Lectura;
      if (x.pausa) return setEstado("pausa");
      setLectura(x); setEstado("");
    } catch { setEstado("mesa"); }
  };
  if (lectura || estado === "mesa") {
    const cumple = lectura?.cumple ?? marca;
    return <div className="mi-entra mt-6">
      {lectura ? <><Rotulo>{c.de} contestó</Rotulo><p className="mt-2 rounded-2xl rounded-tl-none border border-[#00f2ff]/40 bg-[#00f2ff]/5 p-4 text-base leading-relaxed sm:p-5 sm:text-xl">{lectura.respuesta}</p></>
        : <><Rotulo>Revísenlo ustedes</Rotulo><p className="mt-2 text-base text-zinc-300 sm:text-lg">Que alguien lo lea en voz alta. ¿Su correo trae esto? Marquen con honestidad.</p></>}
      <ul className="mt-4 grid gap-2">{w.trae.map((t, i) => <li key={t}>{lectura
        ? <p className="flex gap-3 text-sm sm:text-base"><span aria-hidden="true" className={`font-pixel ${cumple[i] ? "text-[#00f2ff]" : "text-zinc-600"}`}>{cumple[i] ? "SÍ" : "NO"}</span><span className={cumple[i] ? "" : "text-zinc-400"}><span className="sr-only">{cumple[i] ? "Sí: " : "No: "}</span>{t}</span></p>
        : <label className="flex cursor-pointer gap-3 rounded-xl border border-white/10 p-3 text-base"><input type="checkbox" checked={marca[i]} onChange={() => setMarca(marca.map((m, k) => k === i ? !m : m))} className="mt-1 h-5 w-5 shrink-0 accent-[#00f2ff]" />{t}</label>}</li>)}</ul>
      {lectura?.consejo && <p className="mt-4 border-l-4 border-[#c4a882] pl-4 text-sm text-zinc-300 sm:text-base">{lectura.consejo}</p>}
      <Tecla className="mt-6" onClick={() => enviar(nivelDe(cumple))}>Ver qué pasó</Tecla>
    </div>;
  }
  return <div className="mt-6">
    <label className="block"><span className="text-base font-bold sm:text-lg">{w.pide}</span>
      <textarea value={texto} maxLength={MAX} rows={6} disabled={estado === "enviando"} onChange={(x) => { setTexto(x.target.value); if (estado !== "enviando") setEstado(""); }} placeholder="Hola…" className={`${campo} mt-3 leading-relaxed sm:text-lg`} /></label>
    <p role="status" className="mt-2 min-h-6 text-sm text-[#c4a882]">{estado === "corto" ? "Está muy corto: cuéntenle un poco más." : estado === "pausa" ? "Antes de mandarlo, platíquenlo con quien guía la mesa y escríbanlo de otra forma." : ""}</p>
    <Tecla className="mt-2" disabled={estado === "enviando"} onClick={mandar}>{estado === "enviando" ? <><span className="mi-anillo mr-2" />Lo está leyendo…</> : "Enviar correo"}</Tecla>
  </div>;
}

export default function Correos<E extends Base>({ l, e, poner }: { l: Libreto<E> } & Paso<E>) {
  const { correo, elegir, contestar, cerrarExtra, aPrevia } = l.motor;
  const [abierto, setAbierto] = useState<string | null>(null), [resultado, setResultado] = useState<Anotacion | null>(null), [leidas, setLeidas] = useState<string[]>([]);
  const lista = [...e.pendientes.map((id) => correo(id)!), ...e.extras], quien = (k: Secreto["para"]) => e.gente[k] || `quien lleva ${l.puestos[k].nombre}`;
  const hacer = (x: E) => { if (x === e) return; setResultado(x.bitacora.at(-1)!); setAbierto(null); poner(x); scrollTo({ top: 0 }); };
  if (resultado) {
    const s = correo(resultado.id)?.secreto;
    return <section className="mi-entra mx-auto max-w-3xl">
      <Rotulo>Lo que pasó</Rotulo>
      <p className={`${display} mt-3 text-balance text-2xl font-bold leading-snug sm:text-4xl`}>{resultado.paso}</p>
      <div className="mt-6"><Cambios d={resultado.delta} aficion={l.aficion} /></div>
      {s && <Destape s={s} quien={quien(s.para)} />}
      <div className={`${tarjeta} mt-6 p-4 sm:p-5`}><p className="text-sm text-zinc-400">Lo que acaban de hacer, en un trabajo se llama</p><p className="mt-1 text-lg font-bold text-[#00f2ff] sm:text-xl">{resultado.oficio}</p></div>
      <Tecla className="mt-8" onClick={() => { setResultado(null); scrollTo({ top: 0 }); if (!lista.length) poner(aPrevia(e)); }}>{lista.length ? "Siguiente correo" : l.sigue}</Tecla>
    </section>;
  }
  const c = lista.find((x) => x.id === abierto);
  if (c) {
    const fijo = correo(c.id), dirige = e.gente[c.para], s = fijo?.secreto, leida = leidas.includes(c.id);
    return <article className="mi-entra">
      <button type="button" onClick={() => setAbierto(null)} className="min-h-11 text-sm text-zinc-400 hover:text-[#f6f3ec]">← Correos</button>
      <div className="mt-2 grid items-start gap-5 lg:grid-cols-[1.1fr_1fr] lg:gap-8">
      <div className={`${tarjeta} overflow-hidden`}>
        <div className="grid sm:grid-cols-[1fr_12rem]">
          <div className="p-5 sm:p-7"><p className="text-sm text-zinc-400 sm:text-base">De: <span className="text-[#f6f3ec]">{c.de}</span></p><h1 className={`${display} mt-2 text-balance text-2xl font-bold leading-tight sm:text-3xl`}>{c.asunto}</h1></div>
          <Escena dibujo={l.dibujos[c.id] ?? "sobre"} clave={c.id} className="hidden sm:block" />
        </div>
        <p className="whitespace-pre-line border-t border-white/10 p-5 text-base leading-relaxed text-zinc-200 sm:p-7 sm:text-xl sm:leading-relaxed">{c.cuerpo}</p>
      </div>
      <div>
      <div className="rounded-2xl border-l-4 bg-white/[0.04] p-4 sm:p-5" style={{ borderColor: "var(--club)" }}>
        <p className="text-sm text-zinc-400">Dirige {dirige ? <><b className="text-[#f6f3ec]">{dirige}</b> · </> : ""}{l.puestos[c.para].nombre}</p>
        <p className="mt-1 text-base font-bold sm:text-xl">{fijo?.pregunta ?? "Contéstenle en voz alta, todos juntos. La persona invitada decide si la convencieron."}</p>
      </div>
      {s && <Carta key={c.id} s={s} quien={quien(s.para)} leida={leida} leer={(v) => setLeidas(v ? [...leidas, c.id] : leidas.filter((x) => x !== c.id))} />}
      {(!s || leida) && <>
        {fijo?.opciones && <div className="mt-6 grid gap-4">{fijo.opciones.map((o, i) => <button key={o.texto} type="button" onClick={() => hacer(elegir(e, c.id, i))} className="mi-tecla mi-tecla--noche flex min-h-16 items-center gap-4 rounded-xl px-5 py-4 text-left text-base font-bold sm:text-xl"><span aria-hidden="true" className="font-pixel text-[var(--club)]">{"ABC"[i]}</span>{o.texto}</button>)}</div>}
        {fijo?.escribe && <Escribir key={c.id} l={l} e={e} id={c.id} enviar={(n) => hacer(contestar(e, c.id, n))} />}
        {!fijo && <div className="mt-6 flex flex-wrap gap-4">{([["bien", "Sí, me convencieron"], ["regular", "Más o menos"], ["mal", "No"]] as const).map(([n, t]) => <Tecla key={n} tono="noche" onClick={() => hacer(cerrarExtra(e, c.id, n))}>{t}</Tecla>)}</div>}
      </>}
      </div></div>
    </article>;
  }
  return <section className="mi-entra">
    <Rotulo>{l.tanda} {e.jornada} de 6</Rotulo>
    <Titulo>{lista.length === 0 ? "Bandeja vacía" : lista.length === 1 ? "Queda un correo" : `Hay ${lista.length} correos`} {l.antes(e)}</Titulo>
    <ul className="mt-6 grid gap-4 lg:grid-cols-3">{lista.map((x) => <li key={x.id}><button type="button" onClick={() => { setAbierto(x.id); scrollTo({ top: 0 }); }} className={`group ${tarjeta} mi-press flex h-full w-full items-stretch overflow-hidden text-left transition-colors hover:border-[var(--club)] lg:flex-col`}>
      <Escena dibujo={l.dibujos[x.id] ?? "sobre"} clave={x.id} className="w-28 shrink-0 lg:aspect-video lg:w-full" />
      <span className="flex min-w-0 flex-1 flex-col p-4 sm:p-5"><span className="text-sm text-zinc-400">{x.de}</span><span className="mt-1 text-lg font-bold leading-snug sm:text-xl">{x.asunto}</span><span className="mt-auto pt-3 text-sm" style={{ color: "var(--club)" }}>{e.gente[x.para] || l.puestos[x.para].nombre}</span></span>
    </button></li>)}</ul>
    {!lista.length && <Tecla className="mt-6" onClick={() => poner(aPrevia(e))}>{l.sigue}</Tecla>}
  </section>;
}
