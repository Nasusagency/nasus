"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Escena from "@/app/_ui/Escena";
import { TANDAS, type Base } from "@/lib/academia/mesa";
import { comoSeLlama } from "@/lib/academia/niveles";
import { COLORES, LISTA_PUESTOS, pesos, type Puesto } from "@/lib/academia/puestos";
import { Rotulo, Tecla, Titulo, campo, display, tarjeta } from "../_ui/Piezas";
import Correos from "./Correos";
import Final from "./Final";
import type { Libreto, Paso } from "./libreto";

type ConLibreto<E extends Base> = { l: Libreto<E> };

function Marcador<E extends Base>({ l, e }: ConLibreto<E> & { e: E }) {
  const barra = (n: string, v: number) => <div key={n} className="min-w-0">
    <p className="flex justify-between gap-1 text-[11px] text-zinc-400 sm:text-sm"><span>{n}</span><span className="font-bold tabular-nums text-[#f6f3ec]">{v}</span></p>
    <div className="mt-1 flex gap-[2px]" role="meter" aria-label={n} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}>{Array.from({ length: 10 }, (_, i) => <span key={i} className="h-2 flex-1 transition-colors duration-500" style={{ background: v > i * 10 + 4 ? (v < 35 ? "#c4a882" : "var(--club)") : "#22222e" }} />)}</div>
  </div>;
  return <div className="grid grid-cols-3 gap-x-4 gap-y-2 sm:grid-cols-[auto_1fr_1fr_1fr_auto] sm:items-center sm:gap-6">
    <div className="col-span-2 sm:col-span-1"><p className="text-[11px] text-zinc-400 sm:text-sm">En la caja</p><p key={e.caja} className={`mi-pop font-pixel text-xl tabular-nums sm:text-3xl ${e.caja < l.apretado ? "text-[#c4a882]" : ""}`}>{pesos(e.caja)}</p>{e.deuda > 0 && <p className="text-[11px] text-[#c4a882] sm:text-xs">Deben {pesos(e.deuda)}</p>}</div>
    <div className="text-right sm:order-last"><l.Marca e={e} /></div>
    {barra(l.aficion, e.aficion)}{barra("Ánimo", e.animo)}{barra("Confianza", e.confianza)}
  </div>;
}

