"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { nombreDia } from "@/lib/academia/dias";
import type { Puesto } from "@/lib/academia/futbol";
import type { Accion, Vista } from "@/lib/academia/semana";
import Cara from "../../_ui/Cara";
import Dibujo from "../../_ui/Dibujo";
import { Rotulo, Tecla, display, tarjeta } from "../../_ui/Piezas";
import { elegida, opcion } from "./PiezasJuego";
import PedirFirma, { type Firmas } from "./PedirFirma";

type Red = NonNullable<Vista["tiki"]>;
type Suyo = Red["suyos"][number];
type Toma = { de: string; dice: string; dibujo: string; atras?: string; mueve: string };
type Hacer = (x: Accion) => Promise<boolean>;

const miles = (n: number) => n.toLocaleString("es-MX"), FONDOS = ["#4a1d5e", "#0d4a4c", "#6b2f14", "#1d3570", "#5e1d36", "#2f5220", "#5a4a10", "#33336b"];
const huella = (x: string) => [...x].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Un video: un dibujo que se mueve y su letrero. No hay archivos ni nada grabado. */
function Pantalla({ x, color, className = "", chica }: { x: Toma; color: string; className?: string; chica?: boolean }) {
  const cara = /^cara:(.+)$/.exec(x.dibujo)?.[1];
  return <div className={`relative isolate overflow-hidden ${className}`} style={{ background: `radial-gradient(circle at 50% 62%, ${FONDOS[huella(x.de) % FONDOS.length]}, #0b0b12 125%)` }}>
    <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[12%] bg-black/30" />
    {x.atras && <><Dibujo id={x.atras} className="absolute -left-[14%] bottom-0 h-4/5" /><Dibujo id={x.atras} className="absolute -right-[14%] bottom-0 h-4/5 -scale-x-100" /></>}
    <div className={`absolute inset-x-[12%] bottom-[7%] ${chica ? "top-[10%]" : "top-[36%]"}`}><span className={`tk tk-${x.mueve} block h-full w-full`}>{cara ? <Cara de={cara} color={color} className="h-full w-full !bg-transparent" /> : <Dibujo id={x.dibujo} className="h-full w-full" />}</span></div>
    {!chica && <p className={`${display} absolute inset-x-3 top-4 text-balance text-center text-2xl font-bold leading-[1.45] sm:text-[1.7rem]`}><span className="rounded-md bg-[#f6f3ec] box-decoration-clone px-2 py-0.5 text-[#0d0d14]">{x.dice}</span></p>}
  </div>;
}
const Comentarios = ({ x }: { x: readonly string[] }) => <ul className="grid gap-1.5 text-sm leading-snug">{x.map((c) => { const [, de, dice] = /^([^:]+): ([\s\S]*)$/.exec(c) ?? ["", "", c]; return <li key={c}><b className="text-[#c4a882] [overflow-wrap:anywhere]">{de}</b> {dice}</li>; })}</ul>;
/** El nombre de una cuenta solo se parte en sus puntos. */
const Cuenta = ({ de }: { de: string }) => <>@{de.split(".").map((t, i) => <span key={i}>{i > 0 && <><wbr />.</>}{t}</span>)}</>;
const Corazon = ({ lleno }: { lleno: boolean }) => <svg viewBox="0 0 9 8" shapeRendering="crispEdges" aria-hidden="true" className="h-6 w-7"><path d="M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1z" fill={lleno ? "#ff4d5e" : "#4a4a5c"} /></svg>;

