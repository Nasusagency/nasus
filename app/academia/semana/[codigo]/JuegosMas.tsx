"use client";

import { useEffect, useRef, useState } from "react";
import type { Puesto } from "@/lib/academia/futbol";
import Cara from "../../_ui/Cara";
import Cosita from "../../_ui/Cosita";
import { Tecla, display, tarjeta } from "../../_ui/Piezas";
import { Caritas, Esperan, Nota, elegida, lista, nombreDe, opcion, suyo, type De } from "./PiezasJuego";

// ── Del 1 al 100 ────────────────────────────────────────────────────────────
export function Escala({ v, x, manda }: De<"escala">) {
  const [ver, setVer] = useState(false), faltan = v.gente.filter((g) => x.faltan[g.p]);
  const mesa = <ol className="mt-4 flex flex-wrap gap-2" aria-label="Lo que ya está en la mesa">{x.mesa.map((c) => <li key={c.n} className={`min-w-16 rounded-xl border-2 px-3 py-2 text-center ${c.mal ? "border-[#ff4d5e]" : "border-white/15"}`}><b className="font-pixel block text-2xl">{c.n}</b><span className="text-xs text-zinc-400">{suyo(v, c.de)}</span></li>)}</ol>;
  const tema = <><p className={`${display} mt-5 text-balance text-3xl font-bold leading-tight`}>{x.tema}</p><p className="mt-3 flex items-center gap-3 text-sm text-zinc-300"><span><b className="font-pixel text-base text-[#c4a882]">1</b> {x.menos}</span><span aria-hidden="true" className="h-2 min-w-8 flex-1 bg-gradient-to-r from-white/10 to-[var(--club)]" /><span className="text-right">{x.mas} <b className="font-pixel text-base text-[#c4a882]">100</b></span></p></>;
  if (x.fin) return <>{tema}{mesa}{x.fallas > 0 && <Nota>En rojo, los que se quedaron atrás. ¿Qué dijeron que sonó a más?</Nota>}</>;
  return <>{tema}
    <div className="mt-5 rounded-2xl border-2 border-dashed border-[var(--club)] p-4">
      <button type="button" aria-pressed={ver} onClick={() => setVer(!ver)} className="min-h-11 w-full text-sm text-zinc-300 underline">{ver ? "Taparlo" : x.mias.length > 1 ? "Ver mis números sin que nadie vea" : "Ver mi número sin que nadie vea"}</button>
      <div className={`mt-3 grid gap-3 ${x.mias.length > 1 ? "grid-cols-2" : ""}`}>{x.mias.map((c, i) => <div key={c.i} className="text-center"><p className="font-pixel text-5xl">{ver || c.puesta ? c.n : "• •"}</p>{x.mias.length > 1 && <p className="mt-1 text-sm text-zinc-400">{i ? "El más grande" : "El más chico"}</p>}
        <Tecla className="mt-3 w-full" disabled={c.puesta} onClick={() => manda({ a: "juega", pon: c.i })}>{c.puesta ? "En la mesa" : "Sigue este"}</Tecla></div>)}</div></div>
    <Nota>Di algo del tema que valga lo que tu número. Quien crea que tiene el más chico lo pone primero.</Nota>
    {x.mesa.length > 0 && mesa}
    <p role="status" className="mt-4 min-h-6 text-base text-zinc-400">{x.fallas ? `Se les ${x.fallas === 1 ? "pasó uno" : `pasaron ${x.fallas}`}. ` : ""}{faltan.length ? `Falta ${lista(faltan.map((g) => (g.p === v.yo ? "el tuyo" : `el de ${g.nombre}`)))}.` : ""}</p></>;
}

