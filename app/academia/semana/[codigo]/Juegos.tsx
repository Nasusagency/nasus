"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Puesto } from "@/lib/academia/futbol";
import type { VistaJuego } from "@/lib/academia/juegos";
import type { VistaJunta } from "@/lib/academia/junta";
import Cara from "../../_ui/Cara";
import { Tecla, campo, display, tarjeta } from "../../_ui/Piezas";

export type Manda = (x: { a: string } & Record<string, unknown>) => void;
export const lista = (x: string[]) => new Intl.ListFormat("es-MX").format(x);
export const reloj = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1_000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const opcion = "mi-press w-full rounded-xl border-2 border-white/12 bg-[#12121b] p-4 text-left text-base font-bold leading-snug transition-colors hover:border-[var(--club)] disabled:opacity-45 sm:text-lg";
const elegida = "!border-[var(--club)] !bg-white/[0.08] !opacity-100";
export const nombreDe = (v: VistaJunta, p: Puesto) => v.gente.find((g) => g.p === p)?.nombre ?? "Alguien";
const suyo = (v: VistaJunta, p: Puesto) => (p === v.yo ? "Tú" : nombreDe(v, p));

/** Quién señaló a quién, dicho desde quien lo lee: «Señalaste a Ana», «Te señaló», «Señaló a Beto». */
const senalo = (v: VistaJunta, p: Puesto, a: Puesto | "nadie" | null | undefined) => { const tu = p === v.yo; return !a || a === "nadie" ? `No ${tu ? "señalaste" : "señaló"} a nadie` : a === v.yo ? "Te señaló" : `${tu ? "Señalaste" : "Señaló"} a ${nombreDe(v, a)}`; };

/** Milisegundos desde la última respuesta. Si el reloj está detenido, cero. */
export function useVan(corre: boolean, llego: number): number {
  const [x, setX] = useState({ de: 0, n: 0 });
  useEffect(() => {
    if (!corre) return;
    const f = () => setX({ de: llego, n: Date.now() - llego }), t0 = setTimeout(f, 0), t = setInterval(f, 250);
    return () => { clearTimeout(t0); clearInterval(t); };
  }, [corre, llego]);
  return corre && x.de === llego ? Math.min(Math.max(0, x.n), 12_000) : 0;
}

/** Las caras del equipo para señalar a alguien. */
export function Caritas({ v, color, sin, elegido, elegir, pie }: { v: VistaJunta; color: string; sin?: Puesto; elegido: string | null; elegir: (p: Puesto) => void; pie?: (p: Puesto) => ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 @xl:grid-cols-3">{v.gente.filter((g) => g.p !== sin).map((g) => <button key={g.p} type="button" aria-pressed={elegido === g.p} disabled={elegido !== null} onClick={() => elegir(g.p)} className={`${opcion} flex flex-col items-center gap-2 !p-3 text-center ${elegido === g.p ? elegida : ""}`}>
    <Cara jugador={g.nombre} color={color} className="h-16 w-16 @xl:h-20 @xl:w-20" /><span>{suyo(v, g.p)}</span>{pie?.(g.p)}</button>)}</div>;
}
/** A quién se espera, con nombre: nadie se queda viendo una pantalla sin saber qué pasa. */
export function Esperan({ v, van, texto = "Falta" }: { v: VistaJunta; van: Puesto[]; texto?: string }) {
  const no = v.gente.filter((g) => !van.includes(g.p) && g.p !== v.yo).map((g) => g.nombre);
  return <p role="status" className="mt-4 min-h-6 text-base text-zinc-400">{van.includes(v.yo) && no.length ? `${texto} ${lista(no)}…` : ""}</p>;
}
const Nota = ({ children }: { children: ReactNode }) => <p className="mt-3 text-base leading-relaxed text-zinc-300">{children}</p>;
const Solo = ({ titulo, children }: { titulo: string; children: ReactNode }) => <div className="mt-5 rounded-xl border-l-4 border-[var(--club)] bg-white/[0.05] p-4"><p className="text-sm text-zinc-400">{titulo}</p>{children}</div>;
/** Un dibujo de la caja fuerte: siete renglones de cuatro bits, en espejo. */
function Dibujo({ g, className = "" }: { g: number; className?: string }) {
  const r: ReactNode[] = [];
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if ((g >> (y * 4 + (x < 4 ? x : 6 - x))) & 1) r.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} />);
  return <svg viewBox="0 0 7 7" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true" className={className}>{r}</svg>;
}