/** Lo que sigue: otra tanda cuesta una hora, y al final se acaba de verdad. */
function Sigue({ v, r, hacer, subir }: { v: Vista; r: Red; hacer: Hacer; subir: (() => void) | null }) {
  const casa = v.yo.lugar === "casa", primera = r.siguen === 3;
  return <article className="grid h-full snap-start content-center gap-4 rounded-2xl border-2 border-dashed border-white/15 bg-[#0b0b12] p-6 text-center">
    {r.siguen ? <><p className={`${display} text-3xl font-bold leading-tight`}>{primera ? "Tres videos" : "¿Otros dos?"}</p>
      <p className="mx-auto max-w-sm text-base leading-relaxed text-zinc-300">{r.trabajo ? "Verlos es parte de tu trabajo: así sabes de qué está hablando la gente." : casa ? "Desde tu casa nadie te ve. La hora se va igual." : primera ? "Se va una hora. Don Rubén anda por ahí y ve todas las pantallas." : "Se va otra hora. Y Don Rubén sigue ahí."}</p>
      <Tecla className="mx-auto w-full max-w-sm" disabled={v.yo.horas < r.horas} onClick={() => hacer({ a: "ve" })}>{v.yo.horas < r.horas ? "Ya no te quedan horas" : "Verlos · 1 hora"}</Tecla>
      {!r.trabajo && <p className="text-sm text-zinc-500">Cuando entregues tu día los ves gratis.</p>}</>
      : <><p className={`${display} text-3xl font-bold leading-tight`}>Se acabó</p><p className="mx-auto max-w-sm text-base leading-relaxed text-zinc-300">Aquí los videos sí se acaban. Mañana hay otros cinco.</p>{subir && <Tecla tono="noche" className="mx-auto w-full max-w-sm" onClick={subir}>Subir el tuyo</Tecla>}</>}
  </article>;
}

function ParaTi({ v, r, hacer, subir }: { v: Vista; r: Red; hacer: Hacer; subir: (() => void) | null }) {
  const caja = useRef<HTMLDivElement>(null), [gustan, setGustan] = useState<string[]>([]), hay = r.videos.length, habia = useRef(hay);
  // Al pagar otra tanda, el navegador se queda en la tarjeta de «¿Otros dos?»: se le lleva al primero de los nuevos.
  useEffect(() => { const de = habia.current; habia.current = hay; if (hay > de) caja.current?.scrollTo({ top: de * caja.current.clientHeight, behavior: "instant" }); }, [hay]);
  const baja = () => caja.current?.scrollBy({ top: caja.current.clientHeight, behavior: "smooth" });
  return <div ref={caja} tabIndex={0} aria-label="Videos de hoy" className="h-[clamp(24rem,calc(100dvh-20rem),40rem)] snap-y snap-mandatory overflow-y-auto rounded-2xl outline-none [overflow-anchor:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    {r.videos.map((x, i) => { const si = gustan.includes(x.de + x.dice), n = 40 + (huella(x.dice) % 4_900) + (si ? 1 : 0); return <article key={x.de + x.dice} aria-label={`Video ${i + 1} de ${x.de}`} className="grid h-full snap-start grid-rows-[1fr_auto] overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b12] sm:grid-cols-[1fr_16rem] sm:grid-rows-1">
      <Pantalla x={x} color={v.club.color} className="min-h-0" />
      <div className="flex min-h-0 flex-col gap-2 overflow-y-auto p-4 sm:gap-4">
        <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><p className="break-words text-base font-bold leading-tight"><Cuenta de={x.de} /></p><p className="mt-1 text-sm leading-snug text-zinc-300 sm:text-base">{x.texto}</p></div>
          <button type="button" aria-pressed={si} aria-label="Me gusta" onClick={() => setGustan(si ? gustan.filter((g) => g !== x.de + x.dice) : [...gustan, x.de + x.dice])} className="mi-press grid min-h-11 min-w-11 shrink-0 justify-items-center text-xs tabular-nums text-zinc-400"><span key={String(si)} className={si ? "mi-pop" : ""}><Corazon lleno={si} /></span>{miles(n)}</button></div>
        <Comentarios x={x.coments} />
        <button type="button" onClick={baja} className="mt-auto min-h-11 text-left text-sm font-bold text-[var(--club)]">{i + 1 < r.videos.length ? "Siguiente ↓" : r.siguen ? "¿Hay más? ↓" : "Ya casi acabas ↓"}</button>
      </div></article>; })}
    <Sigue v={v} r={r} hacer={hacer} subir={subir} />
  </div>;
}