function Inicio<E extends Base>({ l, previa, empezar, seguir }: ConLibreto<E> & { previa: E | null; empezar: (e: E) => void; seguir: () => void }) {
  const [nombre, setNombre] = useState(""), [color, setColor] = useState<string>(COLORES[0]), [gente, setGente] = useState<Partial<Record<Puesto, string>>>({}), [paso, setPaso] = useState(0);
  const equipo = nombre.trim() || l.nombrar.ejemplo;
  if (!paso) return <main className="mx-auto grid min-h-dvh max-w-6xl content-center gap-8 px-5 py-10 lg:grid-cols-2 lg:items-center">
    <div>
      <Rotulo>{comoSeLlama(1)}</Rotulo>
      <h1 className={`${display} mt-3 text-6xl font-bold leading-none sm:text-8xl`}>{l.titulo}</h1>
      <p className="mt-5 max-w-lg text-lg leading-relaxed text-zinc-300 sm:text-xl">{l.dice}</p>
      <div className="mt-8 flex flex-wrap gap-4"><Tecla onClick={() => setPaso(1)}>{l.empezar}</Tecla>{previa && <Tecla tono="noche" onClick={seguir}>Seguir con {previa.club.nombre}</Tecla>}</div>
      <p className="mt-6 text-sm text-zinc-500">De 3 a 8 personas alrededor de una pantalla · hora y media</p>
    </div>
    <Escena dibujo={l.dibujo} className="aspect-video w-full rounded-3xl" />
  </main>;
  return <main className="mx-auto min-h-dvh max-w-5xl px-5 py-8 sm:py-12">
    {paso === 1 ? <section className="mi-entra">
      <Rotulo>Primero</Rotulo><Titulo>{l.nombrar.pregunta}</Titulo>
      <div className="mt-8 grid items-center gap-8 sm:grid-cols-[1fr_auto]">
        <div>
          <input autoFocus value={nombre} maxLength={24} onChange={(x) => setNombre(x.target.value)} placeholder={l.nombrar.ejemplo} aria-label="Nombre" className={`${campo} text-xl sm:text-2xl`} />
          <p className="mt-2 text-sm text-zinc-500">Inventado: que no exista.</p>
          <div role="radiogroup" aria-label="Color" className="mt-6 flex flex-wrap gap-3">{COLORES.map((c, i) => <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={`Color ${i + 1}`} onClick={() => setColor(c)} className={`mi-press h-12 w-12 rounded-lg border-4 ${c === color ? "border-[#f6f3ec]" : "border-transparent"}`} style={{ background: c }} />)}</div>
        </div>
        <l.Insignia nombre={equipo} color={color} className="mx-auto h-44 sm:h-64" />
      </div>
      <Tecla className="mt-10" onClick={() => setPaso(2)}>Siguiente</Tecla>
    </section> : <section className="mi-entra">
      <Rotulo>{equipo}</Rotulo><Titulo>¿Quién se encarga de qué?</Titulo>
      <p className="mt-3 max-w-3xl text-base leading-relaxed text-zinc-400 sm:text-lg">Apodos, no nombres completos. Si sobra gente, dos comparten un puesto; si falta, alguien lleva dos. Cada quien dirige su correo, pero deciden todos.</p>
      <div className="mt-6 grid gap-3">{LISTA_PUESTOS.map((k) => <label key={k} className={`${tarjeta} grid items-center gap-2 p-4 sm:grid-cols-[1fr_18rem]`}>
        <span><span className="block text-lg font-bold">{l.puestos[k].nombre}</span><span className="text-sm text-zinc-400">{l.puestos[k].hace}</span></span>
        <input value={gente[k] ?? ""} maxLength={16} autoComplete="off" onChange={(x) => setGente({ ...gente, [k]: x.target.value })} placeholder="Apodo" className={campo} />
      </label>)}</div>
      <div className="mt-8 flex flex-wrap gap-4"><Tecla onClick={() => empezar(l.motor.nueva({ nombre: equipo, color, gente, semilla: Math.floor(Math.random() * 2 ** 32) }))}>Abrir los correos</Tecla><Tecla tono="noche" onClick={() => setPaso(1)}>Atrás</Tecla></div>
    </section>}
  </main>;
}

/** El ticket de la tanda: cada peso con su nombre. */
function CorteCaja<E extends Base>({ l, e, poner }: ConLibreto<E> & Paso<E>) {
  const c = e.corte!;
  return <section className="mi-entra">
    <Rotulo>{l.corte.rotulo(e)}</Rotulo><Titulo>{l.corte.titulo}</Titulo>
    <div className="mt-6 grid gap-5 lg:grid-cols-2">
      <div className="bg-[#f6f3ec] p-5 text-[#0d0d14] sm:p-7" style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 10px),95% 100%,90% calc(100% - 10px),85% 100%,80% calc(100% - 10px),75% 100%,70% calc(100% - 10px),65% 100%,60% calc(100% - 10px),55% 100%,50% calc(100% - 10px),45% 100%,40% calc(100% - 10px),35% 100%,30% calc(100% - 10px),25% 100%,20% calc(100% - 10px),15% 100%,10% calc(100% - 10px),5% 100%,0 calc(100% - 10px))" }}>
        <dl className="grid gap-2 pb-3 text-sm sm:text-lg">
          <div className="flex justify-between gap-4 text-[#5b5b66]"><dt>Había en la caja</dt><dd className="tabular-nums">{pesos(c.antes)}</dd></div>
          {c.renglones.map(([t, n]) => <div key={t} className="flex justify-between gap-4"><dt>{t}</dt><dd className={`shrink-0 font-bold tabular-nums ${n > 0 ? "text-[#007f89]" : ""}`}>{n > 0 ? "+" : ""}{pesos(n)}</dd></div>)}
          {c.prestado > 0 && <div className="flex justify-between gap-4 text-[#94702f]"><dt>{l.corte.presta}</dt><dd className="shrink-0 font-bold tabular-nums">+{pesos(c.prestado)}</dd></div>}
          <div className="mt-2 flex justify-between gap-4 border-t-2 border-dashed border-[#0d0d14]/40 pt-3 text-lg font-bold sm:text-2xl"><dt>Queda</dt><dd className="tabular-nums">{pesos(c.despues)}</dd></div>
        </dl>
      </div>
      <div className={`${tarjeta} p-5 sm:p-7`}><l.corte.Lado e={e} /></div>
    </div>
    <Tecla className="mt-8" onClick={() => { scrollTo({ top: 0 }); poner(l.motor.siguiente(e)); }}>{e.jornada < TANDAS ? `${l.tanda} ${e.jornada + 1}` : l.corte.ultimo}</Tecla>
  </section>;
}

