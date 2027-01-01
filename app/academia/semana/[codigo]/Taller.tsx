"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { pesos } from "@/lib/academia/puestos";
import type { Accion, Vista } from "@/lib/academia/semana";
import type { Datos } from "@/lib/academia/talleres";
import Cara from "../../_ui/Cara";
import Dibujo from "../../_ui/Dibujo";
import { Rotulo, Tecla, campo, display, tarjeta } from "../../_ui/Piezas";
import { elegida, opcion } from "./PiezasJuego";

type Hacer = (x: Accion) => Promise<boolean>;
type De<T extends Datos["t"]> = { d: Extract<Datos, { t: T }>; manda: (r: unknown) => void };
const suma = (x: readonly number[]) => x.reduce((s, n) => s + n, 0);
const quitaPon = (x: number[], i: number) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]);
const papel = "bg-[#f6f3ec] text-[#0d0d14]";
const chico = "text-sm text-zinc-400";

// ── Producto ────────────────────────────────────────────────────────────────
function Calidad({ d, manda }: De<"calidad">) {
  const [m, setM] = useState<number[]>([]);
  return <>
    <div className="flex items-center gap-4 rounded-xl bg-white/[0.05] p-3"><Dibujo filas={d.buena} className="h-16 w-16 shrink-0" /><p className="text-base leading-snug"><b>Así sale bien.</b> Toca lo que salió distinto.</p></div>
    <div className="mt-4 grid grid-cols-3 gap-2 @sm:grid-cols-4 @xl:grid-cols-6">{d.piezas.map((p, i) => { const si = m.includes(i); return <button key={i} type="button" aria-pressed={si} aria-label={`Pieza ${i + 1}`} onClick={() => setM(quitaPon(m, i))} className={`mi-press relative aspect-square rounded-xl border-4 bg-[#1d1d2b] p-1.5 ${si ? "border-[#ff4d5e]" : "border-transparent hover:border-white/20"}`}>
      <Dibujo filas={p} className="h-full w-full" />{si && <span aria-hidden="true" className="mi-pop font-pixel absolute right-0 top-0 grid h-7 w-7 place-items-center bg-[#ff4d5e] text-lg text-[#050508]">×</span>}</button>; })}</div>
    <Tecla className="mt-5 w-full" disabled={!m.length} onClick={() => manda(m)}>{m.length > 1 ? `Separar estas ${m.length} piezas` : "Separar esta pieza"}</Tecla></>;
}

const numero = `${campo} font-pixel !px-2 text-center text-2xl`, solo = (x: string, cifras = 4) => x.replace(/\D/g, "").slice(0, cifras);
function Mezcla({ d, manda }: De<"mezcla">) {
  const [n, setN] = useState<string[]>(d.hacer === null ? [""] : ["", "", ""]), [a, b] = d.hacer === null ? [`Para ${d.base}`, "Hay"] : [`Para ${d.base}`, `Para ${d.hacer}`];
  return <form onSubmit={(x) => { x.preventDefault(); manda(d.hacer === null ? Number(n[0]) : n.map(Number)); }}>
    <div className={`${papel} rounded-sm p-4`}><p className={`${display} text-xl font-bold`}>{d.hacer === null ? "Hoy no llegó el material" : `Hoy se hacen ${d.hacer} ${d.cosas}`}</p>
      <table className="mt-3 w-full text-base"><thead><tr className="border-b-2 border-[#0d0d14] text-sm"><th scope="col" className="pb-1 text-left font-normal">La receta</th><th scope="col" className="w-20 pb-1 text-right font-normal">{a}</th><th scope="col" className="w-24 pb-1 text-right font-normal">{b}</th></tr></thead>
        <tbody>{d.partes.map((p, i) => <tr key={p.que} className="border-b border-[#0d0d14]/15"><th scope="row" className="py-2 pr-2 text-left font-bold leading-tight">{p.que}</th><td className="font-pixel py-2 text-right text-xl">{p.lleva}</td><td className="py-2 pl-3 text-right">{d.hacer === null ? <span className="font-pixel text-xl">{p.hay}</span>
          : <input value={n[i]} onChange={(x) => setN(n.map((y, k) => (k === i ? solo(x.target.value) : y)))} inputMode="numeric" autoComplete="off" aria-label={`${p.que} para ${d.hacer}`} className="font-pixel w-full rounded-lg border-2 border-[#0d0d14]/40 bg-white px-1 py-1.5 text-center text-xl outline-none focus:border-[#007f89]" />}</td></tr>)}</tbody></table></div>
    {d.hacer === null && <label className="mt-4 flex items-center gap-3 text-base">Alcanza para<input value={n[0]} onChange={(x) => setN([solo(x.target.value)])} inputMode="numeric" autoComplete="off" className={`${numero} !w-28`} />{d.cosas}</label>}
    <Tecla type="submit" className="mt-5 w-full" disabled={!n.every(Boolean)}>{d.hacer === null ? "Contar otra vez y decirlo" : "A mezclar"}</Tecla></form>;
}