/** Los videos que subió el equipo. Se usa en la pestaña y en la noche. */
export function Suyos({ x, color, final, darle }: { x: Suyo[]; color: string; final?: boolean; darle?: (id: string) => void }) {
  return <ul className="grid gap-4">{x.map((p) => <li key={p.id} className={`${tarjeta} flex gap-4 overflow-hidden`}>
    <Pantalla x={{ ...p, de: p.id }} color={color} chica className="w-28 shrink-0 self-stretch sm:w-36" />
    <div className="min-w-0 flex-1 py-4 pr-4"><p className="text-sm text-zinc-400">{final ? `${nombreDia(p.dia)} · ` : p.hoy ? "" : "Ayer · "}{p.con ? `${p.de} y ${p.con}` : p.de}</p><p className="mt-1 text-base font-bold leading-snug">{p.dice}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1"><p className="text-sm text-zinc-400"><span key={p.vistas} className="mi-pop font-pixel text-lg tabular-nums text-[#f6f3ec]">{miles(p.vistas)}</span> {p.listo ? "vistas" : "vistas hasta ahorita"}</p>
        {p.mio || p.listo || !darle || p.leDi ? (p.corazones > 0 || p.leDi) && <p className="flex items-center gap-2 text-sm text-zinc-300"><Corazon lleno />{p.corazones}</p> : <button type="button" onClick={() => darle(p.id)} className="mi-press flex min-h-11 items-center gap-2 rounded-lg border-2 border-white/15 px-3 text-sm font-bold"><Corazon lleno={false} />Darle corazón</button>}</div>
      {p.coments && <div className="mt-3 border-t border-white/10 pt-3"><Comentarios x={p.coments} /></div>}</div></li>)}</ul>;
}

function NuestraCuenta({ v, r, hacer, subir }: { v: Vista; r: Red; hacer: Hacer; subir: (() => void) | null }) {
  return <div><div className="flex items-center gap-4"><span className="grid h-20 w-20 shrink-0 place-items-center rounded-full border-2 border-[var(--club)] bg-[#12121b]"><Dibujo id={v.cuadro?.dibujo} className="h-11 w-11" /></span><div className="min-w-0"><p className="break-words text-lg font-bold leading-tight"><Cuenta de={r.cuenta} /></p><p className="mt-1 text-base text-zinc-400"><b className="font-pixel text-xl tabular-nums text-[#f6f3ec]">{miles(r.seguidores)}</b> seguidores</p></div></div>
    {subir && <Tecla className="mt-5 w-full" onClick={subir}>Subir un video</Tecla>}
    {r.suyos.length > 0 ? <><p className="mb-4 mt-6 text-base leading-relaxed text-zinc-300">Cada corazón del equipo lo lleva a más gente. En la noche se sabe cómo le fue a cada uno.</p><Suyos x={r.suyos} color={v.club.color} darle={(id) => void hacer({ a: "gusta", id })} /></> : <p className="mt-6 text-base leading-relaxed text-zinc-300">Todavía no hay nada. La gente no compra lo que no conoce.</p>}</div>;
}

/** Lo que aparece abajo de lo que se acaba de tocar se trae a la vista, una sola vez. */
const aLaVista = (n: HTMLElement | null) => n?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
function Subir({ v, r, hacer, firmas, ya }: { v: Vista; r: Red; hacer: Hacer; firmas: Firmas; ya: () => void }) {
  const [que, setQue] = useState<number | null>(null), [i, setI] = useState<number | null>(null), [con, setCon] = useState<Puesto | null>(null);
  const a = r.arma!, tipo = que === null ? null : a.opciones[que], aqui = v.yo.lugar === "oficina" ? v.equipo.filter((q) => q.apodo && q.lugar === "oficina") : [], sin = v.yo.horas < r.horas;
  const manda = async (x: { con?: Puesto; codigo?: string } = {}) => { const s = await hacer({ a: "publica", que: tipo!.que, i: i!, ...x }); if (s) ya(); return s; };
  if (sin) return <p className="text-lg leading-relaxed text-zinc-300">Subir uno cuesta una hora y ya no te quedan. Mañana puedes.</p>;
  return <div className="grid gap-8">
    <section><h2 className={`${display} text-2xl font-bold leading-tight`}>¿De qué es el video?</h2><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{a.opciones.map((o, k) => <button key={o.que} type="button" aria-pressed={que === k} onClick={() => { setQue(k); setI(null); setCon(null); }} className={`${opcion} !p-3 !text-base ${que === k ? elegida : ""}`}>{o.nombre}</button>)}</div></section>
    {tipo && <section ref={aLaVista} className="mi-entra scroll-mb-40"><h2 className={`${display} text-2xl font-bold leading-tight`}>¿Qué dice?</h2><div className="mt-4 grid gap-3">{tipo.textos.map((t, k) => <button key={t} type="button" aria-pressed={i === k} onClick={() => setI(k)} className={`${opcion} ${i === k ? elegida : ""}`}>{t}</button>)}</div></section>}
    {tipo && i !== null && <section ref={aLaVista} className="mi-entra scroll-mb-40"><h2 className={`${display} text-2xl font-bold leading-tight`}>¿Quién sale?</h2>
      <Tecla className="mt-4 w-full" onClick={() => void manda()}>Solo yo · 1 hora</Tecla>
      {aqui.length > 0 && <><p className="mt-6 text-base leading-relaxed text-zinc-300">Entre dos lo ve más gente. Escoge con quién:</p><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{aqui.map((q) => <button key={q.puesto} type="button" aria-pressed={con === q.puesto} onClick={() => setCon(con === q.puesto ? null : q.puesto)} className={`${opcion} flex flex-col items-center gap-2 !p-3 text-center !text-base ${con === q.puesto ? elegida : ""}`}><Cara jugador={q.apodo} color={v.club.color} className="h-14 w-14" />{q.apodo}</button>)}</div></>}
      {con && <div ref={aLaVista} className="mi-entra mt-5 scroll-mb-40 rounded-xl border-l-4 border-[var(--club)] bg-white/[0.05] p-4"><Rotulo>Háganlo de verdad</Rotulo><p className={`${display} mt-2 text-xl font-bold leading-snug`}>{a.reto}</p><p className="mt-2 text-base text-zinc-300">Nadie los graba. Cuando acaben, pídele sus cuatro números.</p>
        <PedirFirma de={con} nombre={aqui.find((q) => q.puesto === con)?.apodo ?? ""} firmas={firmas} boton="Ya lo hicimos" enviar={(codigo) => manda({ con, codigo })} /></div>}</section>}
  </div>;
}

const PARTES = [["ti", "Para ti"], ["cuenta", "Nuestra cuenta"], ["subir", "Subir"]] as const;
/** Tiki Taka: la red de videos de la partida. */
export default function Tiki({ v, r, hacer, firmas }: { v: Vista; r: Red; hacer: Hacer; firmas: Firmas }) {
  const [ver, setVer] = useState<(typeof PARTES)[number][0]>("ti"), subir = r.arma ? () => { setVer("subir"); scrollTo({ top: 0 }); } : null, parte: Record<typeof ver, ReactNode> = {
    ti: <ParaTi v={v} r={r} hacer={hacer} subir={subir} />, cuenta: <NuestraCuenta v={v} r={r} hacer={hacer} subir={subir} />,
    subir: r.arma ? <Subir v={v} r={r} hacer={hacer} firmas={firmas} ya={() => { setVer("cuenta"); scrollTo({ top: 0 }); }} /> : null };
  const abre = ver === "subir" && !r.arma ? "cuenta" : ver;
  return <div><div role="group" aria-label="Tiki Taka" className="mb-5 flex gap-2 text-sm sm:text-base">{PARTES.filter(([k]) => k !== "subir" || r.arma).map(([k, n]) => <button key={k} type="button" aria-pressed={abre === k} onClick={() => setVer(k)} className={`mi-press min-h-11 flex-1 rounded-full border-2 px-2 font-bold leading-tight ${abre === k ? "border-[var(--club)] bg-[var(--club)] text-[#050508]" : "border-white/15 text-zinc-300"}`}>{n}</button>)}</div>
    {parte[abre]}<Mueven /></div>;
}
/** Cómo se mueve cada video. Quien pidió menos movimiento los ve quietos. */
export const Mueven = () => <style>{`@keyframes tk-salta{0%,100%{transform:translateY(0) scale(1.04,.96)}45%{transform:translateY(-16%) scale(.98,1.03)}}@keyframes tk-gira{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(10deg)}}@keyframes tk-zoom{0%,100%{transform:scale(.82)}50%{transform:scale(1.06)}}@keyframes tk-tiembla{0%,100%{transform:none}20%{transform:translate(-3%,1%) rotate(-2deg)}40%{transform:translate(3%,-1%) rotate(2deg)}60%{transform:translate(-2%,-1%)}80%{transform:translate(2%,1%)}}@keyframes tk-pasa{0%{transform:translateX(-95%)}100%{transform:translateX(95%)}}@media (prefers-reduced-motion:no-preference){.tk-salta{animation:tk-salta .9s ease-in-out infinite}.tk-gira{animation:tk-gira 1.6s ease-in-out infinite}.tk-zoom{animation:tk-zoom 3.2s ease-in-out infinite}.tk-tiembla{animation:tk-tiembla .35s linear infinite}.tk-pasa{animation:tk-pasa 3.6s linear infinite}}`}</style>;