/** Panel de quien guía la mesa: correo de la persona invitada, sorpresas, deshacer y reglas. */
function Guia<E extends Base>({ l, e, cerrar, poner, deshacer, otra }: ConLibreto<E> & Paso<E> & { cerrar: () => void; deshacer: (() => void) | null; otra: () => void }) {
  const [x, setX] = useState({ de: "", asunto: "", cuerpo: "", para: "prensa" }), [seguro, setSeguro] = useState(false), caja = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = caja.current; d?.showModal(); return () => d?.close(); }, []);
  const abierta = e.fase === "correos", usadas = new Set(e.bitacora.map((b) => b.id));
  return <dialog ref={caja} onClose={cerrar} aria-label="Quien guía" className="m-0 ml-auto h-dvh max-h-none w-full max-w-xl overflow-y-auto border-l border-white/15 bg-[#0b0b12] p-5 text-[#f6f3ec] backdrop:bg-black/70 sm:p-8">
    <div className="flex items-center justify-between"><h2 className={`${display} text-2xl font-bold`}>Quien guía</h2><button type="button" onClick={cerrar} className="min-h-11 px-2 text-zinc-400 hover:text-white">Cerrar</button></div>
    <ul className="mt-4 grid gap-2 text-sm leading-relaxed text-zinc-300"><li>Lee el correo en voz alta y haz la pregunta. No des tu opinión.</li><li>Que hable primero quien menos ha hablado.</li><li>Cuando haya tarjeta para una persona, cuida que los demás sí cierren los ojos. Nadie está obligado a contar lo que leyó.</li><li>Tres minutos por correo. Si se traban, votan.</li></ul>
    <h3 className="mt-8 text-lg font-bold">Correo de la persona invitada</h3>
    {!abierta ? <p className="mt-2 text-sm text-zinc-500">Se puede mandar mientras contestan correos.</p> : e.extras.length >= 2 ? <p className="mt-2 text-sm text-zinc-500">Ya hay dos esperando respuesta.</p> : <form className="mt-3 grid gap-3" onSubmit={(v) => { v.preventDefault(); const n = l.motor.agregarExtra(e, x); if (n !== e) { poner(n); cerrar(); } }}>
      <input value={x.de} maxLength={40} onChange={(v) => setX({ ...x, de: v.target.value })} placeholder="Quién escribe (un cliente, un proveedor…)" aria-label="Quién escribe" className={campo} />
      <input required value={x.asunto} maxLength={70} onChange={(v) => setX({ ...x, asunto: v.target.value })} placeholder="Asunto" aria-label="Asunto" className={campo} />
      <textarea required value={x.cuerpo} maxLength={600} rows={4} onChange={(v) => setX({ ...x, cuerpo: v.target.value })} placeholder="¿Qué necesita o de qué se queja?" aria-label="Mensaje" className={campo} />
      <select value={x.para} onChange={(v) => setX({ ...x, para: v.target.value })} aria-label="Para quién" className={campo}>{LISTA_PUESTOS.map((k) => <option key={k} value={k}>Para {l.puestos[k].nombre}</option>)}</select>
      <Tecla type="submit">Mandar a la bandeja</Tecla></form>}
    <h3 className="mt-8 text-lg font-bold">Sorpresas</h3>
    <div className="mt-3 grid gap-3">{l.motor.sorpresas.map((s) => <button key={s.id} type="button" disabled={!abierta || usadas.has(s.id)} onClick={() => { poner(l.motor.lanzarSorpresa(e, s.id)); cerrar(); }} className="mi-press rounded-xl border border-white/15 p-3 text-left disabled:opacity-40"><b>{s.nombre}</b><span className="block text-sm text-zinc-400">{s.paso}</span></button>)}</div>
    <div className="mt-8 flex flex-wrap gap-3 border-t border-white/10 pt-6">
      <Tecla tono="noche" disabled={!deshacer} onClick={() => { deshacer?.(); cerrar(); }}>Deshacer lo último</Tecla>
      {seguro ? <Tecla tono="papel" onClick={otra}>Sí, borrar la partida</Tecla> : <Tecla tono="noche" onClick={() => setSeguro(true)}>Empezar de nuevo</Tecla>}</div>
    <p className="mt-6 text-xs leading-relaxed text-zinc-500">La partida vive solo en este navegador. Los correos que escribe la mesa los lee una IA para contestar como el personaje; no se guardan.</p>
  </dialog>;
}