// ── Finanzas ────────────────────────────────────────────────────────────────
const BILLETE: Record<number, string> = { 500: "#6f9be8", 200: "#6cc796", 100: "#ec7a6c", 50: "#c892e6", 20: "#5fc6d1" };
/** Los billetes son largos y de color; las monedas, redondas. Lo que trae suelto se dice con palabras. */
function Dinero({ n }: { n: number }) {
  if (BILLETE[n]) return <span className="font-pixel grid h-11 w-18 place-items-center rounded-sm text-xl text-[#0d0d14] shadow-[inset_0_0_0_3px_rgb(0_0_0/.18)]" style={{ background: BILLETE[n] }}>{n}</span>;
  return n === 10 || n === 5 || n === 2 || n === 1 ? <span className="font-pixel grid h-11 w-11 place-items-center rounded-full border-4 border-[#e8c15a] bg-[#d5d8e0] text-lg text-[#0d0d14]">{n}</span> : <span className="font-pixel grid h-11 place-items-center rounded-full bg-[#d5d8e0] px-3 text-base text-[#0d0d14]">{pesos(n)} en monedas</span>;
}
function Caja({ d, manda }: De<"caja">) {
  const [va, setVa] = useState<number[]>([]), montones = d.hay.filter((b) => va.includes(b));
  return <>
    <div className={`${papel} p-4`}>{d.cuenta.map((c) => <p key={c.que} className="flex justify-between gap-3 text-base"><span>{c.que}</span><b className="tabular-nums">{pesos(c.precio)}</b></p>)}<div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-dashed border-[#0d0d14]/40 pt-3"><span className="text-base font-bold">Te paga con</span>{d.da.map((b, i) => <Dinero key={i} n={b} />)}</div></div>
    <div className="mt-4 min-h-28 rounded-xl border-2 border-dashed border-white/25 p-3"><p className="flex items-baseline justify-between"><span className={chico}>Le regresas</span><b key={va.length} className="mi-pop font-pixel text-2xl tabular-nums">{pesos(suma(va))}</b></p>
      <div className="mt-2 flex flex-wrap gap-3">{montones.map((b) => { const n = va.filter((y) => y === b).length; return <button key={b} type="button" aria-label={`Quitar uno de ${b}`} onClick={() => setVa(va.filter((_, i) => i !== va.lastIndexOf(b)))} className="mi-press relative"><Dinero n={b} />{n > 1 && <span className="font-pixel absolute -right-2 -top-2 bg-[#050508] px-1 text-sm text-[#f6f3ec]">×{n}</span>}</button>; })}{!va.length && <p className="text-base text-zinc-400">Toca los billetes del cajón.</p>}</div></div>
    <p className={`mt-4 ${chico}`}>Lo que hay en el cajón</p><div className="mt-2 flex flex-wrap gap-3">{d.hay.map((b) => <button key={b} type="button" aria-label={`Dar ${b}`} disabled={va.length >= 40} onClick={() => setVa([...va, b])} className="mi-press"><Dinero n={b} /></button>)}</div>
    <Tecla className="mt-5 w-full" disabled={!va.length} onClick={() => manda(va)}>Aquí tiene su cambio</Tecla></>;
}
function Facturas({ d, manda }: De<"facturas">) {
  const [cual, setCual] = useState<number | null>(null);
  return <>
    {(d.acordado || d.pagadas.length > 0) && <div className="mb-4 grid gap-1 rounded-xl border-l-4 border-[#c4a882] bg-white/[0.05] p-3 text-base">{d.acordado && <p>Quedaron en pagar <b>{pesos(d.acordado.precio)}</b> por {d.acordado.que}.</p>}{d.pagadas.length > 0 && <p>Ya se pagaron: <b>{d.pagadas.join(", ")}</b>.</p>}</div>}
    <div className="grid gap-3 @lg:grid-cols-2">{d.facturas.map((f, i) => <button key={i} type="button" aria-pressed={cual === i} onClick={() => setCual(i)} className={`mi-press ${papel} p-3 text-left ${cual === i ? "outline-4 outline-offset-2 outline-[#ff4d5e]" : ""}`}>
      <span className="flex justify-between gap-2 border-b-2 border-[#0d0d14] pb-1"><b className="leading-tight">{f.de}</b><span className="shrink-0 text-sm">{f.folio}</span></span>
      {f.lineas.map((l) => <span key={l.que} className="mt-1.5 flex justify-between gap-3 text-sm leading-tight"><span>{l.que}<span className="block tabular-nums opacity-70">{l.n} × {pesos(l.precio)}</span></span><span className="self-end tabular-nums">{pesos(l.da)}</span></span>)}
      <span className="mt-2 flex justify-between border-t-2 border-dashed border-[#0d0d14]/40 pt-1 font-bold"><span>Total</span><span className="tabular-nums">{pesos(f.total)}</span></span></button>)}</div>
    <Tecla className="mt-5 w-full" disabled={cual === null} onClick={() => manda(cual)}>{cual === null ? "Toca la que está mal" : "Esta está mal"}</Tecla></>;
}

// ── Ventas y redes ──────────────────────────────────────────────────────────
function Memoria({ d, manda, listo }: De<"memoria"> & { listo: () => void }) {
  const [n, setN] = useState<(number | null)[]>(() => (d.campos ?? []).map(() => null));
  if (d.dice) return <><Habla de={d.de}>{d.dice}</Habla><p className="mt-3 text-base text-zinc-300">Cuando empieces a llenar la nota, ya no lo vas a ver.</p><Tecla className="mt-4 w-full" onClick={listo}>Ya me lo aprendí</Tecla></>;
  return <><div className={`${papel} p-4`}><p className={`${display} border-b-2 border-[#0d0d14] pb-1 text-xl font-bold`}>Nota de pedido</p>
    {d.campos!.map((c, k) => <fieldset key={c.de} className="mt-3"><legend className="text-sm">{c.de}</legend><div className="mt-1.5 flex flex-wrap gap-2">{c.opciones.map((o, i) => <button key={o} type="button" aria-pressed={n[k] === i} onClick={() => setN(d.campos!.map((_, q) => (q === k ? i : n[q] ?? null)))} className={`mi-press min-h-11 rounded-lg border-2 px-3 text-base font-bold ${n[k] === i ? "border-[#0d0d14] bg-[#0d0d14] text-[#f6f3ec]" : "border-[#0d0d14]/25"}`}>{o}</button>)}</div></fieldset>)}</div>
    <Tecla className="mt-5 w-full" disabled={n.length !== d.campos!.length || n.includes(null)} onClick={() => manda(n)}>Así era el pedido</Tecla></>;
}
/** Un cliente que pregunta, o una noticia que necesita título: se contesta con un toque. */
function Escoge({ d, manda }: De<"escoge">) {
  const nota = d.de === "Lo que pasó", [fue, setFue] = useState<number[]>([]);
  return <>{nota ? <div className="rounded-xl bg-white/[0.05] p-4"><p className={chico}>{d.de}</p><p className="mt-1 text-lg leading-relaxed">{d.dice}</p></div> : <Habla de={d.de}>{d.dice}</Habla>}
    {d.sabes && <p className="mt-3 border-l-4 border-[#c4a882] pl-3 text-base text-zinc-200">{d.sabes}</p>}
    <div className="mt-4 grid gap-3">{d.opciones.map((o, i) => <button key={o} type="button" disabled={fue.includes(i)} onClick={() => { setFue([...fue, i]); manda(i); }} className={nota ? `mi-press disabled:opacity-45 ${papel} ${display} border-4 border-transparent p-4 text-left text-xl font-bold leading-tight hover:border-[var(--club)]` : opcion}>{o}</button>)}</div></>;
}
const TROZO = ["#00f2ff", "#c4a882", "#ff7a9c"];
function Video({ d, manda }: De<"video">) {
  const [e, setE] = useState<(number | null)[]>([null, null, null]), segs = d.partes.map((p, k) => (e[k] === null ? 0 : p.opciones[e[k]!].seg)), va = suma(segs), pasa = va > d.caben;
  const tira = segs.flatMap((s, k) => Array<number>(s).fill(k));
  return <>
    <div className="sticky top-36 z-[1] rounded-xl bg-[#1d1d2b] p-3"><p className="flex justify-between text-base"><span>Tu video</span><b className={pasa ? "text-[#ff4d5e]" : ""}>{va} de {d.caben} segundos</b></p><div aria-hidden="true" className="mt-2 flex gap-[3px]">{Array.from({ length: Math.max(d.caben, va) }, (_, i) => <span key={i} className="h-5 flex-1 transition-colors" style={{ background: i >= d.caben ? "#ff4d5e" : tira[i] === undefined ? "#33334a" : TROZO[tira[i]] }} />)}</div></div>
    {d.partes.map((p, k) => <fieldset key={p.de} className="mt-4"><legend className="flex items-center gap-2 text-base font-bold"><span aria-hidden="true" className="h-3 w-3" style={{ background: TROZO[k] }} />{p.de}</legend><div className="mt-2 grid gap-2">{p.opciones.map((o, i) => <button key={o.texto} type="button" aria-pressed={e[k] === i} onClick={() => setE(e.map((y, q) => (q === k ? i : y)))} className={`${opcion} flex items-center justify-between gap-3 !p-3 !text-base ${e[k] === i ? elegida : ""}`}><span>{o.texto}</span><span className="font-pixel shrink-0 text-sm text-zinc-400">{o.seg} s</span></button>)}</div></fieldset>)}
    <Tecla className="mt-5 w-full" disabled={e.includes(null) || pasa} onClick={() => manda(e)}>{pasa ? "Se pasa de tiempo" : "Subirlo"}</Tecla></>;
}

// ── Operaciones ─────────────────────────────────────────────────────────────
const LETRAS = "ABCDEFGH", CASA = "M1 5h1v-1h1v-1h1v-1h2v1h1v1h1v1h1v5h-3v-3h-2v3h-3z";
function Ruta({ d, manda }: De<"ruta">) {
  const [o, setO] = useState<number[]>([]), todas = o.length === d.paradas.length, en = ([x, y]: readonly [number, number]) => [x * 10 + 5, y * 10 + 5] as const;
  const pasa = [d.taller, ...o.map((i) => [d.paradas[i].x, d.paradas[i].y] as [number, number]), ...(todas ? [d.taller] : [])], camino = pasa.map((p, i) => { const [x, y] = en(p); return i ? `H${x}V${y}` : `M${x} ${y}`; }).join("");
  const cuadras = suma(pasa.slice(1).map(([x, y], i) => Math.abs(x - pasa[i][0]) + Math.abs(y - pasa[i][1]))), toca = (i: number) => setO(o.includes(i) ? o.slice(0, o.indexOf(i)) : [...o, i]);
  const sitio = (x: number, y: number) => ({ left: `${((x + 0.5) / d.ancho) * 100}%`, top: `${((y + 0.5) / d.alto) * 100}%` });
  return <>
    <div className="relative"><svg viewBox={`0 0 ${d.ancho * 10} ${d.alto * 10}`} aria-hidden="true" className="block w-full rounded-xl bg-[#0b0b12]">
      {Array.from({ length: (d.ancho + 1) * (d.alto + 1) }, (_, k) => { const x = k % (d.ancho + 1), y = Math.floor(k / (d.ancho + 1)); return <rect key={k} x={x * 10 - 3.6} y={y * 10 - 3.6} width={7.2} height={7.2} fill={(x * 7 + y * 5) % 9 === 0 ? "#1f3a2c" : "#22222e"} />; })}
      <path d={camino} fill="none" stroke="var(--club)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" /></svg>
      <span className="absolute grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg bg-[#f6f3ec]" style={sitio(...d.taller)}><svg viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true" className="h-6 w-6"><path d={CASA} fill="#0d0d14" /></svg></span>
      {d.paradas.map((p, i) => <button key={i} type="button" tabIndex={-1} aria-hidden="true" onClick={() => toca(i)} className="mi-press absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center" style={sitio(p.x, p.y)}><span className={`font-pixel grid h-8 w-8 place-items-center rounded-full border-2 text-base ${o.includes(i) ? "border-[var(--club)] bg-[var(--club)] text-[#050508]" : "border-[#c4a882] bg-[#050508] text-[#f6f3ec]"}`}>{LETRAS[i]}</span></button>)}</div>
    <p className="mt-3 flex items-center justify-between gap-3 text-base"><span className="text-zinc-300">{o.length ? todas ? `Y de regreso ${d.regresa}.` : "¿Y luego?" : "Toca a dónde va primero."}</span><b className="font-pixel shrink-0 text-lg tabular-nums">{cuadras} cuadras</b></p>
    <ul className="mt-3 grid gap-2">{d.paradas.map((p, i) => { const k = o.indexOf(i); return <li key={i}><button type="button" aria-pressed={k >= 0} onClick={() => toca(i)} className={`${opcion} flex min-h-12 items-center gap-3 !p-2.5 !text-base ${k >= 0 ? elegida : ""}`}><span className="font-pixel grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-[#c4a882]">{LETRAS[i]}</span><span className="min-w-0 flex-1 leading-tight">{p.de}{p.primero && <span className="block text-sm font-normal text-[#c4a882]">Antes de las doce</span>}</span>{k >= 0 && <span className="font-pixel shrink-0 text-lg text-[var(--club)]">{k + 1}</span>}</button></li>; })}</ul>
    <Tecla className="mt-5 w-full" disabled={!todas} onClick={() => manda(o)}>Que salga {d.quien}</Tecla></>;
}
const TONOS = ["#00c2cc", "#c4a882", "#ff7a59", "#7cc6ff", "#b48ae0", "#5fd38d", "#e8c15a", "#e07ba0"];
function Carga({ d, manda }: De<"carga">) {
  const [m, setM] = useState<number[]>([]), va = suma(m.map((i) => d.cajas[i].mide)), pasa = va > d.caben, lleno = m.flatMap((i) => Array<number>(d.cajas[i].mide).fill(i));
  return <>
    <div className="flex items-end gap-1" aria-hidden="true"><div className="flex-1 rounded-t-lg border-4 border-b-8 border-[#c4a882] bg-[#0b0b12] p-1.5"><div className={`grid gap-[3px] ${d.caben === 20 ? "grid-cols-10" : "grid-cols-8"}`}>{Array.from({ length: d.caben }, (_, i) => <span key={i} className="aspect-square transition-colors" style={{ background: lleno[i] === undefined ? "#22222e" : TONOS[lleno[i]] }} />)}</div></div>
      <div className="h-16 w-12 rounded-tr-2xl border-b-8 border-[#94702f] bg-[#c4a882] p-1.5"><span className="block h-5 w-full rounded-tr-lg bg-[#7cc6ff]" /></div></div>
    <p role="status" className="mt-3 flex justify-between gap-3 text-base"><span className="text-zinc-300">{pasa ? "Así no cierra la puerta." : va === d.caben ? "Va justo." : "Tiene que ir lleno."}</span><b className={`font-pixel shrink-0 text-lg tabular-nums ${pasa ? "text-[#ff4d5e]" : ""}`}>{va} de {d.caben}</b></p>
    <ul className="mt-3 grid grid-cols-2 gap-2">{d.cajas.map((c, i) => { const si = m.includes(i); return <li key={i}><button type="button" aria-pressed={si} onClick={() => setM(quitaPon(m, i))} className={`${opcion} h-full !p-3 !text-sm ${si ? elegida : ""}`}><span className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-4 shrink-0" style={{ background: TONOS[i] }} /><span className="font-pixel text-2xl leading-none">{c.mide}</span>{c.hoy && <span className="ml-auto bg-[#c4a882] px-1.5 text-xs text-[#0d0d14]">Va hoy</span>}</span><span className="mt-1.5 block font-normal leading-tight text-zinc-300">{c.para}</span></button></li>; })}</ul>
    <Tecla className="mt-5 w-full" disabled={!m.length || pasa} onClick={() => manda(m)}>Cerrar la puerta</Tecla></>;
}

// ── La distribuidora ────────────────────────────────────────────────────────
/** Lo que hay en cada pasillo junto a lo que dice el sistema. Se marca lo que no cuadra. */
function Conteo({ d, manda }: De<"conteo">) {
  const [m, setM] = useState<number[]>([]);
  return <>
    <ul className="grid gap-2 @xl:grid-cols-2">{d.filas.map((f, i) => { const si = m.includes(i); return <li key={f.donde}><button type="button" aria-pressed={si} onClick={() => setM(quitaPon(m, i))} className={`${opcion} h-full !p-3 ${si ? "!border-[#ff4d5e] !bg-white/[0.08]" : ""}`}>
      <span className="flex justify-between gap-3 text-sm font-normal text-zinc-400"><span>{f.donde}</span><span className="truncate">{f.que}</span></span>
      <span className="mt-1 flex items-end justify-between gap-3"><span className="text-lg leading-tight">{f.cajas} cajas de {f.trae}{f.sueltas > 0 && <span className="block text-base font-normal">y {f.sueltas} {f.sueltas === 1 ? "suelta" : "sueltas"}</span>}</span>
        <span className="shrink-0 text-right text-sm font-normal text-zinc-400">El sistema dice<b className={`font-pixel block text-2xl leading-none ${si ? "text-[#ff4d5e]" : "text-[#f6f3ec]"}`}>{f.sistema}</b></span></span></button></li>; })}</ul>
    <Tecla className="mt-5 w-full" disabled={!m.length} onClick={() => manda(m)}>{m.length > 1 ? `Estos ${m.length} no cuadran` : m.length ? "Este no cuadra" : "Toca lo que no cuadra"}</Tecla></>;
}
/** Una hoja con renglones y, abajo, el número que falta. */
function Cuenta({ titulo, children, dice, antes, luego, boton, manda }: { titulo: string; children: ReactNode; dice?: string; antes: string; luego?: string; boton: string; manda: (r: unknown) => void }) {
  const [n, setN] = useState("");
  return <form onSubmit={(x) => { x.preventDefault(); manda(Number(n)); }}>
    <div className={`${papel} rounded-sm p-4`}><p className={`${display} border-b-2 border-[#0d0d14] pb-1 text-xl font-bold`}>{titulo}</p>{children}</div>
    {dice && <p className="mt-3 border-l-4 border-[#c4a882] pl-3 text-base text-zinc-200">{dice}</p>}
    <label className="mt-4 flex flex-wrap items-center gap-3 text-base">{antes}<input value={n} onChange={(x) => setN(solo(x.target.value, 6))} inputMode="numeric" autoComplete="off" className={`${numero} !w-32`} />{luego}</label>
    <Tecla type="submit" className="mt-5 w-full" disabled={!n}>{boton}</Tecla></form>;
}
const Renglon = ({ de, n, nota }: { de: string; n: string; nota?: string }) => <p className="flex justify-between gap-3 border-b border-[#0d0d14]/15 py-2 text-base leading-tight"><span>{de}{nota && <span className="block text-sm opacity-70">{nota}</span>}</span><b className="shrink-0 tabular-nums">{n}</b></p>;
const Pedir = ({ d, manda }: De<"pedir">) => <Cuenta titulo={`Cajas de ${d.que}`} dice={d.decenas ? "La fábrica solo las vende de diez en diez." : undefined} antes="Hay que pedir" luego="cajas" boton="Mandar el pedido" manda={manda}>{d.lineas.map((l) => <Renglon key={l.de} {...l} />)}</Cuenta>;
const Liquida = ({ d, manda }: De<"liquida">) => <Cuenta titulo={`Las notas de ${d.chofer}`} antes="Tiene que entregar  $" boton="Contar los billetes" manda={manda}>{d.notas.map((y) => <Renglon key={y.de} de={y.de} n={pesos(y.total)} nota={y.como} />)}
  {d.gastos.length > 0 && <><p className="mt-3 text-sm font-bold">Lo que pagó en el camino, en efectivo</p>{d.gastos.map((g) => <Renglon key={g.que} de={g.que} n={pesos(g.monto)} />)}</>}</Cuenta>;
/** Los pedidos del día, en el orden en que entraron. Se tacha el que sobra. */
function Repetidos({ d, manda }: De<"repetidos">) {
  const [m, setM] = useState<number[]>([]);
  return <>
    <ul className="grid gap-2 @xl:grid-cols-2">{d.pedidos.map((y, i) => { const si = m.includes(i); return <li key={i}><button type="button" aria-pressed={si} aria-label={`${si ? "Ya no quitar" : "Quitar"} el pedido de las ${y.hora}: ${y.de}, ${y.pide}`} onClick={() => setM(quitaPon(m, i))} className={`mi-press h-full w-full rounded-sm border-4 p-3 text-left ${papel} ${si ? "border-[#ff4d5e] opacity-70" : "border-transparent"}`}>
      <span className="flex justify-between gap-3 text-sm"><span>{y.hora}</span><span>{y.por}</span></span>
      <span className={`mt-1 block leading-snug ${si ? "line-through decoration-[#ff4d5e] decoration-3" : ""}`}><b className="block text-base">{y.de}</b>{y.pide}</span></button></li>; })}</ul>
    <Tecla className="mt-5 w-full" disabled={!m.length} onClick={() => manda(m)}>{m.length > 1 ? `Quitar estos ${m.length}` : m.length ? "Quitar este" : "Toca el que sobra"}</Tecla></>;
}

/** Alguien habla: su cara y lo que dice, en un globo. */
const Habla = ({ de, children }: { de: string; children: ReactNode }) => <div className="flex items-start gap-3"><Cara de={de} color="var(--club)" className="h-16 w-16" /><div className="min-w-0 flex-1"><p className={chico}>{de}</p><p className={`${papel} mt-1 rounded-2xl rounded-tl-none p-3 text-lg leading-snug`}>{children}</p></div></div>;

function Ronda({ d, hacer }: { d: Datos; hacer: Hacer }) {
  const manda = (r: unknown) => void hacer({ a: "taller", r });
  switch (d.t) {
    case "calidad": return <Calidad d={d} manda={manda} />;
    case "mezcla": return <Mezcla d={d} manda={manda} />;
    case "caja": return <Caja d={d} manda={manda} />;
    case "facturas": return <Facturas d={d} manda={manda} />;
    case "memoria": return <Memoria key={d.dice ? "oye" : "llena"} d={d} manda={manda} listo={() => void hacer({ a: "taller", ya: true })} />;
    case "escoge": return <Escoge d={d} manda={manda} />;
    case "video": return <Video d={d} manda={manda} />;
    case "ruta": return <Ruta d={d} manda={manda} />;
    case "carga": return <Carga d={d} manda={manda} />;
    case "conteo": return <Conteo d={d} manda={manda} />;
    case "pedir": return <Pedir d={d} manda={manda} />;
    case "liquida": return <Liquida d={d} manda={manda} />;
    case "repetidos": return <Repetidos d={d} manda={manda} />;
  }
}

/** «8 globos», pero «1 pieza»: el singular de lo que alguien escribió a mano no lo sabemos. El de «cajas», sí. */
const una = (cosas?: string) => (cosas === "cajas" ? "caja" : "pieza");
export const piezas = (n: number, cosas = "piezas") => (n === 1 ? `1 ${una(cosas)}` : `${n.toLocaleString("es-MX")} ${cosas}`);
/** Todavía puede hacer su minijuego de hoy: no lo ha acabado y le alcanzan las horas. */
export const faltaTaller = (v: Vista) => { const t = v.taller; return !!t && !v.yo.listo && (t.van ?? 0) < t.rondas && (t.van !== null || v.yo.horas >= t.horas); };
/** La pista sale debajo del botón, que en el celular puede quedar tapado: se acerca sola. */
function Pista({ texto }: { texto: string | null }) {
  const aqui = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (texto) aqui.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [texto]);
  return <p ref={aqui} role="status" className="mt-3 min-h-6 text-base font-bold leading-snug text-[#c4a882]">{texto}</p>;
}
/** El minijuego de su puesto: tres rondas. Lo que sale bien son piezas para el pedido grande. */
export function MiTaller({ v, hacer }: { v: Vista; hacer: Hacer }) {
  const aqui = useRef<HTMLElement>(null), ronda = v.taller?.van ?? null, antes = useRef(ronda);
  // Al pasar de ronda se regresa arriba: ahí dice cómo salió la anterior y empieza la que sigue.
  useEffect(() => { if (antes.current !== ronda) { antes.current = ronda; aqui.current?.scrollIntoView({ block: "start", behavior: "smooth" }); } }, [ronda]);
  const t = v.taller; if (!t) return null;
  const van = t.van ?? 0, acabo = van >= t.rondas, falta = v.yo.horas < t.horas;
  if (t.van === null && v.yo.listo) return null;
  return <section ref={aqui} className="scroll-mt-40"><Rotulo>Manos a la obra</Rotulo>
    <div className={`${tarjeta} @container mt-3 p-4 sm:p-5`}>
      <div className="flex items-center gap-3"><Dibujo id={v.cuadro?.dibujo} className="h-14 w-14 shrink-0" /><div className="min-w-0 flex-1"><h2 className={`${display} text-2xl font-bold leading-tight`}>{t.nombre}</h2><div role="img" aria-label={`Ronda ${Math.min(van + 1, t.rondas)} de ${t.rondas}`} className="mt-2 flex gap-1.5">{Array.from({ length: t.rondas }, (_, i) => <span key={i} className={`h-2.5 w-8 ${i < van ? "bg-[var(--club)]" : i === van && t.van !== null ? "ac-ojos bg-[#c4a882]" : "bg-[#22222e]"}`} />)}</div></div></div>
      {!acabo && <p className="mt-3 text-base leading-relaxed text-zinc-200">{v.yo.listo ? "Lo dejaste a medias. Cuenta lo que llevabas." : t.hace}</p>}
      {t.antes && t.van !== null && <p key={van} className={`mi-entra mt-3 border-l-4 pl-3 text-base leading-snug ${t.antes.bien ? "border-[#00f2ff]" : "border-[#c4a882]"}`}><b>{t.antes.bien ? "Muy bien." : "No era así."}</b> {t.antes.texto}</p>}
      {t.van === null ? <><Tecla className="mt-4 w-full" disabled={falta} onClick={() => void hacer({ a: "taller", abre: true })}>Empezar</Tecla><p className={`mt-3 text-center ${chico}`}>{falta ? "No te alcanzan las horas. Alguien de tu equipo te puede dar dos." : <>{t.horas} horas{t.piezas > 0 && <> · hasta <b className="text-[#f6f3ec]">{piezas(t.piezas, v.cuadro?.cosas)}</b> para el pedido</>}</>}</p></>
      : acabo ? <div className="mi-entra mt-4"><p className="border-l-4 border-[var(--club)] pl-4 text-lg font-bold leading-snug">{t.paso}</p>{t.piezas > 0 && <p className="mt-4 flex items-center gap-3 text-base text-zinc-300"><span className="mi-pop font-pixel text-3xl text-[var(--club)]">+{t.piezas}</span>{t.piezas === 1 ? una(v.cuadro?.cosas) : v.cuadro?.cosas ?? "piezas"} para el pedido</p>}</div>
      : !v.yo.listo && <div className="mi-entra mt-5" key={`${v.dia}-${van}`}><Ronda d={t.datos!} hacer={hacer} /><Pista texto={t.pista} /></div>}
    </div></section>;
}

/** Alguien se asoma sin avisar, en cuanto ya hizo algo. Se contesta con un toque y deja algo contado. */
export function Visita({ v, hacer }: { v: Vista; hacer: Hacer }) {
  const w = v.visita; if (!w || (!w.paso && v.yo.listo)) return null;
  return <section className="mi-entra"><Rotulo>{v.yo.lugar === "casa" ? "Mientras, en tu casa" : "Se asoma alguien"}</Rotulo>
    <div className="mt-3 rounded-2xl border-2 border-dashed border-[#c4a882]/60 p-4 sm:p-5"><Habla de={w.de}>{w.dice}</Habla>
      {w.sabes && !w.paso && <p className="mt-3 border-l-4 border-[#c4a882] pl-3 text-base text-zinc-200">{w.sabes}</p>}
      {w.paso ? <div className="mi-entra mt-4"><p className={chico}>{w.dijiste}</p><p className="mt-1 border-l-4 border-[var(--club)] pl-4 text-lg font-bold leading-snug">{w.paso}</p></div>
      : <div className="mt-4 grid gap-3">{w.opciones.map((o) => <button key={o.i} type="button" disabled={o.horas > v.yo.horas} onClick={() => void hacer({ a: "visita", i: o.i })} className={opcion}>{o.texto}{o.horas > 0 && <span className="mt-1 block text-sm font-normal text-zinc-400">{o.horas === 1 ? "1 hora" : `${o.horas} horas`}</span>}</button>)}</div>}</div></section>;
}

/** Un correo que se arma con frases: se ve completo antes de mandarlo. */
export function Armar({ v, hacer }: { v: Vista; hacer: Hacer }) {
  const t = v.tarea!, w = t.arma!, [van, setVan] = useState<number[]>([]), dice = (i: number) => w.frases.find((f) => f.i === i)!.texto, lleno = van.length >= w.max;
  return <div className="mt-4"><p className="text-base font-bold">{w.pide}<span className="block text-sm font-normal text-zinc-400">{t.horas} horas. Escoge de {w.min} a {w.max} frases.</span></p>
    <div className={`${papel} mt-3 min-h-28 p-4`}><p className="border-b border-[#0d0d14]/25 pb-1 text-sm">Para: {t.de}</p><p className="mt-2 text-base leading-relaxed">{van.length ? van.map((i) => <button key={i} type="button" aria-label={`Quitar: ${dice(i)}`} disabled={v.yo.listo} onClick={() => setVan(van.filter((x) => x !== i))} className="mi-entra inline text-left decoration-[#94702f] decoration-2 underline-offset-4 hover:line-through">{dice(i)}&nbsp;</button>) : <span className="opacity-60">Toca las frases que quieras mandar.</span>}</p></div>
    <div className="mt-3 grid gap-2">{w.frases.filter((f) => !van.includes(f.i)).map((f) => <button key={f.i} type="button" disabled={lleno || v.yo.listo} onClick={() => setVan([...van, f.i])} className={`${opcion} flex gap-3 !p-3 !text-base !font-normal`}><span aria-hidden="true" className="font-pixel text-[var(--club)]">+</span>{f.texto}</button>)}</div>
    <Tecla className="mt-4 w-full" disabled={van.length < w.min || v.yo.listo || v.yo.horas < t.horas} onClick={() => void hacer({ a: "arma", frases: van })}>{van.length < w.min ? `Faltan ${w.min - van.length}` : "Enviar"}</Tecla></div>;
}
/** Qué traía el correo y qué no, después de mandarlo. */
export const Traia = ({ x }: { x: readonly { texto: string; si: boolean }[] }) => <ul className="grid gap-1 text-sm">{x.map((y) => <li key={y.texto} className={y.si ? "" : "text-zinc-400"}><span className={`font-pixel mr-2 ${y.si ? "text-[#00f2ff]" : "text-zinc-500"}`}>{y.si ? "SÍ" : "NO"}</span>{y.texto}</li>)}</ul>;
