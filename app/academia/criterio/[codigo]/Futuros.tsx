"use client";

import { useRef, useState } from "react";
import { Tecla, Toques, display } from "@/app/academia/_ui/Piezas";
import Escena from "@/app/_ui/Escena";
import { dice, LARGO, VOLVERIA, type Volveria } from "@/lib/criterio/comun";
import { Cuadro, Leyenda, Mosaico, YSi, type Como, type LosMil } from "../_ui/Mil";
import { Area, Barra, cifra, Encabezado, Escoge, Sigue, Texto, useBorrador } from "../_ui/Piezas";
import type { Paso } from "./Decide";

const h2 = `${display} text-balance text-2xl font-bold leading-tight sm:text-3xl`;

/** Los correos de los demás, sin nombre. Se escoge desde el otro lado: como quien lo recibe. */
export function Cree({ v, mandar }: Paso) {
  const [k, setK] = useState("");
  return <><Encabezado titulo="Ponte del otro lado. ¿A quién le creerías?"><p>Son los correos del resto del grupo. Nadie sabe de quién es cada uno.</p></Encabezado>
    <ul className="mt-8 grid gap-5 lg:grid-cols-2">{v.futuros!.correos.map((c) => <li key={c.k}><label className={`mi-press flex h-full cursor-pointer flex-col justify-between rounded-sm border-4 bg-[#f6f3ec] p-5 text-[#0d0d14] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-[#f6f3ec] sm:p-7 ${k === c.k ? "border-[#00f2ff]" : "border-transparent"}`}><input type="radio" name="cree" checked={k === c.k} onChange={() => setK(c.k)} className="sr-only" /><span className="whitespace-pre-line break-words text-base leading-relaxed">{c.texto}</span><span className="mt-5 flex items-center gap-3 text-base font-bold"><span aria-hidden="true" className={`h-5 w-5 border-2 border-[#0d0d14] ${k === c.k ? "bg-[#0d0d14]" : ""}`} />A este le creería</span></label></li>)}</ul>
    <Sigue falta={k ? "" : "Escoge uno."} hacer={() => mandar({ a: "cree", k })}>Seguir</Sigue></>;
}

/** Un futuro que sacó quien modera: le toca la misma suerte a cada quien. Sale en cualquier pantalla de este momento. */
export function ParaElGrupo({ mil, yo, una, abierto }: { mil: LosMil; yo: string; una: boolean; abierto: boolean }) {
  if (mil.numero === null || !mil.mismos.length) return null;
  return <details key={mil.numero} open={abierto} className="mi-entra group mb-10 rounded-2xl border-2 border-[#00f2ff] px-5 sm:px-7"><summary className={`${display} flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-xl font-bold leading-tight sm:text-2xl [&::-webkit-details-marker]:hidden`}>El futuro {cifra(mil.numero + 1)}{!una && ", para el grupo"}<span aria-hidden="true" className="shrink-0 text-base font-normal text-[#00f2ff] group-open:hidden">Verlo</span></summary>
    <div className="pb-6"><p className="text-base leading-relaxed text-zinc-300">{una ? "Lo sacó quien modera, con lo que decidiste." : "La misma suerte para cada quien. Lo único distinto es lo que decidieron."}</p>
      <ul className="mt-5 grid gap-5 lg:grid-cols-2">{mil.mismos.map((g) => <li key={g.id} className="flex gap-3"><Cuadro como={g.como} className="mt-1.5 h-5 w-5" /><div><p className="text-lg font-bold leading-snug">{g.id === yo ? "Tú" : g.nombre}: {g.opcion}</p><p className="mt-1 text-base leading-relaxed text-zinc-300">{g.dice.join(" ")}</p></div></li>)}</ul></div></details>;
}