type De<K extends VistaJuego["j"]> = { v: VistaJunta; x: Extract<VistaJuego, { j: K }>; van: number; color: string; manda: Manda };

function Infiltrado({ v, x, color, manda }: De<"infiltrado">) {
  const [ver, setVer] = useState(false), mio = x.turno === v.yo;
  if (x.fin) {
    const f = x.fin;
    return <><p className="mt-5 text-lg leading-snug">{x.dos ? (f.raro ? "Eran distintas." : "Era la misma palabra.") : f.raro === v.yo ? <b>La otra palabra la traías tú.</b> : <>La otra palabra la traía <b>{nombreDe(v, f.raro!)}</b>.</>}</p>
      <ul className="mt-4 grid gap-2">{v.gente.map((g) => <li key={g.p} className={`${tarjeta} flex flex-wrap items-center gap-x-3 gap-y-1 p-3 ${g.p === f.raro ? "!border-[#c4a882]" : ""}`}><Cara jugador={g.nombre} color={color} className="h-11 w-11" /><span className="min-w-0 flex-1 basis-32"><b className="block">{suyo(v, g.p)}</b><span className="text-sm text-zinc-400">{x.dos ? `${g.p === v.yo ? "Dijiste" : "Dijo"} que ${f.votos[g.p] === "igual" ? "era la misma" : "eran distintas"}` : senalo(v, g.p, f.votos[g.p] as Puesto)}</span></span><b className="font-pixel ml-auto max-w-full text-right text-lg">{f.dice[g.p]}</b></li>)}</ul></>;
  }
  return <>
    <button type="button" aria-pressed={ver} onClick={() => setVer(!ver)} className="mi-press mt-5 flex min-h-28 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--club)] bg-[#12121b] p-4 text-center"><span className="text-sm text-zinc-400">{ver ? "Toca para taparla" : "Tu palabra. Tócala sin que nadie vea"}</span><span className={`${display} mt-1 text-3xl font-bold`}>{ver ? x.palabra : "• • • •"}</span></button>
    {x.turno ? <>
      <p className={`${display} mt-6 text-2xl font-bold leading-tight`}>{mio ? "Te toca: di tu pista en voz alta" : `Le toca a ${nombreDe(v, x.turno)}`}</p>
      <Nota>{mio ? "Una palabra o una frase corta. Que se entienda, pero sin regalarla." : "Escucha bien: ¿habla de lo mismo que tú?"}</Nota>
      <p className="mt-3 flex gap-1.5" aria-label={`Quedan ${x.quedan} pistas`}>{Array.from({ length: x.quedan }, (_, i) => <span key={i} className={`h-2.5 w-2.5 ${i ? "bg-white/20" : "bg-[var(--club)]"}`} />)}</p>
      {mio && <Tecla className="mt-5 w-full" onClick={() => manda({ a: "juega", pista: true })}>Ya la dije</Tecla>}
    </> : <>
      <p className={`${display} mt-6 text-2xl font-bold leading-tight`}>{x.dos ? "¿Era la misma palabra?" : "¿Quién trae la otra?"}</p>
      <div className="mt-4">{x.dos ? <div className="grid grid-cols-2 gap-3">{([["igual", "La misma"], ["distinta", "Distintas"]] as const).map(([k, t]) => <button key={k} type="button" disabled={x.mio !== null} onClick={() => manda({ a: "juega", voto: k })} className={`${opcion} text-center ${x.mio === k ? elegida : ""}`}>{t}</button>)}</div>
        : <Caritas v={v} color={color} sin={v.yo} elegido={x.mio} elegir={(p) => manda({ a: "juega", voto: p })} />}</div>
      <Esperan v={v} van={x.votaron} />
    </>}</>;
}

