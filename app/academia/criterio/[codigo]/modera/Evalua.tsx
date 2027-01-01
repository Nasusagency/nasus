"use client";

import { useState } from "react";
import { Rotulo, Tecla, campo, display } from "@/app/academia/_ui/Piezas";
import { LARGO } from "@/lib/criterio/comun";
import { CRITERIOS, faltan, NIVELES, type Criterio, type Nivel, type Nota } from "@/lib/criterio/rubrica";
import type { VistaModera } from "@/lib/criterio/sesion";
import HojaCriterio from "../../_ui/HojaCriterio";
import { Area, Barra, Texto, lista, useBorrador, type Mandar } from "../../_ui/Piezas";

type Persona = VistaModera["gente"][number];
const VACIA: Nota = { nivel: null, con: [], dice: "" };
const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Siete criterios, uno por pantalla: primero lo que hizo y después el nivel. Nada se califica solo. */
function Llenar({ p, quien, mandar, guarda, salir }: { p: Persona; quien: string; mandar: Mandar; guarda: string; salir: () => void }) {
  const mia = p.evaluaciones.find((e) => igual(e.quien, quien)), [x, pon, limpia] = useBorrador<{ notas: Partial<Record<Criterio, Nota>>; comentario: string }>(guarda, { notas: mia?.notas ?? {}, comentario: mia?.comentario ?? "" });
  // Empieza en lo primero que falta: se puede dejar a la mitad y regresar.
  const [k, setK] = useState(() => { const f = faltan({ quien, ...x }); return f.length ? CRITERIOS.findIndex((c) => c.id === f[0]) : CRITERIOS.length; }), [dijo, setDijo] = useState(""), ve = (i: number) => { setDijo(""); setK(i); scrollTo({ top: 0, behavior: "instant" }); };
  const c = CRITERIOS[k], n = c ? x.notas[c.id] : undefined, pasa = (y: Partial<Nota>) => pon({ notas: { ...x.notas, [c.id]: { ...VACIA, ...n, ...y } } }), escogio = !!c && !!n, hay = c ? p.evidencias[c.id] : [], ids = new Set(hay.map((h) => h.id)), con = (n?.con ?? []).filter((q) => ids.has(q));
  const guardar = (cerrar: boolean) => mandar({ a: "evaluar", quien: p.id, evalua: quien, notas: x.notas, comentario: x.comentario, cerrar });
  const sigue = async () => {
    if (!escogio) return setDijo("Escoge un nivel o «No se vio»."); if (n.nivel !== null && !con.length && !n.dice.trim()) return setDijo("Marca en qué te basas o escríbelo.");
    if (await guardar(false)) ve(k + 1);
  };
  const pendientes = faltan({ quien, ...x });
  return <><p className="text-base text-zinc-400">{p.nombre}, {c ? `${k + 1} de ${CRITERIOS.length}` : "para cerrar"}</p>
    {c ? <><h1 className={`${display} mt-1 text-3xl font-bold leading-tight sm:text-5xl`}>{c.nombre}</h1><p className="mt-2 text-base text-[#c4a882]">Vale {c.peso} de 100</p>
      <div className="mt-8 grid gap-10 lg:grid-cols-2"><fieldset><legend className="text-xl font-bold">1. ¿En qué te basas?</legend>{hay.length ? <ul className="mt-3 grid gap-2">{hay.map((h) => <li key={h.id}><label className={`flex cursor-pointer gap-3 rounded-xl border-2 p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#f6f3ec] ${con.includes(h.id) ? "border-[#00f2ff] bg-[#00f2ff]/10" : "border-white/15 hover:border-white/40"}`}><input type="checkbox" checked={con.includes(h.id)} onChange={(e) => pasa({ con: e.target.checked ? [...con, h.id] : con.filter((q) => q !== h.id) })} className="mt-1 h-5 w-5 shrink-0 accent-[#00f2ff]" /><span className="min-w-0"><span className="block text-sm text-zinc-400">{h.que}</span><span className="block whitespace-pre-line break-words text-base leading-relaxed">{h.dice}</span></span></label></li>)}</ul> : <p className="mt-3 text-base leading-relaxed text-zinc-400">No quedó nada escrito de esto. Si lo viste en persona, cuéntalo abajo; si no, es «No se vio».</p>}
        <Area pregunta="Lo que viste tú" pista="Algo que dijo o hizo, no cómo es." valor={n?.dice ?? ""} poner={(t) => pasa({ dice: t })} max={LARGO.nota} filas={3} /></fieldset>
        <fieldset><legend className="text-xl font-bold">2. ¿Qué describe mejor lo que hizo?</legend><div className="mt-3 grid gap-2">{[...c.niveles.map((t, i) => ({ v: i as Nivel | null, nombre: NIVELES[i] as string, dice: t as string })), { v: null, nombre: "No se vio", dice: "No hubo ocasión, faltó tiempo o falló la conexión. No le baja nada." }].map((o) => { const si = !!n && n.nivel === o.v; return <label key={o.nombre} className={`mi-press flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#f6f3ec] ${si ? "border-[#00f2ff] bg-[#00f2ff]/10" : "border-white/15 hover:border-white/40"}`}><input type="radio" name={c.id} checked={si} onChange={() => pasa({ nivel: o.v })} className="sr-only" /><span aria-hidden="true" className={`mt-1 h-5 w-5 shrink-0 border-2 ${si ? "border-[#00f2ff] bg-[#00f2ff]" : "border-white/40"}`} /><span><span className="block text-lg font-bold">{o.nombre}</span><span className="block text-base leading-relaxed text-zinc-300">{o.dice}</span></span></label>; })}</div></fieldset></div>
      <Barra>{dijo && <p role="alert" className="mi-entra w-full text-lg font-bold text-[#c4a882]">{dijo}</p>}<Tecla onClick={() => void sigue()}>Guardar y seguir</Tecla>{k > 0 && <Texto onClick={() => ve(k - 1)}>Atrás</Texto>}<Texto onClick={salir}>Dejarlo para después</Texto></Barra></>
      : <><h1 className={`${display} mt-1 text-3xl font-bold leading-tight sm:text-5xl`}>Cerrar tu evaluación</h1><ul className="mt-6 divide-y divide-white/10 border-y border-white/10">{CRITERIOS.map((q, i) => <li key={q.id}><button type="button" onClick={() => ve(i)} className="flex min-h-12 w-full flex-wrap items-baseline justify-between gap-x-5 gap-y-0.5 py-3 text-left text-base"><b>{q.nombre}</b><span className={pendientes.includes(q.id) ? "text-[#c4a882]" : "text-zinc-300"}>{pendientes.includes(q.id) ? "Falta" : x.notas[q.id]!.nivel === null ? "No se vio" : NIVELES[x.notas[q.id]!.nivel!]}</span></button></li>)}</ul>
        <Area pregunta={`Algo para ${p.nombre}`} pista="Lo va a leer. Qué hizo bien y qué le conviene practicar." valor={x.comentario} poner={(comentario) => pon({ comentario })} max={LARGO.nota} />
        <Barra>{dijo && <p role="alert" className="mi-entra w-full text-lg font-bold text-[#c4a882]">{dijo}</p>}<Tecla onClick={async () => { if (pendientes.length) return setDijo(`Falta ${lista(CRITERIOS.filter((q) => pendientes.includes(q.id)).map((q) => q.nombre.toLowerCase()))}.`); if (await guardar(true)) { limpia(); scrollTo({ top: 0, behavior: "instant" }); } }}>Cerrar evaluación</Tecla><Texto onClick={() => ve(CRITERIOS.length - 1)}>Atrás</Texto><Texto onClick={salir}>Dejarlo para después</Texto></Barra></>}
    {c && <details className="mt-14 border-t border-white/10 pt-4"><summary className="min-h-11 cursor-pointer py-2 text-base text-[#00f2ff]">Ver todo lo que hizo</summary><div className="mt-6"><HojaCriterio h={p.hoja} yo={false} conEvaluacion={false} /></div></details>}</>;
}