// ── Dibújalo ────────────────────────────────────────────────────────────────
const LETRAS = ["A", "B", "C", "D", "E", "F"];
function Cuadros({ d, lado, className = "" }: { d: number[]; lado: number; className?: string }) {
  return <svg viewBox={`0 0 ${lado} ${lado}`} shapeRendering="crispEdges" className={`border border-white/20 bg-[#0b0b12] ${className}`} aria-hidden="true">{d.flatMap((r, y) => Array.from({ length: lado }, (_, x) => ((r >> x) & 1 ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill="var(--club)" /> : null)))}</svg>;
}
export function Dibujalo({ v, x, van, manda }: De<"dibujalo">) {
  const [d, setD] = useState<number[]>(() => Array<number>(x.lado).fill(0)), describo = x.describe === v.yo, mandado = useRef(false), t = (v.juego?.t ?? 0) + van, seAcabo = t >= x.limite;
  // Se acabó el tiempo: va como esté.
  useEffect(() => { if (seAcabo && !describo && !x.fin && !x.mio && !mandado.current) { mandado.current = true; manda({ a: "juega", pinta: d }); } }, [seAcabo, describo, x.fin, x.mio, d, manda]);
  if (x.fin) { const f = x.fin; return <div className="mt-5 grid grid-cols-2 gap-4 @xl:grid-cols-3"><figure><Cuadros d={x.dibujo!} lado={x.lado} className="w-full" /><figcaption className="mt-2 text-base font-bold text-[#c4a882]">El original</figcaption></figure>{v.gente.filter((g) => f.hicieron[g.p]).map((g) => <figure key={g.p}><Cuadros d={f.hicieron[g.p]!} lado={x.lado} className="w-full" /><figcaption className="mt-2 text-base"><b>{suyo(v, g.p)}</b> <span className="text-zinc-400">{f.parecido[g.p]} de {f.de}</span></figcaption></figure>)}</div>; }
  const marco = "mx-auto mt-5 grid max-w-[clamp(15.5rem,40dvh,24rem)] grid-cols-[1.25rem_repeat(6,minmax(0,1fr))] gap-1", arriba = <><span />{LETRAS.map((l) => <span key={l} className="text-center text-xs text-zinc-400">{l}</span>)}</>;
  if (describo) return <><p className={`${display} mt-5 text-2xl font-bold leading-tight`}>Descríbelo en voz alta</p><Nota>Di a qué se parece o usa las letras y los números.</Nota>
    <div className={marco}>{arriba}{x.dibujo!.map((r, y) => [<span key={`n${y}`} className="self-center text-xs text-zinc-400">{y + 1}</span>, ...LETRAS.map((l, i) => <span key={`${l}${y}`} className={`aspect-square ${(r >> i) & 1 ? "bg-[var(--club)]" : "bg-white/[0.06]"}`} />)])}</div>
    <Esperan v={v} van={[v.yo, ...x.listos]} texto="Todavía dibuja" /></>;
  return <><p className={`${display} mt-5 text-2xl font-bold leading-tight`}>Pinta lo que te diga {nombreDe(v, x.describe)}</p><Nota>Pregunta todo lo que quieras. Los demás no ven tu dibujo.</Nota>
    <div className={marco}>{arriba}{(x.mio ?? d).map((r, y) => [<span key={`n${y}`} className="self-center text-xs text-zinc-400">{y + 1}</span>, ...LETRAS.map((l, i) => { const si = !!((r >> i) & 1); return <button key={`${l}${y}`} type="button" disabled={!!x.mio} aria-pressed={si} aria-label={`${l}${y + 1}`} onClick={() => setD(d.map((q, k) => (k === y ? q ^ (1 << i) : q)))} className={`mi-press aspect-square rounded-sm ${si ? "bg-[var(--club)]" : "bg-white/[0.08] hover:bg-white/20"}`} />; })])}</div>
    <Tecla className="mt-5 w-full" disabled={!!x.mio || !d.some(Boolean)} onClick={() => manda({ a: "juega", pinta: d })}>{x.mio ? "Ya lo mandaste" : "Así quedó"}</Tecla><Esperan v={v} van={[x.describe, ...x.listos]} texto="Todavía dibuja" /></>;
}

// ── Dos verdades y una mentira ──────────────────────────────────────────────
const TRES = ["La primera", "La segunda", "La tercera"];
export function Mentira({ v, x, manda }: De<"mentira">) {
  const cuento = x.cuenta === v.yo, quien = nombreDe(v, x.cuenta);
  if (x.fin) { const f = x.fin; return <><p className={`${display} mt-5 text-2xl font-bold leading-tight`}>{f.era === null ? "Se acabó el tiempo sin que nadie dijera cuál era." : `${cuento ? "Tu mentira era" : "La mentira era"} ${TRES[f.era].toLowerCase()}`}</p>
    <ul className="mt-4 grid gap-1 text-base">{v.gente.filter((g) => g.p !== x.cuenta).map((g) => <li key={g.p} className="flex justify-between gap-3 border-b border-white/10 pb-1"><span>{suyo(v, g.p)}</span><span className={f.votos[g.p] === f.era && f.era !== null ? "text-[#00f2ff]" : "text-zinc-400"}>{f.votos[g.p] === undefined ? "No alcanzó a decir" : TRES[f.votos[g.p]!]}</span></li>)}</ul></>; }
  const tres = (mio: number | null, manda1: (i: number) => void) => <div className="mt-4 grid grid-cols-3 gap-3">{TRES.map((t, i) => <button key={t} type="button" disabled={mio !== null} aria-pressed={mio === i} onClick={() => manda1(i)} className={`${opcion} text-center ${mio === i ? elegida : ""}`}><span className="font-pixel block text-3xl">{i + 1}</span><span className="text-sm font-normal text-zinc-400">{t}</span></button>)}</div>;
  if (cuento) return <><p className={`${display} mt-5 text-balance text-2xl font-bold leading-tight`}>{x.tema}</p><Nota>{x.marco ? "Que te pregunten lo que quieran. No se vale reírse antes de tiempo." : "Piensa tres cosas tuyas de este tema: dos ciertas y una inventada. Dilas en voz alta y marca aquí cuál inventaste."}</Nota>{tres(x.mia, (i) => manda({ a: "juega", mia: i }))}<Esperan v={v} van={x.marco ? [v.yo, ...x.votaron] : v.gente.map((g) => g.p)} texto="Todavía piensa" /></>;
  return <><p className={`${display} mt-5 text-balance text-2xl font-bold leading-tight`}>{x.marco ? `¿Cuál inventó ${quien}?` : `${quien} está pensando`}</p><Nota>{x.marco ? "Pregúntale antes de escoger: en los detalles se nota." : `Te va a contar tres cosas: «${x.tema}». Una es mentira.`}</Nota>{x.marco && <>{tres(x.mio, (i) => manda({ a: "juega", creo: i }))}<Esperan v={v} van={[x.cuenta, ...x.votaron]} /></>}</>;
}

