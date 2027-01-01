"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import Cara from "@/app/academia/_ui/Cara";
import { Rotulo, Tecla, display } from "@/app/academia/_ui/Piezas";
import { CRITERIO } from "@/lib/academia/niveles";
import { MOMENTOS } from "@/lib/criterio/caso";
import { APORTES, CABEN, LISTA_APORTES } from "@/lib/criterio/comun";
import type { VistaModera } from "@/lib/criterio/sesion";
import HojaCriterio from "../../_ui/HojaCriterio";
import { Cuadro } from "../../_ui/Mil";
import { cifra, Texto, lista, mmss, useReloj, type Mandar } from "../../_ui/Piezas";
import { Eligieron } from "../Debate";
import Evalua from "./Evalua";

type Resp = { version?: number; vista?: VistaModera; error?: string; igual?: true };
type Persona = VistaModera["gente"][number];
/** Por dónde va cada quien, en palabras. */
const PASO: Record<string, string> = {
  espera: "Ya entró", papeles: "Lee los papeles", sabes: "Ve qué tan firme es cada cosa", llamadas: "Hace sus llamadas", decide: "Decide", debate: "Debate", nuevos: "Lee lo nuevo", otra: "Decide otra vez", ajustes: "Decide lo demás", plan: "Hace su plan", correo: "Escribe el correo",
  cree: "Lee los correos de los demás", mil: "Ve los mil futuros", piensa: "Piensa qué haría distinto", nuevo: "Resuelve el problema nuevo", listo: "Terminó", hoja: "Lee su hoja",
};
const h2 = `${display} text-balance text-2xl font-bold leading-tight sm:text-3xl`;

