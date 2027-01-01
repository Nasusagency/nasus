"use client";

import { useState } from "react";
import Cara from "@/app/academia/_ui/Cara";
import { Rotulo, Tecla, display } from "@/app/academia/_ui/Piezas";
import { CLASES, LISTA_CLASES, type Papel as UnPapel } from "@/lib/criterio/caso";
import { dice, LARGO, type Seguro } from "@/lib/criterio/comun";
import type { Vista } from "@/lib/criterio/sesion";
import Papel from "../_ui/Papel";
import { Area, Barra, Confianza, Encabezado, Escoge, Sigue, Texto, useBorrador, type Mandar } from "../_ui/Piezas";

const NUMERO = ["", "una", "dos", "tres", "cuatro", "cinco"];
export type Paso = { v: Vista; mandar: Mandar; /** Clave de lo que se va escribiendo en este aparato. */ guarda: string; /** Ya lo había mandado y lo está corrigiendo. */ volver?: () => void };

/** Los papeles, uno por uno. Hay que abrirlos todos: cada uno dice algo que cuenta. */
export function Leer({ papeles, terminar }: { papeles: readonly UnPapel[]; terminar: () => void }) {
  const [k, setK] = useState(0), [abiertos, setAbiertos] = useState<readonly number[]>([0]), ir = (i: number) => { setK(i); setAbiertos((x) => (x.includes(i) ? x : [...x, i])); scrollTo({ top: 0, behavior: "instant" }); };
  const faltan = papeles.findIndex((_, i) => !abiertos.includes(i)), p = papeles[k];
  return <div className="mt-8 grid gap-6 lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-10">
    <nav aria-label="Los papeles" className="order-2 lg:order-1"><ol className="grid gap-1 lg:sticky lg:top-28">{papeles.map((x, i) => <li key={x.id}><button type="button" aria-current={i === k ? "true" : undefined} onClick={() => ir(i)} className={`flex min-h-11 w-full items-center gap-3 border-l-4 px-3 py-2 text-left text-base leading-snug transition-colors ${i === k ? "border-[#00f2ff] bg-white/[0.06] font-bold" : "border-transparent hover:border-white/30"}`}><span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 ${abiertos.includes(i) ? "bg-[#f6f3ec]" : "border-2 border-zinc-500"}`} /><span>{x.titulo}{!abiertos.includes(i) && <span className="sr-only"> (sin abrir)</span>}</span></button></li>)}</ol></nav>
    <div className="order-1 min-w-0 lg:order-2"><Papel key={p.id} p={p} className="mi-entra" />
      <Barra>{faltan >= 0 ? <Tecla onClick={() => ir(k + 1 < papeles.length && !abiertos.includes(k + 1) ? k + 1 : faltan)}>Siguiente</Tecla> : <Tecla onClick={terminar}>Ya los leí</Tecla>}<p className="font-pixel text-base text-zinc-400">{abiertos.length} de {papeles.length}</p></Barra></div></div>;
}

export function Papeles({ v, mandar }: Paso) {
  const [abre, setAbre] = useState(false), c = v.caso!;
  if (!abre) return <><Encabezado antes={c.cuando} titulo={v.portada.titulo}><p>{c.eres}</p><p className="mt-4">{c.limite}</p></Encabezado><p className={`${display} mt-10 border-l-4 border-[#00f2ff] pl-5 text-3xl font-bold leading-tight sm:text-4xl`}>{c.pregunta}</p><Barra><Tecla onClick={() => { setAbre(true); scrollTo({ top: 0, behavior: "instant" }); }}>Ver los {c.papeles.length} papeles</Tecla></Barra></>;
  return <><Encabezado antes={c.cuando} titulo="Lo que tienes en el escritorio" /><Leer papeles={c.papeles} terminar={() => void mandar({ a: "cierra", que: "papeles" })} /></>;
}

/** Una por una. La respuesta sale al contestar, con su porqué: se trata de afinar el ojo, no de sacar diez. */
export function Sabes({ v, mandar }: Paso) {
  const primera = v.sabes.findIndex((s) => !s.mia), [k, setK] = useState(primera < 0 ? v.sabes.length - 1 : primera), [elige, setElige] = useState(""), s = v.sabes[k], ultima = k === v.sabes.length - 1;
  const contesta = async (clase: string) => { if (elige) return; setElige(clase); await mandar({ a: "sabe", id: s.id, clase }); setElige(""); };
  return <><Encabezado antes={`${k + 1} de ${v.sabes.length}`} titulo="¿Qué tan firme es esto?">{k === 0 && <p>Antes de decidir, separa lo que se sabe de lo que solo parece.</p>}</Encabezado>
    <p key={s.id} className="mi-entra mt-8 max-w-3xl border-l-4 border-[#c4a882] pl-5 text-2xl font-bold leading-snug sm:text-3xl">{s.texto}</p>
    <div className="mt-8 grid gap-3 sm:grid-cols-2">{LISTA_CLASES.map((q) => { const mia = (s.mia ?? elige) === q, es = s.clase === q; return <button key={q} type="button" disabled={!!s.mia || !!elige} onClick={() => void contesta(q)} className={`mi-press rounded-xl border-2 p-4 text-left transition-colors ${es ? "border-[#00f2ff] bg-[#00f2ff]/10" : mia ? "border-[#c4a882]" : s.mia ? "border-white/10 opacity-55" : "border-white/15 hover:border-white/40"}`}><span className="flex flex-wrap items-baseline justify-between gap-x-3"><b className="text-lg">{CLASES[q].nombre}</b>{mia && <span className="text-sm text-zinc-300">Lo que dijiste</span>}</span><span className="mt-0.5 block text-base text-zinc-300">{CLASES[q].dice}</span></button>; })}</div>
    {s.mia && <div role="status" className="mi-entra mt-6 max-w-2xl"><p className="text-xl font-bold">{s.mia === s.clase ? "Así es." : `Aquí está como «${CLASES[s.clase!].nombre}».`}</p><p className="mt-1 text-lg leading-relaxed text-zinc-300">{s.porque}</p></div>}
    <Barra><Tecla disabled={!s.mia} onClick={() => { if (ultima) void mandar({ a: "cierra", que: "sabes" }); else { setK(k + 1); scrollTo({ top: 0, behavior: "instant" }); } }}>{ultima ? "Seguir" : "Siguiente"}</Tecla></Barra></>;
}

/** Lo que contestan solo lo sabe quien llamó. De ahí sale algo que contar en el debate. */
export function Llamadas({ v, mandar }: Paso) {
  const hechas = v.llamadas.filter((l) => l.contesta), quedan = v.caso!.alcanza - hechas.length, [abre, setAbre] = useState(""), [marca, setMarca] = useState(false);
  return <><Encabezado titulo={quedan > 0 ? `Te da tiempo de ${NUMERO[quedan]} ${quedan === 1 ? "llamada" : "llamadas"}${hechas.length ? " más" : ""}` : "Ya no te da tiempo de llamar a nadie más"}><p>Lo que te contesten solo lo vas a saber tú, hasta que lo cuentes.</p></Encabezado>
    {hechas.length > 0 && <ul className="mt-8 grid gap-5">{hechas.map((l) => <li key={l.id} className="mi-entra flex items-start gap-4"><Cara jugador={`${l.a} ${l.cargo}`} color="#c4a882" className="h-16 w-16 shrink-0 border-2 border-white/20" /><div className="min-w-0"><p className="text-base text-zinc-400"><b className="text-[#f6f3ec]">{l.a}</b>, {l.cargo}. {l.pregunta}</p><p className="mt-1 text-lg leading-relaxed">«{l.contesta}»</p></div></li>)}</ul>}
    {quedan > 0 && <ul className="mt-8 divide-y divide-white/10 border-y border-white/10">{v.llamadas.filter((l) => !l.contesta).map((l) => <li key={l.id}><button type="button" aria-expanded={abre === l.id} onClick={() => setAbre(abre === l.id ? "" : l.id)} className="flex min-h-14 w-full flex-wrap items-baseline gap-x-4 gap-y-1 py-3.5 text-left"><span className="w-52 shrink-0 text-base text-zinc-400"><b className="text-[#f6f3ec]">{l.a}</b>, {l.cargo}</span><span className="min-w-0 flex-1 basis-60 text-lg leading-snug">{l.pregunta}</span></button>{abre === l.id && <div className="mi-entra pb-5"><Tecla disabled={marca} onClick={async () => { setMarca(true); await mandar({ a: "llama", id: l.id }); setMarca(false); setAbre(""); scrollTo({ top: 0, behavior: "smooth" }); }}>{marca ? "Marcando…" : `Llamar a ${l.a}`}</Tecla></div>}</li>)}</ul>}
    <Barra>{quedan > 0 ? <Texto onClick={() => void mandar({ a: "cierra", que: "llamadas" })}>Con esto me basta para decidir</Texto> : <Tecla onClick={() => void mandar({ a: "cierra", que: "llamadas" })}>Seguir</Tecla>}</Barra></>;
}

/** La primera decisión, en cuatro pantallas cortas. Nadie la ve hasta que empieza el debate. */
export function Decidir({ v, mandar, guarda, volver }: Paso) {
  const c = v.caso!, d = v.mio.decide, [x, pon, limpia] = useBorrador(guarda, { opcion: d?.opcion ?? "", pesa: d?.pesa ?? [] as string[], razon: d?.razon ?? "", cuesta: d?.cuesta ?? "", cambiaria: d?.cambiaria ?? "", seguro: (d?.seguro ?? 0) as Seguro | 0 }), [k, setK] = useState(0), ve = (i: number) => { setK(i); scrollTo({ top: 0, behavior: "instant" }); };
  const falta = [!x.opcion ? "Escoge una opción." : !x.pesa.length ? "Escoge qué pesó más." : "", dice(x.razon) ? "" : "Escribe por qué.", !dice(x.cuesta) ? "Escribe qué se pierde y a quién le toca." : !dice(x.cambiaria) ? "Escribe qué te haría cambiar de opinión." : "", x.seguro ? "" : "Escoge qué tanto confías."][k], nombre = c.opciones.find((o) => o.id === x.opcion)?.nombre;
  const toca = (q: string) => pon({ pesa: x.pesa.includes(q) ? x.pesa.filter((y) => y !== q) : [...x.pesa, q].slice(-2) });
  return <><Encabezado antes={k ? nombre : undefined} titulo={[c.pregunta, "¿Por qué?", "¿Y lo que cuesta?", "Una última cosa"][k]} />
    {k === 0 && <><Escoge nombre={c.pregunta} de={c.opciones} valor={x.opcion} poner={(opcion) => pon({ opcion })} /><fieldset className="mt-10"><legend className="text-xl font-bold">¿Qué pesó más? Escoge una o dos.</legend><div className="mt-4 flex flex-wrap gap-2">{c.pesan.map((q) => <button key={q} type="button" aria-pressed={x.pesa.includes(q)} onClick={() => toca(q)} className={`mi-press min-h-11 rounded-xl border-2 px-4 py-2 text-left text-base leading-snug ${x.pesa.includes(q) ? "border-[#00f2ff] bg-[#00f2ff]/10" : "border-white/15 hover:border-white/40"}`}>{q}</button>)}</div></fieldset></>}
    {k === 1 && <Area pregunta="Explícalo como se lo dirías a quien te va a respaldar." pista="En qué dato te apoyas y por qué esta opción y no otra." valor={x.razon} poner={(razon) => pon({ razon })} max={LARGO.razon} filas={7} />}
    {k === 2 && <><Area pregunta="¿Qué se pierde con esa decisión, y a quién le toca?" valor={x.cuesta} poner={(cuesta) => pon({ cuesta })} max={LARGO.cuesta} /><Area pregunta="¿Qué tendrías que saber para cambiar de opinión?" valor={x.cambiaria} poner={(cambiaria) => pon({ cambiaria })} max={LARGO.cambiaria} /></>}
    {k === 3 && <Confianza valor={x.seguro} poner={(seguro) => pon({ seguro })} />}
    <Sigue key={k} falta={falta} hacer={async () => { if (k < 3) ve(k + 1); else if (await mandar({ a: "decide", ...x })) { limpia(); volver?.(); } }} otro={k > 0 ? <Texto onClick={() => ve(k - 1)}>Atrás</Texto> : volver && <Texto onClick={() => { limpia(); volver(); }}>Dejarlo como estaba</Texto>}>{k < 3 ? "Seguir" : "Decidir"}</Sigue></>;
}

/** Lo que tiene a la mano mientras decide: los papeles, qué tan firme es cada cosa y lo que le contestaron. */
export function Expediente({ v }: { v: Vista }) {
  const papeles = [...(v.cambio ? v.cambio.papeles : []), ...(v.caso?.papeles ?? [])], [k, setK] = useState<string | null>(null), p = papeles.find((x) => x.id === k), firmes = v.sabes.filter((s) => s.clase), hechas = v.llamadas.filter((l) => l.contesta);
  if (p) return <div><button type="button" onClick={() => setK(null)} className="min-h-11 text-base text-[#00f2ff]">← Todos los papeles</button><Papel p={p} className="mi-entra mt-2" /></div>;
  return <div className="grid gap-8"><section><Rotulo>Papeles</Rotulo><ul className="mt-2 divide-y divide-white/10">{papeles.map((x) => <li key={x.id}><button type="button" onClick={() => setK(x.id)} className="flex min-h-12 w-full items-center justify-between gap-3 py-2.5 text-left text-base leading-snug hover:text-[#00f2ff]"><span><b>{x.titulo}</b><span className="block text-sm text-zinc-400">{x.de}</span></span><span aria-hidden="true">→</span></button></li>)}</ul></section>
    {hechas.length > 0 && <section><Rotulo>Lo que te contestaron</Rotulo><ul className="mt-3 grid gap-4">{hechas.map((l) => <li key={l.id} className="text-base leading-relaxed"><p className="text-sm text-zinc-400"><b className="text-[#f6f3ec]">{l.a}</b>. {l.pregunta}</p>«{l.contesta}»</li>)}</ul></section>}
    {firmes.length > 0 && <section><Rotulo>Qué tan firme es</Rotulo><ul className="mt-3 grid gap-3">{firmes.map((s) => <li key={s.id} className="border-l-4 border-white/20 pl-3 text-base leading-snug">{s.texto}<span className="mt-0.5 block text-sm text-[#c4a882]">{CLASES[s.clase!].nombre}</span></li>)}</ul></section>}</div>;
}