type Futuro = { n: number; como: Como; dice: readonly string[] };
/** La misma decisión con mil suertes y, en otra pantalla, qué se mueve si cambias algo. Con un caso real no hay nada que calcular: se cuenta lo que pasó. */
export function Mil({ v, mandar, url, volver }: Paso & { url: string }) {
  const f = v.futuros!, m = f.mil, [uno, setUno] = useState<Futuro | null>(null), [error, setError] = useState(false), [otra, setOtra] = useState(!m?.todos), pide = useRef(0), va = (x: boolean) => { setOtra(x); scrollTo({ top: 0, behavior: "instant" }); };
  const sigue = <Barra><Tecla onClick={() => (volver ? volver() : void mandar({ a: "cierra", que: "mil" }))}>{volver ? "Regresar" : "Seguir"}</Tecla>{m?.todos && <Texto onClick={() => va(false)}>Atrás</Texto>}</Barra>;
  const ver = async (n: number) => { const k = ++pide.current; setError(false); try { const r = await fetch(`${url}?futuro=${n}`, { cache: "no-store", signal: AbortSignal.timeout(12_000) }), x = await r.json() as Futuro; if (k === pide.current) { if (r.ok) setUno(x); else setError(true); } } catch { if (k === pide.current) setError(true); } };
  if (!m) return <><Encabezado titulo="Lo que pasó de verdad" />{f.historia && <><div className="mt-6 grid max-w-2xl gap-5 text-lg leading-relaxed">{f.historia.cuerpo.map((t) => <p key={t}>{t}</p>)}</div><p className="mt-8 max-w-2xl text-base leading-relaxed text-zinc-400">De dónde sale: {f.historia.fuentes.join("; ")}.</p></>}{sigue}</>;
  return <>{m.todos && <div hidden={otra}><Encabezado titulo="Tu decisión, mil veces"><p>Decidiste lo mismo mil veces, y cada vez te tocó otra suerte. Es un cálculo con reglas nuestras, no lo que habría pasado.</p></Encabezado>
      <section className="mt-8"><Mosaico todos={m.todos} elegido={uno?.n ?? null} elegir={(n) => void ver(n)} /><Leyenda todos={m.todos} como={m.como} ver={(n) => void ver(n)} />
      <div role="status" className="min-h-6">{error ? <p className="mt-4 text-base text-[#c4a882]">No se pudo abrir ese futuro. Intenta otra vez.</p> : uno && <div key={uno.n} className="mi-entra mt-6 border-l-4 pl-5" style={{ borderColor: "#f6f3ec" }}><p className={`${display} flex items-center gap-3 text-2xl font-bold`}><Cuadro como={uno.como} className="h-5 w-5" />Futuro {cifra(uno.n + 1)}</p><ul className="mt-2 grid gap-1 text-lg leading-relaxed">{uno.dice.map((t) => <li key={t}>{t}</li>)}</ul></div>}</div></section><Barra><Tecla onClick={() => va(true)}>Seguir</Tecla></Barra></div>}
    {otra && <><Encabezado titulo={m.todos ? "¿Y si hubieras decidido otra cosa?" : "Mil futuros"}><p>{m.todos ? "Cámbiale algo y mira qué se mueve. La suerte es la misma." : "No alcanzaste a terminar tu plan, así que no sale lo tuyo. Arma uno y mira qué pasa en mil futuros."}</p></Encabezado><YSi mil={m} pregunta={v.caso!.pregunta} opciones={v.caso!.opciones} />
    <section className="mt-14"><h2 className={h2}>Con qué reglas se calculó</h2><p className="mt-2 max-w-2xl text-base leading-relaxed text-zinc-400">Son supuestos nuestros para un caso inventado. Si alguna no te convence, dilo: también se vale discutirlas.</p><ul className="mt-4 grid max-w-3xl gap-3">{m.reglas.map((t) => <li key={t} className="border-l-4 border-white/15 pl-4 text-base leading-relaxed">{t}</li>)}</ul></section>{sigue}</>}</>;
}

export function Piensa({ v, mandar, guarda, volver }: Paso) {
  const d = v.mio.piensa, [x, pon, limpia] = useBorrador(guarda, { volveria: (d?.volveria ?? "") as Volveria | "", porque: d?.porque ?? "", lleva: d?.lleva ?? "" });
  return <><Encabezado titulo="¿Volverías a decidir lo mismo?"><p>Contesta con lo que sabías ese día, no con cómo salió.</p></Encabezado>
    <Toques className="mt-8" pregunta="Con lo que sabías" de={Object.entries(VOLVERIA) as [Volveria, string][]} elegido={x.volveria} elegir={(volveria) => pon({ volveria })} />
    <Area pregunta="¿Por qué?" valor={x.porque} poner={(porque) => pon({ porque })} max={LARGO.piensa} /><Area pregunta="¿Qué te llevas para la próxima decisión difícil?" valor={x.lleva} poner={(lleva) => pon({ lleva })} max={LARGO.piensa} />
    <Sigue falta={!x.volveria ? "Di si volverías a decidir lo mismo." : !dice(x.porque) ? "Escribe por qué." : !dice(x.lleva) ? "Escribe qué te llevas." : ""} hacer={async () => { if (await mandar({ a: "piensa", ...x })) { limpia(); volver?.(); } }} otro={volver && <Texto onClick={() => { limpia(); volver(); }}>Dejarlo como estaba</Texto>}>Seguir</Sigue></>;
}

/** Otra historia con la misma forma por dentro. No se avisa qué hay que notar. */
export function ProblemaNuevo({ v, mandar, guarda, volver }: Paso) {
  const n = v.futuros!.nuevo, d = v.mio.nuevo, [x, pon, limpia] = useBorrador(guarda, { opcion: d?.opcion ?? "", pregunta: d?.pregunta ?? "", porque: d?.porque ?? "" });
  return <><Escena dibujo={n.dibujo} className="mb-8 h-36 rounded-2xl sm:h-48" /><Encabezado antes="Y una última, de otra cosa" titulo={n.titulo} /><div className="mt-5 grid max-w-2xl gap-4 text-lg leading-relaxed">{n.cuerpo.map((t) => <p key={t}>{t}</p>)}</div>
    <Escoge nombre={n.titulo} de={n.opciones.map((o) => ({ id: o.id, nombre: o.texto }))} valor={x.opcion} poner={(opcion) => pon({ opcion })} columnas="sm:grid-cols-3" />
    <Area pregunta="¿Qué preguntarías primero?" valor={x.pregunta} poner={(pregunta) => pon({ pregunta })} max={LARGO.pregunta} filas={2} /><Area pregunta="¿Por qué le dirías eso?" valor={x.porque} poner={(porque) => pon({ porque })} max={LARGO.piensa} />
    <Sigue falta={!x.opcion ? "Escoge qué le dirías." : !dice(x.pregunta) ? "Escribe qué preguntarías primero." : !dice(x.porque) ? "Escribe por qué." : ""} hacer={async () => { if (await mandar({ a: "nuevo", ...x })) { limpia(); volver?.(); } }} otro={volver && <Texto onClick={() => { limpia(); volver(); }}>Dejarlo como estaba</Texto>}>Terminar</Sigue></>;
}