function Orden({ v, x, manda }: De<"orden">) {
  const [sel, setSel] = useState<number | null>(null), ya = x.listos.includes(v.yo);
  if (x.fin) return <><p className="mt-5 text-lg">{x.titulo}. Así iba:</p><ol className="mt-3 grid gap-2">{x.fin.map((t, i) => <li key={t} className={`${tarjeta} flex items-center gap-4 p-3 text-base font-bold`}><span className="font-pixel text-lg text-[#c4a882]">{i + 1}</span>{t}</li>)}</ol></>;
  const tocar = (i: number) => { if (sel === null) return setSel(i); setSel(null); if (sel !== i) manda({ a: "juega", cambia: [sel, i] }); };
  return <>
    <p className={`${display} mt-5 text-2xl font-bold leading-tight`}>{x.titulo}</p>
    <Solo titulo="Solo tú sabes esto. Dilo en voz alta"><ul className="mt-1 grid gap-1 text-base font-bold leading-relaxed">{x.reglas.map((r) => <li key={r}>{r}</li>)}{!x.reglas.length && <li>Esta vez no te tocó ninguna regla: organiza a los demás.</li>}</ul></Solo>
    <p className="mt-2 text-sm text-zinc-400">{lista(v.gente.filter((g) => g.p !== v.yo).map((g) => `${g.nombre} sabe ${x.cuantas[g.p] ?? 0}`))}</p>
    <ol className="mt-4 grid gap-2">{x.lista.map((o, i) => <li key={o.i}><button type="button" aria-pressed={sel === i} onClick={() => tocar(i)} className={`${opcion} flex items-center gap-4 !p-3 ${sel === i ? elegida : ""}`}><span className="font-pixel w-5 text-lg text-[#c4a882]">{i + 1}</span>{o.texto}</button></li>)}</ol>
    <p role="status" className="mt-3 min-h-6 text-base text-[#c4a882]">{sel !== null ? "Ahora toca con cuál se cambia." : x.rotas ? `No quedó: ${x.rotas === 1 ? "se rompe una regla" : `se rompen ${x.rotas} reglas`}. ${3 - x.fallas === 1 ? "Les queda un intento." : `Les quedan ${3 - x.fallas} intentos.`}` : "Toca dos para cambiarlos de lugar."}</p>
    <Tecla className="mt-3 w-full" disabled={ya || sel !== null} onClick={() => manda({ a: "juega", asi: true })}>{ya ? `Falta ${lista(v.gente.filter((g) => !x.listos.includes(g.p)).map((g) => g.nombre))}` : "Así va"}</Tecla></>;
}