/** El código y el QR, para que entren todos. */
function Invita({ codigo }: { codigo: string }) {
  const [qr, setQr] = useState(""), [copiado, setCopiado] = useState(false), liga = typeof location === "undefined" ? "" : `${location.origin}/academia/criterio/${codigo}`;
  useEffect(() => { let vivo = true; void QRCode.toDataURL(liga, { margin: 1, width: 560 }).then((x) => { if (vivo) setQr(x); }).catch(() => {}); return () => { vivo = false; }; }, [liga]);
  return <div className="flex flex-wrap items-center gap-6">{qr && <img src={qr} alt="Código para entrar a la sesión" className="h-56 w-56 sm:h-64 sm:w-64" />}<div><p className="text-lg">Que lo escaneen o abran este enlace:</p><p className="font-pixel mt-2 text-3xl tracking-widest">{codigo}</p><p className="mt-1 break-all text-base text-zinc-400">{liga.replace(/^https?:\/\//, "")}</p><Texto className="mt-2 !text-[#00f2ff]" onClick={() => { void navigator.clipboard?.writeText(liga).then(() => setCopiado(true)).catch(() => {}); }}>{copiado ? "Enlace copiado" : "Copiar enlace"}</Texto></div></div>;
}

/** Una persona: por dónde va y lo que se le anota con un toque. */
function Tarjeta({ p, v, mandar, ver, evaluar }: { p: Persona; v: VistaModera; mandar: Mandar; ver: () => void; evaluar: () => void }) {
  const [menu, setMenu] = useState<"" | "abierto" | "quitar">(""), debatido = MOMENTOS.indexOf(v.momento) >= 2, cerradas = p.evaluaciones.filter((e) => e.cerrada).length;
  return <li className="border-t border-white/15 pt-4"><div className="flex items-center gap-3"><Cara jugador={p.nombre} color="#00f2ff" className={`h-14 w-14 border-2 ${p.paso === "listo" ? "border-[#00f2ff]" : "border-white/15"}`} /><div className="min-w-0 flex-1"><p className="truncate text-lg font-bold leading-tight">{p.nombre}</p><p className={`text-base leading-snug ${p.paso === "listo" ? "text-[#00f2ff]" : "text-zinc-400"}`}>{p.dentro ? PASO[p.paso] : "Se soltó su lugar: falta que entre de nuevo"}</p></div><button type="button" aria-expanded={!!menu} onClick={() => setMenu(menu ? "" : "abierto")} className="min-h-11 px-2 text-base text-zinc-400 underline underline-offset-4">Más</button></div>
    {menu && <div className="mi-entra mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg bg-white/[0.06] px-4 py-2">{menu === "abierto" ? <><Texto onClick={ver}>Ver lo que lleva</Texto>{p.dentro && <Texto onClick={() => { setMenu(""); void mandar({ a: "soltar", quien: p.id }); }}>Va a entrar desde otro aparato</Texto>}<Texto onClick={() => setMenu("quitar")}>Quitar</Texto></> : <><p className="w-full text-base">Se borra todo lo que hizo {p.nombre}. No se puede deshacer.</p><Texto className="!text-[#ff8a95]" onClick={() => { setMenu(""); void mandar({ a: "quitar", quien: p.id }); }}>Sí, quitar y borrar</Texto><Texto onClick={() => setMenu("")}>No</Texto></>}</div>}
    {debatido && v.momento !== "cierre" && <ul className="mt-3 grid grid-cols-2 gap-2">{LISTA_APORTES.map((k) => <li key={k} className="flex"><button type="button" onClick={() => void mandar({ a: "aporte", quien: p.id, que: k })} className={`mi-press flex min-h-12 flex-1 items-center justify-between gap-2 rounded-lg border-2 px-3 py-1.5 text-left text-sm leading-tight ${p.aportes[k] ? "border-[#00f2ff] bg-[#00f2ff]/10" : "border-white/15 hover:border-white/40"}`}><span>{APORTES[k]}</span>{p.aportes[k] > 0 && <b key={p.aportes[k]} className="mi-pop text-lg tabular-nums">{p.aportes[k]}</b>}</button>{p.aportes[k] > 0 && <button type="button" aria-label={`Quitar una vez «${APORTES[k]}» a ${p.nombre}`} onClick={() => void mandar({ a: "aporte", quien: p.id, que: k, quita: true })} className="w-9 text-xl text-zinc-400 hover:text-white">−</button>}</li>)}</ul>}
    {v.momento === "cierre" && <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2"><Tecla tono={cerradas ? "noche" : ""} onClick={evaluar}>{cerradas > 1 ? "Ver su evaluación" : `Evaluar a ${p.nombre}`}</Tecla><p className="text-base text-zinc-400">{cerradas === 0 ? "Nadie ha cerrado una evaluación" : cerradas === 1 ? "Va una evaluación de dos" : "Ya están las dos"}</p></div>}</li>;
}

/** Lo que trae cada momento, aparte del guion. */
function Herramientas({ v, mandar }: { v: VistaModera; mandar: Mandar }) {
  const d = v.debate, una = v.gente.length === 1, escogidas = new Set(d?.eligieron.filter((o) => o.quienes.length).map((o) => o.id));
  return <>{v.momento === "debate" && d && <><section className="mt-12"><h2 className={h2}>Quién le toca a quién</h2><ul className="mt-3 grid gap-1 text-lg leading-relaxed">{d.parejas.map((g) => <li key={g.join()}>{g.length > 1 ? lista(g) : `${g[0]}, contigo`}</li>)}</ul>{d.defiende && <p className="mt-3 border-l-4 border-[#c4a882] pl-4 text-base leading-relaxed">El grupo escogió lo mismo, así que a {d.defiende.nombre} le toca defender «{d.defiende.opcion}».</p>}</section>
    <section className="mt-12"><h2 className={h2}>Qué escogió cada quien</h2><Eligieron de={d.eligieron} /></section>
    <section className="mt-12"><h2 className={h2}>{una ? "Con qué llevarle la contraria" : "Lo que se les puede reclamar"}</h2><p className="mt-1 text-base text-zinc-400">Solo lo ves tú.{!una && " Úsalo si nadie lleva la contraria."}</p>{[...d.objeciones].sort((a, b) => Number(escogidas.has(b.id)) - Number(escogidas.has(a.id))).map((o) => <details key={o.id} open={escogidas.has(o.id)} className="mt-4 border-l-4 border-white/15 pl-4"><summary className="min-h-9 cursor-pointer text-lg font-bold leading-snug">{o.nombre}</summary><ul className="mt-2 grid gap-2 text-base leading-relaxed">{o.dice.map((t) => <li key={t}>{t}</li>)}</ul></details>)}</section>
    {d.nadie.length > 0 && <section className="mt-12"><h2 className={h2}>{una ? "Lo que no preguntó" : "Lo que nadie preguntó"}</h2><p className="mt-1 text-base text-zinc-400">Puedes contarlo al final, para que {una ? "vea qué le faltó" : "vean qué les faltó"}.</p><ul className="mt-4 grid gap-4">{d.nadie.map((l) => <li key={l.id} className="border-l-4 border-white/15 pl-4 text-base leading-relaxed"><span className="text-zinc-400"><b className="text-[#f6f3ec]">{l.a}</b>, {l.cargo}. {l.pregunta}</span><span className="block">«{l.contesta}»</span></li>)}</ul></section>}</>}
    {v.momento === "futuros" && v.calcula && <section className="mt-12"><h2 className={h2}>{una ? "Un futuro al azar" : "La misma suerte para el grupo"}</h2><p className="mt-1 max-w-2xl text-base leading-relaxed text-zinc-300">{una ? "Sale en su pantalla, con lo que decidió." : "Saca un futuro al azar. Sale en la pantalla de cada quien, con lo que decidió."}</p><Tecla className="mt-4" tono={v.numero === null ? "" : "noche"} onClick={() => void mandar({ a: "numero" })}>{v.numero === null ? "Sacar un futuro" : "Sacar otro"}</Tecla>
      {v.numero !== null && <div key={v.numero} className="mi-entra mt-6"><p className={`${display} text-3xl font-bold`}>Futuro {cifra(v.numero + 1)}</p>{v.mismos.length ? <ul className="mt-4 grid gap-5">{v.mismos.map((g) => <li key={g.id} className="flex gap-3"><Cuadro como={g.como} className="mt-1.5 h-5 w-5" /><div><p className="text-lg font-bold leading-snug">{g.nombre}: {g.opcion}</p><p className="mt-1 text-base leading-relaxed text-zinc-300">{g.dice.join(" ")}</p></div></li>)}</ul> : <p className="mt-2 text-base text-zinc-400">Nadie alcanzó a terminar su plan.</p>}</div>}</section>}
    {v.momento === "futuros" && v.nuevo && <section className="mt-12"><h2 className={h2}>El problema nuevo: «{v.nuevo.titulo}»</h2><p className="mt-1 text-base text-zinc-400">En qué vale la pena fijarse. {una ? "No se lo digas antes de que conteste." : "No se los digas antes de que contesten."}</p><ul className="mt-3 grid gap-2 text-base leading-relaxed">{v.nuevo.fijate.map((t) => <li key={t} className="border-l-4 border-white/15 pl-4">{t}</li>)}</ul></section>}</>;
}

const faltan = (v: VistaModera) => (v.momento === "sala" || v.momento === "cierre" ? [] : v.gente.filter((p) => p.paso !== "listo").map((p) => p.nombre));
/** Abrir el momento que sigue. Si alguien no ha terminado, se pregunta con nombres; antes se vuelve a leer, por si acaba de terminar. */
function Avanza({ v, mandar, fresca, t }: { v: VistaModera; mandar: Mandar; fresca: () => Promise<VistaModera | undefined>; t: number }) {
  const [seguro, setSeguro] = useState(""), i = v.momentos.findIndex((m) => m.id === v.momento), sigue = v.momentos[i + 1], antes = v.momentos[i - 1], quedan = faltan(v), van = Math.max(0, Math.floor((t - v.desde) / 60_000)), ultimo = v.ultimo !== null && v.ultimo > t ? v.ultimo - t : 0, pregunta = seguro === v.momento && quedan.length > 0;
  const abre = (m: string) => { setSeguro(""); scrollTo({ top: 0, behavior: "instant" }); void mandar({ a: "momento", m }); };
  return <div className="mt-5"><p className="text-base text-zinc-300">{v.momento === "sala" ? `Van ${v.gente.length} de ${CABEN}.` : `${van === 1 ? "Va 1 minuto" : `Van ${van} minutos`} de ${v.guion.minutos}.`}{ultimo > 0 && <b className="ml-2 text-[#c4a882]">Último minuto {mmss(ultimo)}</b>}</p>{pregunta && <p role="alert" className="mi-entra mt-3 text-lg font-bold text-[#c4a882]">{quedan.length > 1 ? "Faltan" : "Falta"} {lista(quedan)}. Lo que no {quedan.length > 1 ? "hayan" : "haya"} mandado se pierde.</p>}
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">{sigue && <Tecla disabled={v.momento === "sala" && !v.gente.length} onClick={async () => { if (!pregunta && quedan.length && faltan((await fresca()) ?? v).length) setSeguro(v.momento); else abre(sigue.id); }}>{pregunta ? `Sí, abrir «${sigue.nombre}»` : `Abrir «${sigue.nombre}»`}</Tecla>}{quedan.length > 0 && !ultimo && <Tecla tono="noche" onClick={() => void mandar({ a: "minuto" })}>Queda un minuto</Tecla>}{antes && <Texto onClick={() => abre(antes.id)}>Regresar a «{antes.nombre}»</Texto>}</div></div>;
}

export default function Modera({ codigo }: { codigo: string }) {
  const url = `/api/academia/criterio/${codigo}/modera`, [v, setV] = useState<VistaModera | null>(null), [desfase, setDesfase] = useState(0), [error, setError] = useState(""), [no, setNo] = useState(""), [ver, setVer] = useState(""), [evalua, setEvalua] = useState(""), [quien, setQuien] = useState(""), version = useRef(0), vuelo = useRef(0), caja = useRef<HTMLDialogElement>(null), reloj = useReloj();
  const llega = useCallback((j: Resp) => { if (!j.vista || !j.version || j.version < version.current) return; version.current = j.version; setDesfase(j.vista.ahora - Date.now()); setV(j.vista); }, []);
  const pedir = useCallback(async (): Promise<VistaModera | undefined> => { if (vuelo.current) return; try { const x = await fetch(`${url}${version.current ? `?v=${version.current}` : ""}`, { cache: "no-store", signal: AbortSignal.timeout(12_000) }); if (x.status === 404 && !version.current) { setNo("Esa sesión no existe o ya se borró."); return; } const j = await x.json() as Resp; if (!vuelo.current) llega(j); return j.vista; } catch { if (!version.current) setNo("No hay conexión. En cuanto regrese, sigue solo."); } }, [url, llega]);
  useEffect(() => { const t0 = setTimeout(() => void pedir(), 0), ve = () => { if (document.visibilityState === "visible") void pedir(); }, t = setInterval(ve, 4_000); document.addEventListener("visibilitychange", ve); return () => { clearTimeout(t0); clearInterval(t); document.removeEventListener("visibilitychange", ve); }; }, [pedir]);
  const mandar: Mandar = useCallback(async (b) => {
    vuelo.current++; setError("");
    try { const x = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b), signal: AbortSignal.timeout(15_000) }), j = await x.json() as Resp; llega(j); if (j.error) setError(j.error); return x.ok; } catch { setError("No se mandó. Revisa tu conexión e intenta otra vez."); return false; } finally { vuelo.current--; }
  }, [url, llega]);
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(""), 7_000); return () => clearTimeout(t); }, [error]);
  const visto = v?.gente.find((p) => p.id === ver), evaluado = v?.momento === "cierre" ? v.gente.find((p) => p.id === evalua) : undefined;
  useEffect(() => { const d = caja.current; if (!d) return; if (visto && !d.open) d.showModal(); if (!visto && d.open) d.close(); }, [visto]);

  if (!v) return <main className="grid min-h-dvh place-items-center bg-[#050508] p-6 text-lg text-[#f6f3ec]">{no || <><span className="mi-anillo" /><span className="sr-only">Cargando</span></>}</main>;
  const t = reloj ? reloj + desfase : v.ahora, i = v.momentos.findIndex((m) => m.id === v.momento), g = v.guion, una = v.gente.length === 1;
  return <div className="min-h-dvh bg-[#050508] text-[#f6f3ec] print:bg-white">
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#050508] print:hidden"><div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3"><Link href="/academia/criterio" className="min-h-9 content-center text-base text-zinc-400 hover:text-white">← Sesiones</Link><p className={`${display} min-w-0 flex-1 truncate text-lg font-bold`}>{v.nombre}</p><ol aria-label="Momentos" className="flex w-full gap-1 md:justify-between md:gap-4 lg:w-auto">{v.momentos.map((m, k) => <li key={m.id} aria-current={k === i ? "step" : undefined} className={`h-1.5 flex-1 md:h-auto md:flex-none md:bg-transparent md:text-sm ${k === i ? "bg-[#00f2ff] md:font-bold md:text-[#00f2ff]" : k < i ? "bg-[#c4a882] md:text-zinc-400" : "bg-white/15 md:text-zinc-400"}`}><span className="sr-only md:not-sr-only">{m.nombre}</span></li>)}</ol></div></header>
    {evaluado ? <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12"><Evalua key={evaluado.id} p={evaluado} mandar={mandar} codigo={codigo} quien={quien} soy={setQuien} salir={() => { setEvalua(""); scrollTo({ top: 0, behavior: "instant" }); }} /></main>
      : <main className="mx-auto grid max-w-7xl gap-x-14 px-5 py-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_26rem] lg:grid-rows-[auto_1fr]"><div className="min-w-0"><Rotulo>{CRITERIO}</Rotulo><h1 className={`${display} mt-1 text-4xl font-bold leading-none sm:text-6xl`}>{v.momentos[i].nombre}</h1><Avanza v={v} mandar={mandar} fresca={pedir} t={t} />
        <section className="mt-10 border-l-4 border-[#00f2ff] pl-5"><p className="text-base text-zinc-400">{una && v.momento !== "sala" ? "Dile" : "Diles"}</p><p className="mt-1 max-w-2xl text-xl leading-relaxed sm:text-2xl">{g.di}</p></section>
        {g.pregunta.length > 0 && <section className="mt-8"><h2 className="text-lg font-bold">{una ? "Si no sabe qué decir" : "Si nadie habla"}</h2><ul className="mt-2 grid gap-1.5 text-lg leading-relaxed text-zinc-300">{g.pregunta.map((x) => <li key={x}>{x}</li>)}</ul></section>}
        {g.fijate && <section className="mt-8"><h2 className="text-lg font-bold">Fíjate</h2><p className="mt-1 max-w-2xl text-lg leading-relaxed text-zinc-300">{g.fijate}</p></section>}
        {v.momento === "sala" && <section className="mt-12"><Invita codigo={codigo} /></section>}</div>
        {/* En tableta y celular la gente va antes que lo demás: durante el debate es lo que se toca. */}
        <aside aria-label="Quién está" className="mt-12 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0"><h2 className={h2}>{v.gente.length ? "Quién está" : "Todavía no entra nadie"}</h2>{v.momento === "debate" && <p className="mt-1 text-base leading-snug text-zinc-400">Toca lo que veas que hace{!una && " cada quien"}. Le sirve a quien evalúe.</p>}<ul className="mt-5 grid gap-6">{v.gente.map((p) => <Tarjeta key={p.id} p={p} v={v} mandar={mandar} ver={() => setVer(p.id)} evaluar={() => { setEvalua(p.id); scrollTo({ top: 0, behavior: "instant" }); }} />)}</ul></aside><div className="min-w-0 lg:col-start-1 lg:row-start-2"><Herramientas v={v} mandar={mandar} /></div></main>}
    <dialog ref={caja} aria-label="Lo que lleva" onClose={() => setVer("")} className="m-0 ml-auto h-dvh max-h-none w-full max-w-3xl overflow-y-auto border-l border-white/15 bg-[#050508] px-5 pb-12 text-[#f6f3ec] backdrop:bg-black/70 sm:px-8"><div className="sticky top-0 z-10 -mx-5 flex justify-end border-b border-white/10 bg-[#050508] px-5 py-3 sm:-mx-8 sm:px-8"><button type="button" onClick={() => setVer("")} className="min-h-11 text-base font-bold text-[#00f2ff]">Cerrar</button></div>{visto && <div className="pt-6"><HojaCriterio h={visto.hoja} yo={false} conEvaluacion={false} /></div>}</dialog>
    {error && <p role="alert" className="mi-entra fixed inset-x-4 bottom-24 z-50 mx-auto max-w-lg rounded-xl border-2 border-[#c4a882] bg-[#12121b] p-4 text-base font-bold sm:bottom-6">{error}</p>}</div>;
}