// ── El trueque ──────────────────────────────────────────────────────────────
function Casilla({ que, sel = false, off = false, onClick, pie }: { que: string; sel?: boolean; off?: boolean; onClick?: () => void; pie?: string }) {
  const d = <><Cosita que={que} className="h-12 w-12" /><span>{que}</span>{pie && <span className="text-xs font-normal text-zinc-400">{pie}</span>}</>, c = `${opcion} flex flex-col items-center gap-2 !p-3 text-center`;
  return onClick ? <button type="button" disabled={off} aria-pressed={sel} onClick={onClick} className={`${c} ${sel ? elegida : ""}`}>{d}</button> : <div className={c}>{d}</div>;
}
export function Trueque({ v, x, color, manda }: De<"trueque">) {
  const [da, setDa] = useState<number | null>(null), mia = x.mia;
  if (x.fin) return <ul className="mt-5 grid gap-2">{v.gente.map((g) => { const f = x.fin![g.p]!; return <li key={g.p} className={`${tarjeta} flex flex-wrap items-center gap-3 p-3`}><Cara jugador={g.nombre} color={color} className="h-11 w-11" /><span className="min-w-0 flex-1 basis-28"><b className="block">{suyo(v, g.p)}</b><span className="text-sm text-zinc-400">Buscaba: {f.pedia}</span></span><span className="flex gap-1">{f.tiene.map((c, i) => <Cosita key={i} que={c} className={`h-9 w-9 ${c === f.pedia ? "" : "opacity-35"}`} />)}</span></li>; })}</ul>;
  return <>
    <p className={`${display} mt-5 flex items-center gap-3 text-2xl font-bold leading-tight`}>{x.completa ? "Ya tienes lo tuyo" : "Necesitas tres iguales"}<Cosita que={x.pido} className="h-11 w-11 shrink-0" /><span className="text-lg text-[#c4a882]">{x.pido}</span></p>
    <Nota>{x.completa ? "Ayuda a quien le falta. ¿Quién tiene lo que otra persona busca?" : "Pregunta en voz alta quién lo tiene y qué busca. Nadie ve lo que traes."} Les quedan <b className="text-[#e8c15a]">{x.quedan}</b> {x.quedan === 1 ? "cambio" : "cambios"}.</Nota>
    {x.ofrecen.map((o) => <div key={o.de} className="mi-entra mt-4 rounded-2xl border-2 border-[#c4a882] p-4"><p className="flex items-center gap-3 text-lg font-bold">{nombreDe(v, o.de)} te ofrece <Cosita que={o.que} className="h-9 w-9" /> {o.que}</p><p className="mt-1 text-base text-zinc-300">Toca lo que le das a cambio:</p>
      <div className="mt-3 grid grid-cols-3 gap-3">{x.mias.map((c, i) => <Casilla key={i} que={c} off={c === o.que} onClick={() => manda({ a: "juega", de: o.de, toma: i })} />)}</div>
      <button type="button" onClick={() => manda({ a: "juega", de: o.de })} className="mt-3 min-h-11 text-sm text-zinc-400 underline">No, gracias</button></div>)}
    <div className="mt-5 grid grid-cols-3 gap-3">{x.mias.map((c, i) => <Casilla key={i} que={c} sel={(mia ? mia.da : da) === i} off={!!mia} onClick={() => setDa(da === i ? null : i)} pie={c === x.pido ? "La buscas" : undefined} />)}</div>
    {mia ? <p className="mt-4 text-base text-zinc-300">Se lo ofreciste a {nombreDe(v, mia.a)}. <button type="button" onClick={() => { setDa(null); manda({ a: "juega", quita: true }); }} className="min-h-11 text-zinc-400 underline">Mejor no</button></p>
      : da !== null ? <div className="mi-entra mt-4"><p className="text-lg font-bold">¿A quién se lo ofreces?</p><div className="mt-3"><Caritas v={v} color={color} sin={v.yo} elegido={null} elegir={(p: Puesto) => { manda({ a: "juega", da, a_quien: p }); setDa(null); }} pie={(p) => (x.listos.includes(p) ? <span className="text-xs font-normal text-[#00f2ff]">Completo</span> : null)} /></div></div>
        : <p className="mt-4 text-base text-zinc-400">Toca algo tuyo para ofrecerlo.</p>}</>;
}