function Cuanto({ v, x, manda }: De<"cuanto">) {
  const [n, setN] = useState(""), pesos = x.unidad === "$", dice = (y: number) => `${pesos ? "$" : ""}${y.toLocaleString("es-MX")}${pesos ? "" : ` ${x.unidad}`}`, escribio = x.van.includes(v.yo), bien = x.bien.includes(v.yo);
  if (x.fin) { const f = x.fin; return <><p className="font-pixel mt-6 text-4xl">{dice(f.total)}</p><Nota>{f.como}</Nota><p className="mt-5 text-sm text-zinc-400">A ojo habían dicho</p><ul className="mt-2 grid gap-1 text-base">{v.gente.map((g) => <li key={g.p} className="flex justify-between gap-3 border-b border-white/10 pb-1"><span>{suyo(v, g.p)}</span><b className="tabular-nums">{f.ojos[g.p] === undefined ? "—" : dice(f.ojos[g.p]!)}</b></li>)}</ul></>; }
  return <>
    <p className={`${display} mt-5 text-balance text-2xl font-bold leading-tight @xl:text-3xl`}>{x.pregunta}</p>
    {x.ojo ? <Nota>Sin hablar todavía: ¿cuánto crees que es? Aunque no tengas idea.</Nota> : <Solo titulo="Solo tú tienes esto"><ul className="mt-1 grid gap-1 text-base font-bold leading-relaxed">{x.pistas.map((p) => <li key={p}>{p}</li>)}</ul></Solo>}
    {!x.ojo && !bien && x.intento > 0 && !escribio && <p role="status" className="mt-4 text-base text-[#c4a882]">{x.mio !== null ? `${dice(x.mio)} no es. ` : ""}Revisen la cuenta: {3 - x.intento === 1 ? "les queda un intento." : `les quedan ${3 - x.intento} intentos.`}</p>}
    {bien ? <p className="mt-5 text-lg font-bold text-[#00f2ff]">Ya lo tienes. Ayuda a quien falta sin darle el número: explícale cómo.</p>
      : <form key={`${x.ojo}-${x.intento}`} className="mt-5 flex gap-3" onSubmit={(e) => { e.preventDefault(); if (n) manda({ a: "juega", numero: Number(n) }); setN(""); }}>
        <input value={escribio && x.mio !== null ? String(x.mio) : n} disabled={escribio} onChange={(e) => setN(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" autoComplete="off" aria-label={x.ojo ? "Tu cálculo a ojo" : "Resultado"} placeholder={pesos ? "$" : x.unidad} className={`${campo} font-pixel min-w-0 flex-1 text-2xl`} /><Tecla type="submit" disabled={escribio || !n}>Va</Tecla></form>}
    <Esperan v={v} van={[...x.van, ...x.bien]} /></>;
}

const Monedas = ({ n }: { n: number }) => <span aria-hidden="true" className="flex h-6 flex-wrap justify-center gap-[3px]">{Array.from({ length: n }, (_, i) => <span key={i} className="h-2.5 w-2.5 bg-[#e8c15a] shadow-[inset_-2px_-2px_0_#94702f]" />)}</span>;
function Comun({ v, x, color, manda }: De<"comun">) {
  return <>
    {x.tienta && <div className="mi-entra mt-5 rounded-xl border-2 border-dashed border-[#c4a882] bg-[#c4a882]/10 p-4"><p className="text-sm text-[#c4a882]">Solo tú ves esto</p><p className="mt-1 text-base font-bold leading-relaxed">{x.tienta}</p></div>}
    {!x.caja ? <>
      <p className={`${display} mt-5 text-2xl font-bold leading-tight`}>Tienes 10 monedas. ¿Cuántas pones?</p><Nota>Pónganse de acuerdo antes. Lo que escojas no se ve hasta el final del juego.</Nota>
      <div className="mt-4 grid grid-cols-3 gap-3">{[0, 5, 10].map((n) => <button key={n} type="button" disabled={x.mio !== null} aria-pressed={x.mio === n} onClick={() => manda({ a: "juega", pone: n })} className={`${opcion} flex flex-col items-center justify-end gap-3 text-center ${x.mio === n ? elegida : ""}`}><Monedas n={n} /><span className="font-pixel text-2xl">{n}</span></button>)}</div>
      <Esperan v={v} van={x.pusieron} />
    </> : <>
      <p className={`${display} mt-5 text-2xl font-bold leading-tight`}>En la caja hay {x.caja.habia} de {x.caja.maximo}</p><Nota>A cada quien le tocan <b className="text-[#e8c15a]">{x.caja.reparte}</b>. Llevas {x.saldo} guardadas.</Nota>
      {x.senala && !x.fin && <><p className="mt-6 text-lg font-bold">Alguien no puso todo. ¿Quién crees?</p><p className="mt-1 text-sm text-zinc-400">Pregunten antes de señalar.</p>
        <div className="mt-4"><Caritas v={v} color={color} sin={v.yo} elegido={x.miSena} elegir={(p) => manda({ a: "juega", senala: p })} /></div>
        <button type="button" disabled={x.miSena !== null} onClick={() => manda({ a: "juega", senala: "nadie" })} className={`${opcion} mt-3 text-center ${x.miSena === "nadie" ? elegida : ""}`}>No quiero señalar a nadie</button><Esperan v={v} van={x.senalaron} /></>}
      {x.fin && <ul className="mt-5 grid gap-1 text-base">{v.gente.map((g) => <li key={g.p} className="flex justify-between gap-3 border-b border-white/10 pb-1"><span>{suyo(v, g.p)}</span><span className="text-zinc-400">{senalo(v, g.p, x.fin![g.p])}</span></li>)}</ul>}
    </>}</>;
}
/** El final de La caja común: qué puso cada quien, ronda por ronda. */
export function Destape({ v, d }: { v: VistaJunta; d: NonNullable<NonNullable<VistaJunta["juego"]>["destape"]> }) {
  return <><Nota>Lo dorado es cuando a alguien le ofrecieron monedas de más por no poner. Platíquenlo: ¿qué cambió cuando alguien dejó de poner?</Nota>
    <div className="mt-5 overflow-x-auto"><table className="w-full text-center text-base"><thead><tr className="text-sm text-zinc-400"><th scope="col" className="p-2 text-left font-normal">Ronda</th>{v.gente.map((g) => <th key={g.p} scope="col" className="p-2 font-normal">{suyo(v, g.p)}</th>)}</tr></thead>
      <tbody>{d.rondas.map((r, i) => <tr key={i} className="border-t border-white/10"><th scope="row" className="font-pixel p-2 text-left font-normal">{i + 1}</th>{v.gente.map((g) => <td key={g.p} className={`p-2 tabular-nums ${r.tienta === g.p ? "bg-[#c4a882]/25 font-bold text-[#e8c15a]" : r.puso[g.p] === 0 ? "text-zinc-500" : ""}`}>{r.puso[g.p]}</td>)}</tr>)}
        <tr className="border-t-2 border-white/30"><th scope="row" className="p-2 text-left text-sm font-normal text-zinc-400">Se llevó</th>{v.gente.map((g) => <td key={g.p} className="font-pixel p-2 text-lg">{d.saldo[g.p] ?? 0}</td>)}</tr></tbody></table></div></>;
}

function Fuerte({ v, x, manda }: De<"fuerte">) {
  const abro = x.abre === v.yo, luces = <p className="flex items-center gap-2 text-sm text-zinc-400" aria-label={`${x.errores} errores de 3`}>{[0, 1, 2].map((i) => <span key={i} className={`h-4 w-4 border-2 ${i < x.errores ? "border-[#c4a882] bg-[#c4a882]" : "border-white/25"}`} />)}{x.errores ? (x.errores === 1 ? "Un error" : `${x.errores} errores`) : "Sin errores"}</p>;
  if (x.fin) return <><Nota>Iban así:</Nota><div className="mt-4 flex flex-wrap gap-3">{x.fin.map((g) => <Dibujo key={g} g={g} className="h-16 w-16 text-[#c4a882]" />)}</div></>;
  return <>
    <p className={`${display} mt-5 text-2xl font-bold leading-tight`}>{abro ? "Tú abres la caja" : `${nombreDe(v, x.abre)} abre la caja`}</p>
    <Nota>{abro ? "Describe tus dibujos en voz alta. Alguien tiene la columna donde salen todos." : "Pídele que describa sus dibujos. Busca la columna que los tiene todos y dile el orden, de arriba a abajo."}</Nota>
    <div className="mt-4">{luces}</div>
    {x.botones && <div className="mx-auto mt-5 grid max-w-[17rem] grid-cols-2 gap-4 @xl:max-w-sm">{x.botones.map((g) => { const i = x.hechos.indexOf(g); return <button key={g} type="button" disabled={i >= 0} aria-label={i >= 0 ? `Botón ${i + 1}, ya apretado` : "Botón con un dibujo"} onClick={() => manda({ a: "juega", aprieta: g })} className={`mi-tecla ${i >= 0 ? "mi-tecla--papel !opacity-100" : "mi-tecla--noche"} flex aspect-square items-center justify-center rounded-2xl p-4 @xl:p-6`}><Dibujo g={g} className="h-full w-full" /></button>; })}</div>}
    {x.columnas && <><div className="mt-5 flex justify-center gap-4 @xl:gap-8">{x.columnas.map((c, i) => <ol key={i} className={`${tarjeta} grid gap-3 p-3 @xl:p-4`} aria-label={`Columna ${i + 1}`}>{c.map((g) => <li key={g}><Dibujo g={g} className="h-14 w-14 @xl:h-16 @xl:w-16" /></li>)}</ol>)}</div>
      <p role="status" className="mt-4 text-center text-base text-zinc-300">Van {x.van} de {x.de}.{v.gente.length === 2 ? " Es una de tus columnas." : " La buena puede ser tuya o de alguien más."}</p></>}</>;
}

function Retrato({ v, x, van, color, manda }: De<"retrato">) {
  const t = (v.juego?.t ?? 0) + van, veo = t < x.ve, testigo = x.testigo === v.yo, quien = nombreDe(v, x.testigo);
  if (x.fin) { const f = x.fin; return <div className="mt-5 grid grid-cols-3 gap-3">{x.rueda!.map((r, i) => <div key={i} className={`rounded-xl border-2 p-2 text-center ${i === f.era ? "border-[#00f2ff]" : "border-transparent opacity-60"}`}><Cara rostro={r} color={color} className="mx-auto aspect-square w-full" /><p className="mt-1 min-h-5 text-xs leading-tight">{lista(v.gente.filter((g) => f.votos[g.p] === i).map((g) => suyo(v, g.p)))}</p></div>)}</div>; }
  if (testigo) return veo && x.cara ? <><p className={`${display} mt-5 text-2xl font-bold`}>Apréndetela. Se va en {Math.ceil((x.ve - t) / 1_000)}</p><Cara rostro={x.cara} color={color} className="mx-auto mt-5 h-64 w-64" /></>
    : <><p className={`${display} mt-5 text-2xl font-bold leading-tight`}>Ya se fue. Descríbela</p><Nota>Pelo, barba, lentes, ropa. Si no te acuerdas de algo, dilo: es peor inventar.</Nota><Esperan v={v} van={[v.yo, ...x.eligieron]} texto="Todavía escoge" /></>;
  return !x.rueda || veo ? <><p className={`${display} mt-5 text-2xl font-bold leading-tight`}>{quien} está viendo una cara</p><Nota>Piensa qué le vas a preguntar en cuanto se borre.</Nota></>
    : <><p className={`${display} mt-5 text-2xl font-bold leading-tight`}>¿Cuál es? Pregúntale a {quien}</p>{v.gente.length > 2 && <Nota>Todos tienen que escoger la misma. Pónganse de acuerdo antes de tocar.</Nota>}
      <div className="mt-4 grid grid-cols-3 gap-3">{x.rueda.map((r, i) => <button key={i} type="button" aria-label={`Cara ${i + 1}`} aria-pressed={x.mio === i} disabled={x.mio !== null} onClick={() => manda({ a: "juega", elige: i })} className={`mi-press relative rounded-xl border-2 p-2 ${x.mio === i ? "border-[var(--club)]" : "border-white/12 disabled:opacity-40"}`}><Cara rostro={r} color={color} className="aspect-square w-full" /><span className="font-pixel absolute left-3 top-3 bg-[#050508] px-1.5 text-sm">{i + 1}</span></button>)}</div>
      <Esperan v={v} van={[x.testigo, ...x.eligieron]} /></>;
}

const QUEDO: Record<VistaJuego["j"], [string, string]> = {
  infiltrado: ["Le atinaron", "Se les fue"], orden: ["Quedó en orden", "No salió"], cuanto: ["Les salió la cuenta", "Faltó alguien"],
  comun: ["La caja creció", "La caja se quedó corta"], fuerte: ["Se abrió", "Se quedó cerrada"], retrato: ["Es esa cara", "No era esa"],
};
/** La ronda en curso, o cómo quedó. */
export function Ronda({ v, van, color, manda }: { v: VistaJunta; van: number; color: string; manda: Manda }) {
  const j = v.juego!, x = j.ver!, p = { v, van, color, manda }, quedan = j.limite !== null && j.gano === null ? j.limite - j.t - van : null;
  return <>
    {j.gano !== null ? <p role="status" className={`mi-pop ${display} mt-2 block text-3xl font-bold @xl:text-4xl ${j.gano ? "text-[#00f2ff]" : "text-[#c4a882]"}`}>{QUEDO[x.j][j.gano ? 0 : 1]}</p>
      : quedan !== null && (j.limite! < 200_000 || quedan < 90_000) && <p className={`font-pixel mt-2 text-2xl tabular-nums ${quedan < 20_000 ? "text-[#c4a882]" : ""}`} aria-hidden="true">{reloj(quedan)}</p>}
    {x.j === "infiltrado" ? <Infiltrado {...p} x={x} /> : x.j === "orden" ? <Orden {...p} x={x} /> : x.j === "cuanto" ? <Cuanto {...p} x={x} /> : x.j === "comun" ? <Comun {...p} x={x} /> : x.j === "fuerte" ? <Fuerte {...p} x={x} /> : <Retrato {...p} x={x} />}
    {j.gano === null && <details className="mt-8 text-sm text-zinc-400"><summary className="min-h-11 cursor-pointer py-3">¿Cómo era?</summary><ol className="grid list-decimal gap-1 pl-5 leading-relaxed">{j.regla.map((r) => <li key={r}>{r}</li>)}</ol></details>}</>;
}