/** Quién evalúa se pregunta una vez. Lo de la otra persona no sale hasta que cierras lo tuyo: si no, no son dos opiniones. */
export default function Evalua({ p, mandar, codigo, quien, soy, salir }: { p: Persona; mandar: Mandar; codigo: string; quien: string; soy: (x: string) => void; salir: () => void }) {
  const [nombre, setNombre] = useState(quien), otras = p.evaluaciones.filter((e) => !igual(e.quien, quien)), mia = p.evaluaciones.find((e) => igual(e.quien, quien)), regresa = <button type="button" onClick={salir} className="mb-4 min-h-11 text-base text-[#00f2ff]">← Todos</button>;
  if (!quien) return <>{regresa}<Rotulo>Evaluar a {p.nombre}</Rotulo><h1 className={`${display} mt-1 text-3xl font-bold sm:text-5xl`}>¿Quién evalúa?</h1><p className="mt-3 max-w-xl text-lg leading-relaxed text-zinc-300">Lo ideal son dos personas, cada una por su lado. Cada quien escribe su nombre.</p><form className="mt-6 max-w-md" onSubmit={(e) => { e.preventDefault(); if (nombre.trim()) soy(nombre.trim()); }}><label className="block text-lg font-bold">Tu nombre<input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={LARGO.nombre} required className={`${campo} mt-2 font-normal`} /></label><Tecla type="submit" className="mt-4">Empezar</Tecla></form></>;
  const cambia = <p className="mb-6 flex flex-wrap items-center gap-x-3 text-base text-zinc-400">Evalúa {quien}.<Texto onClick={() => soy("")}>No soy yo</Texto>{otras.length > 0 && !mia?.cerrada && <span>{lista(otras.map((o) => o.quien))} {otras.length > 1 ? "ya evaluaron" : otras[0].cerrada ? "ya evaluó" : "ya empezó"}. Lo suyo sale cuando cierres lo tuyo.</span>}</p>;
  if (mia?.cerrada) return <>{regresa}{cambia}<HojaCriterio h={p.hoja} yo={false} /><Barra><Texto onClick={() => void mandar({ a: "reabrir", quien: p.id, evalua: quien })}>Abrir mi evaluación otra vez</Texto></Barra></>;
  if (!mia && otras.length > 1) return <>{regresa}{cambia}<p className="text-lg">Ya la evaluaron dos personas.</p></>;
  return <>{regresa}{cambia}<Llenar key={quien} p={p} quien={quien} mandar={mandar} guarda={`nasus_criterio_${codigo}_evalua_${p.id}_${quien.toLowerCase()}`} salir={salir} /></>;
}