/** Un juego de mesa completo. Todo lo propio de cada juego llega en su libreto. */
export default function Mesa<E extends Base>({ l }: ConLibreto<E>) {
  const [e, setE] = useState<E | null>(null), [previa, setPrevia] = useState<E | null>(null), [antes, setAntes] = useState<E | null>(null), [guia, setGuia] = useState(false), [vuelta, setVuelta] = useState(0), [listo, setListo] = useState(false);
  const clave = l.id === "club" ? "nasus_academia_futbol" : `nasus_academia_${l.id}`, leer = l.motor.leer;
  useEffect(() => { const t = setTimeout(() => { try { setPrevia(leer(localStorage.getItem(clave))); } catch { /* sin almacenamiento se juega igual */ } setListo(true); }, 0); return () => clearTimeout(t); }, [clave, leer]);
  const guardar = (x: E | null) => { try { if (x) localStorage.setItem(clave, JSON.stringify(x)); else localStorage.removeItem(clave); } catch { /* igual */ } };
  const poner = (x: E) => { if (x === e) return; setAntes(e); setE(x); guardar(x); };
  const otra = () => { guardar(null); setE(null); setPrevia(null); setAntes(null); setGuia(false); scrollTo({ top: 0 }); };
  return <div data-clarity-mask="True" className="min-h-dvh bg-[#050508] text-[#f6f3ec]" style={{ "--club": e?.club.color ?? COLORES[0] } as CSSProperties}>
    {!e ? (listo && <Inicio l={l} previa={previa} empezar={(x) => { scrollTo({ top: 0 }); poner(x); }} seguir={() => previa && poner(previa)} />) : <>
      <header className="sticky top-0 z-10 border-b border-white/10 bg-[#050508] px-4 py-3 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className={`flex items-center gap-3 ${e.fase === "partido" ? "" : "mb-3"}`}><l.Insignia {...e.club} className="h-9 sm:h-11" /><p className={`${display} min-w-0 flex-1 truncate text-lg font-bold sm:text-2xl`}>{e.club.nombre}</p>
            <button type="button" onClick={() => setGuia(true)} className="min-h-11 rounded-lg border border-white/15 px-3 text-sm text-zinc-300 hover:border-white/40">Quien guía</button></div>
          {e.fase !== "partido" && <Marcador l={l} e={e} />}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
        {e.fase === "correos" && <Correos key={`${e.jornada}-${vuelta}`} l={l} e={e} poner={poner} />}
        {e.fase === "previa" && <l.Previa key={e.jornada} e={e} poner={poner} />}
        {e.fase === "partido" && <l.Pasa key={e.jornada} e={e} poner={poner} />}
        {e.fase === "corte" && <CorteCaja l={l} e={e} poner={poner} />}
        {e.fase === "final" && <Final l={l} e={e} otra={otra} />}
      </main>
      {guia && <Guia l={l} e={e} cerrar={() => setGuia(false)} poner={(x) => { poner(x); setVuelta(vuelta + 1); }} deshacer={antes ? () => { setE(antes); guardar(antes); setAntes(null); setVuelta(vuelta + 1); } : null} otra={otra} />}
    </>}
  </div>;
}
