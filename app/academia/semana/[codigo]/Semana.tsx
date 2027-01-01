"use client";

import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Escena from "@/app/_ui/Escena";
import { PUESTOS, pesos, type Puesto } from "@/lib/academia/puestos";
import type { Accion, Vista } from "@/lib/academia/semana";
import type { EntregaBasica } from "@/lib/academia/resultado-store";
import { alCalendario } from "@/lib/academia/calendario";
import { diaDe, nombreDia, semanaDe } from "@/lib/academia/dias";
import { fecha, franja, hora } from "@/lib/academia/horario";
import { QUIEN_VE, SE_BORRA } from "@/lib/academia/niveles";
import { CAMBIOS, FUE, type Cambia, type Fue } from "@/lib/academia/porque";
import { fotoDe } from "@/lib/academia/fotos";
import Cancha from "../../futbol/Cancha";
import Basica from "../../_ui/Basica";
import Cara from "../../_ui/Cara";
import Dibujo from "../../_ui/Dibujo";
import Imprimir from "../../_ui/Imprimir";
import Lugar, { type Cuadro } from "../../_ui/Lugar";
import { Escudo, Rotulo, Tecla, Toques, campo, display, tarjeta } from "../../_ui/Piezas";
import { MientrasNoEstabas, Ofrecer, Racha, TusAparatos, YaJuego, useAvisos, type Clave } from "./Avisos";
import { lista, opcion } from "./Juegos";
import Junta, { Barra, Invitacion, useJunta, type Sala } from "./Junta";
import { EnOtro, Franja, Llamar, Perdidas, Reunion, Timbre, Voces, useAncha, useTelefono, type Tel } from "./Llamada";
import PedirFirma, { type Firmas } from "./PedirFirma";
import Pendientes, { Cerrados, venceHoy } from "./Pendientes";
import { Armar, MiTaller, Traia, Visita, faltaTaller, piezas } from "./Taller";
import Tiki, { Mueven, Suyos } from "./Tiki";

type Puerta = { dentro: false; club: { nombre: string; color: string }; cuadro: Cuadro | null; terminada: boolean; puestos: { puesto: Puesto; nombre: string; hace: string; libre: boolean }[] };
type Lectura = { cumple: boolean[]; respuesta: string; consejo: string; trae: string[] };
type Resp = Partial<Puerta> & { dentro?: boolean; vista?: Vista; error?: string; lectura?: Lectura; pausa?: "tono" | "cuidado" };
type Hacer = (x: Accion) => Promise<boolean>;
/** La clave de una sala que alguien escaneó con la cámara. */
type Escaneada = { id: string; clave: string } | null;
/** Lo que se le contesta a quien escribió algo que no se puede mandar. Aquí nunca se dice que alguien más se enteró. */
const PAUSA = {
  tono: "Así no se lo puedes mandar. Escríbelo de otra forma.",
  cuidado: "Esto suena a algo tuyo y es más importante que el juego. Platícalo hoy con alguien de confianza. También puedes llamar gratis, a cualquier hora, a la Línea de la Vida: 800 911 2000. Si hay peligro ahorita, marca 911.",
};
/** Cómo firmó cada quien, dicho para leerse de corrido. */
function comoFue(a: Vista["acuerdos"][number], yo: Puesto): string {
  const f = a.firman.filter((x) => x.forma), juntos = f.every((x) => x.forma === "persona"), quien = (x: (typeof f)[number]) => (x.puesto === yo ? "tú" : x.nombre);
  return `${a.junta!.minutos} minutos juntos${juntos ? ", en persona" : ""}. ${f.length > 1 ? "Firmaron" : "Firmó"} ${lista(f.map((x) => (x.forma === "becario" ? `el becario por ${x.nombre}` : juntos ? quien(x) : `${quien(x)} ${x.forma === "persona" ? "en persona" : "por llamada"}`)))}.`;
}

/** Por qué hoy no se puede ir con esa persona a que firme; vacío si sí se puede. */
function lejos(v: Vista, q: Puesto): string {
  const o = v.equipo.find((x) => x.puesto === q);
  return v.yo.lugar === "casa" ? "Hoy trabajas desde casa: solo se firma a distancia." : o?.lugar === "casa" ? `${o.apodo} trabaja desde casa: tiene que contestar desde su celular.` : "";
}
/** Alguien te dice algo: su cara, quién es y qué dijo. */
const Dice = ({ v, de, antes = "", children }: { v: Vista; de: string; antes?: string; children: ReactNode }) => {
  const q = v.equipo.find((x) => x.apodo && (de === x.apodo || de === `Comiendo con ${x.apodo}`));
  return <li className={`${tarjeta} flex gap-3 p-4`}><Cara de={de} jugador={q?.apodo} color={v.club.color} /><div className="min-w-0"><p className="text-sm text-zinc-400">{antes}{de}</p><p className="mt-1 text-base leading-relaxed">{children}</p></div></li>;
};
const Dicen = ({ v }: { v: Vista }) => <ul className="grid gap-3">{v.yo.avisos.map((a, i) => <Dice key={i} v={v} de={a.de}>{a.texto}</Dice>)}</ul>;

function Entrada({ p, firmas, sala, entrar, juntar }: { p: Puerta; firmas: Firmas; sala: Escaneada; entrar: (puesto: Puesto, apodo: string) => Promise<boolean>; juntar: (clave: string) => Promise<boolean> }) {
  const [puesto, setPuesto] = useState<Puesto | null>(null), [apodo, setApodo] = useState(""), escaneadas = Object.entries(firmas) as [Puesto, string][];
  return <main className="mx-auto max-w-xl px-5 py-10">
    {p.cuadro ? <Lugar c={p.cuadro} color={p.club.color} nombre={p.club.nombre} aficion={40} animo={50} className="rounded-2xl" /> : <Escudo {...p.club} className="h-24" />}<h1 className={`${display} mt-5 text-4xl font-bold leading-tight`}>{p.club.nombre}</h1>
    {escaneadas.map(([k, c]) => <p key={k} className="mt-5 rounded-xl border-2 border-[#c4a882] p-4 text-base">Escaneaste la firma de {p.puestos.find((x) => x.puesto === k)?.nombre}: <b className="font-pixel text-xl">{c}</b>. Si ya estás jugando en otro navegador, escríbela ahí.</p>)}
    {sala && <p className="mt-5 rounded-xl border-2 border-[#c4a882] p-4 text-base">Escaneaste una sala de juntas. Si ya estás jugando en otro navegador, escribe ahí estos números: <b className="font-pixel text-xl">{sala.clave}</b></p>}
    {p.terminada ? <p className="mt-3 text-lg text-zinc-400">Esta partida ya terminó.</p> : <><p className="mt-3 text-lg text-zinc-300">Hoy es tu primer día. ¿Cuál es tu puesto?</p>
      <div className="mt-6 grid gap-3">{p.puestos.map((x) => <button key={x.puesto} type="button" disabled={!x.libre} aria-pressed={puesto === x.puesto} onClick={() => setPuesto(x.puesto)} className={`${opcion} ${puesto === x.puesto ? "!border-[var(--club)]" : ""}`}>{x.nombre}<span className="block text-sm font-normal text-zinc-400">{x.libre ? x.hace : "Ocupado"}</span></button>)}</div>
      <form className="mt-6" onSubmit={(x) => { x.preventDefault(); if (puesto) void entrar(puesto, apodo); }}>
        <div className="flex items-end gap-3"><label className="block flex-1 text-base">Tu apodo<input value={apodo} maxLength={16} autoComplete="off" onChange={(x) => setApodo(x.target.value)} className={`${campo} mt-2`} /></label>{apodo.trim() && <Cara jugador={apodo.trim()} color={p.club.color} className="mi-entra h-[52px] w-[52px]" />}</div>
        <p className="mt-2 text-sm text-zinc-400">Un apodo, no tu nombre completo.</p>
        <div className={`${tarjeta} mt-5 p-4`}><Rotulo>Quién ve qué</Rotulo><dl className="mt-3 grid gap-3 text-base leading-snug">{QUIEN_VE.map(([quien, que]) => <div key={quien}><dt className="font-bold">{quien}</dt><dd className="text-zinc-300">{que}</dd></div>)}</dl><p className="mt-3 text-sm text-zinc-400">{SE_BORRA}</p></div>
        <Tecla type="submit" className="mt-5 w-full" disabled={!puesto || !apodo.trim()}>Empezar a trabajar</Tecla></form></>}
    {p.puestos.some((x) => !x.libre) && <YaJuego entrar={juntar} abierto={p.puestos.every((x) => !x.libre)} />}
  </main>;
}

/** Cuándo se juega la siguiente, y todas las que faltan en el calendario de su celular. */
function Siguiente({ v, codigo, antes }: { v: Vista; codigo: string; antes: string }) {
  if (!v.abreEn) return null;
  const n = v.faltan.length;
  return <section className="rounded-xl border-l-4 border-[var(--club)] bg-white/[0.04] p-4 text-left"><p className="text-base text-zinc-300">{antes}</p><p className={`${display} mt-1 text-2xl font-bold leading-tight first-letter:uppercase`}>{fecha(v.abreEn)}</p><p className="mt-1 text-lg">{franja(v.abreEn, v.dura)}</p>
    <button type="button" onClick={() => alCalendario("sesiones", { id: codigo, titulo: v.club.nombre, donde: "Con tu equipo", cuerpo: "Entra aquí:", horas: v.faltan, dura: v.dura, antes: 15 })} className="mt-2 min-h-11 text-left text-base text-zinc-300 underline">{n > 1 ? `Apuntar las ${n} en mi calendario` : "Apuntarla en mi calendario"}</button></section>;
}
/** Lo que le queda al día. En uno largo basta la hora de cierre. */
function Quedan({ cierra }: { cierra: number }) {
  const [ahora, setAhora] = useState(0);
  useEffect(() => { const va = () => setAhora(Date.now()), t0 = setTimeout(va, 0), t = setInterval(va, 15_000); return () => { clearTimeout(t0); clearInterval(t); }; }, []);
  const m = Math.ceil((cierra - ahora) / 60_000);
  return <span className={ahora && m <= 15 ? "font-bold text-[#c4a882]" : ""}>{!ahora || m > 180 ? `cierra ${hora(cierra)}` : m > 0 ? `cierra en ${m < 60 ? "" : `${Math.floor(m / 60)} h `}${m < 60 || m % 60 ? `${m % 60} min` : ""}`.trim() : "ya dio la hora"}</span>;
}

function Espera({ v, codigo, ofrece }: { v: Vista; codigo: string; ofrece: ReactNode }) {
  const todos = [{ puesto: v.yo.puesto, cargo: v.cargo, apodo: v.yo.apodo as string | null }, ...v.equipo];
  return <main className="mx-auto max-w-xl px-5 py-12 text-center">{v.cuadro ? <Foto v={v} /> : <Escudo {...v.club} className="mx-auto h-28" />}<h1 className={`${display} mt-6 text-3xl font-bold`}>{v.yo.apodo}, ya tienes tu lugar</h1><p className="mt-2 text-lg text-zinc-400">{v.club.nombre}</p>
    <ul className="mt-8 grid gap-2 text-left">{todos.map((q) => <li key={q.puesto} className={`${tarjeta} flex items-center gap-3 p-3 ${q.apodo ? "" : "opacity-50"}`}>{q.apodo ? <Cara jugador={q.apodo} color={v.club.color} className="mi-entra h-12 w-12" /> : <span className="h-12 w-12 shrink-0 rounded-lg border-2 border-dashed border-white/20" />}<span className="min-w-0"><b className="block">{q.apodo ?? "Libre"}</b><span className="text-sm text-zinc-400">{q.cargo}</span></span></li>)}</ul>
    <div className="mt-8">{v.abreEn ? <Siguiente v={v} codigo={codigo} antes="Empiezan el" /> : <p className="text-zinc-400">{v.ritmo === "real" ? "Falta que quien guía escoja el día." : "Esperen a que quien guía abra el primer día."}</p>}</div>
    <div className="mt-8">{ofrece}</div></main>;
}

/** El lugar de trabajo como está hoy. En el periódico sale sin color. */
const Foto = ({ v, foto = false, fiesta = false, className = "rounded-2xl" }: { v: Vista; foto?: boolean; fiesta?: boolean; className?: string }) => (v.cuadro ? <Lugar c={v.cuadro} color={v.club.color} nombre={v.club.nombre} aficion={v.aficion} animo={v.animo} pedido={v.pedido} foto={foto} fiesta={fiesta} className={className} /> : null);
/** En la bodega no hay periódico: cada mañana alguien escribe en el pizarrón y nadie sabe quién. */
const Pizarron = ({ v, d }: { v: Vista; d: NonNullable<Vista["diario"]> }) => <article className="rounded-lg border-[10px] border-[#8a8a99] bg-[#fbfbf8] p-5 text-[#15306b]"><p className="flex flex-wrap justify-between gap-x-3 text-sm"><b className="whitespace-nowrap">{v.periodico}</b><span>{nombreDia(d.dia)}</span></p><h2 className={`${display} mt-3 text-balance text-3xl font-bold leading-tight`}>{d.titular}</h2><p className="mt-3 text-lg leading-snug text-[#2a2a38]">{d.nota}</p><p aria-hidden="true" className="mt-4 flex gap-1.5">{["#15306b", "#b3261e", "#1f7a4a"].map((c) => <span key={c} className="h-1.5 w-9 rounded-full" style={{ background: c }} />)}</p></article>;
/** Con foto, si ya hay una para ese titular; si no, el dibujo de la empresa. Se dice siempre que es una simulación: también eso se aprende. */
function Periodico({ v }: { v: Vista }) {
  const d = v.diario!, foto = fotoDe(d.foto, v.cuadro?.lugar); if (v.cuadro?.bodega) return <Pizarron v={v} d={d} />;
  return <article className="bg-[#f6f3ec] p-5 text-[#0d0d14]"><p className="flex justify-between gap-3 border-b-2 border-[#0d0d14] pb-1 text-xs uppercase tracking-widest"><b>{v.periodico}</b><span>{nombreDia(d.dia)}</span></p><h2 className={`${display} mt-3 text-balance text-2xl font-bold leading-tight sm:text-3xl`}>{d.titular}</h2>{foto ? <figure className="mt-3"><img src={foto.src} alt={foto.de} width={1200} height={675} className="h-auto w-full bg-[#d8d2c4] contrast-125 grayscale" /><figcaption className="mt-1 text-[11px] text-[#5b5648]">Simulación: esta foto la hizo una IA.</figcaption></figure> : v.cuadro && <Foto v={v} foto className="mt-3" />}<p className="mt-2 text-base leading-relaxed">{d.nota}</p></article>;
}

function Llegada({ v, hacer, ofrece }: { v: Vista; hacer: Hacer; ofrece: ReactNode }) {
  return <main className="mi-entra mx-auto max-w-xl px-5 py-8">
    {!v.diario && <Foto v={v} className="mb-6 rounded-2xl" />}
    <Rotulo>{nombreDia(v.dia)}</Rotulo><h1 className={`${display} mt-2 text-3xl font-bold leading-tight sm:text-4xl`}>{v.dia === v.dias ? v.ultimo : `${v.saludo}, ${v.yo.apodo}`}</h1>
    <MientrasNoEstabas v={v} hora={hora} />
    {v.diario && <div className="mt-6"><Periodico v={v} /></div>}
    {v.yo.avisos.length > 0 && <div className="mt-5"><Dicen v={v} /></div>}
    <h2 className="mt-8 text-xl font-bold">¿Desde dónde trabajas hoy?</h2>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <button type="button" onClick={() => hacer({ a: "fichar", lugar: "oficina" })} className={`${opcion} overflow-hidden !p-0`}><Escena dibujo="personas" className="h-24 w-full" /><span className="block p-4">Oficina · 8 horas<span className="block text-sm font-normal text-zinc-400">Pierdes dos en el camino. Te enteras de lo que se dice y puedes arreglar las cosas de frente.</span></span></button>
      <button type="button" disabled={v.yo.sinCasa} onClick={() => hacer({ a: "fichar", lugar: "casa" })} className={`${opcion} overflow-hidden !p-0`}><Escena dibujo="ventana" className="h-24 w-full" /><span className="block p-4">Casa · 10 horas<span className="block text-sm font-normal text-zinc-400">{v.yo.sinCasa ? "Hoy no: Don Rubén te quiere ver." : "Avanzas más en lo tuyo. A las juntas entras por llamada, te cuestan horas y nadie te ve trabajar."}</span></span></button>
    </div>
    <div className="mt-8">{ofrece}</div>
  </main>;
}

function Hoy({ v, hacer, escribir, lectura, firmas, juntas, ofrece }: { v: Vista; hacer: Hacer; escribir: (t: string) => Promise<string>; lectura: Lectura | null; firmas: Firmas; juntas: ReactNode; ofrece: ReactNode }) {
  const t = v.tarea!, [texto, setTexto] = useState(""), [mandando, setMandando] = useState(false), [nota, setNota] = useState(""), [marca, setMarca] = useState([false, false, false]);
  const finanzas = v.equipo.find((x) => x.puesto === "finanzas"), nombreF = finanzas?.apodo ?? "Finanzas", aDistancia = lejos(v, "finanzas") || (finanzas?.lugar ? "" : `${nombreF} no ha llegado hoy. Si llega, le va a aparecer tu petición.`);
  return <div className="grid gap-6">
    {juntas}
    {v.yo.avisos.length > 0 && <Dicen v={v} />}
    {v.yo.meta && !v.yo.listo && <p className="border-l-4 border-[#c4a882] pl-4 text-base leading-snug text-zinc-200">La última vez dijiste que ibas a <b>{CAMBIOS[v.yo.meta].iba}</b>.</p>}
    <section><Rotulo>Solo tú lo sabes</Rotulo><ul className="mt-3 grid gap-3">{v.notas.map((n) => <Dice key={n.texto} v={v} de={n.de} antes={n.oficina ? "Se oye · " : ""}>{n.texto}</Dice>)}</ul></section>
    <section><Rotulo>Tu trabajo de hoy</Rotulo>
      <div className={`${tarjeta} mt-3 p-4 sm:p-5`}><div className="flex items-center gap-3"><Cara de={t.de} color={v.club.color} className="h-16 w-16" /><div className="min-w-0"><p className="text-sm text-zinc-400">{t.de}</p><h2 className={`${display} mt-1 text-2xl font-bold leading-tight`}>{t.asunto}</h2></div></div><p className="mt-4 text-base leading-relaxed text-zinc-200">{t.cuerpo}</p></div>
      {t.estado === "hecha" ? <div className="mi-entra mt-4">
        {lectura && <div className="mb-4 rounded-2xl rounded-tl-none border border-[#00f2ff]/40 bg-[#00f2ff]/5 p-4"><p className="text-base leading-relaxed">{lectura.respuesta}</p>
          <div className="mt-3"><Traia x={lectura.trae.map((texto, i) => ({ texto, si: lectura.cumple[i] }))} /></div>
          {lectura.consejo && <p className="mt-3 text-sm text-[#c4a882]">{lectura.consejo}</p>}</div>}
        {t.arma?.faltaba && <div className="mb-4 rounded-2xl bg-white/[0.05] p-4"><p className="mb-2 text-sm text-zinc-400">Lo que hacía falta decir</p><Traia x={t.arma.faltaba} /></div>}
        <p className="border-l-4 border-[var(--club)] pl-4 text-lg font-bold leading-snug">{t.paso}</p></div>
      : t.estado === "permiso" ? <div className="mt-4 rounded-2xl border-2 border-[#c4a882]/60 p-4">
        <p className="text-lg font-bold">Este gasto lo autoriza Finanzas</p>
        {aDistancia ? <p className="mt-1 text-base text-zinc-300">{aDistancia}</p> : <><p className="mt-1 text-base text-zinc-300">Ve con {nombreF} y convéncele. Si te dice que sí, te da su firma de hoy. También puede contestarte desde su celular.</p>
          <PedirFirma de="finanzas" nombre={nombreF} firmas={firmas} boton="Ya me dijo que sí" enviar={(codigo) => hacer({ a: "permiso", codigo })} /></>}
        <button type="button" onClick={() => hacer({ a: "retirar" })} className="mt-3 min-h-11 text-sm text-zinc-400 underline">Mejor elijo otra cosa</button></div>
      : t.estado === "revisar" ? <div className="mt-4"><p className="text-base text-zinc-300">Léelo otra vez con calma. ¿Tu correo trae esto?</p>{texto && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-white/[0.05] p-4 text-base">{texto}</p>}<div className="mt-3 grid gap-2">{t.escribe!.trae!.map((x, i) => <label key={x} className="flex gap-3 rounded-xl border border-white/10 p-3 text-base"><input type="checkbox" checked={marca[i]} onChange={() => setMarca(marca.map((m, k) => k === i ? !m : m))} className="mt-1 h-5 w-5 shrink-0 accent-[#00f2ff]" />{x}</label>)}</div><Tecla className="mt-4 w-full" onClick={() => hacer({ a: "revisar", cumple: marca })}>Mandarlo así</Tecla></div>
      : t.opciones ? <div className="mt-4 grid gap-3">{t.opciones.map((o) => <button key={o.i} type="button" disabled={v.yo.listo || o.horas > v.yo.horas} onClick={() => hacer({ a: "tarea", i: o.i })} className={opcion}>{o.texto}<span className="mt-1 block text-sm font-normal text-zinc-400">{o.horas} {o.horas === 1 ? "hora" : "horas"}{o.permiso ? " · necesita a Finanzas" : ""}</span></button>)}</div>
      : t.arma ? <Armar key={v.dia} v={v} hacer={hacer} />
      : <form className="mt-4" onSubmit={async (x) => { x.preventDefault(); setMandando(true); setNota(await escribir(texto)); setMandando(false); }}>
        <label className="text-base font-bold">{t.escribe!.pide}<span className="block text-sm font-normal text-zinc-400">{t.horas} horas. Quien contesta es una IA: no escribas datos tuyos de verdad.</span><textarea value={texto} maxLength={900} rows={6} disabled={mandando || v.yo.listo} onChange={(x) => { setTexto(x.target.value); setNota(""); }} className={`${campo} mt-3 font-normal leading-relaxed`} /></label>
        <p role="status" className="min-h-6 text-sm text-[#c4a882]">{nota}</p><Tecla type="submit" className="w-full" disabled={mandando || v.yo.listo || v.yo.horas < t.horas || texto.trim().length < 25}>{mandando ? <><span className="mi-anillo mr-2" />Lo está leyendo…</> : "Enviar"}</Tecla></form>}
    </section>
    <Pendientes v={v} hacer={hacer} />
    <Visita v={v} hacer={hacer} />
    <MiTaller v={v} hacer={hacer} />
    {v.finanzas && <Finanzas v={v} f={v.finanzas} hacer={hacer} />}
    {ofrece}
  </div>;
}

function Finanzas({ v, f, hacer }: { v: Vista; f: NonNullable<Vista["finanzas"]>; hacer: Hacer }) {
  const libre = v.caja - f.compromisos.reduce((s, [, n]) => s + n, 0), monto = "shrink-0 whitespace-nowrap tabular-nums";
  return <section><Rotulo>Tu escritorio</Rotulo>
    {f.permisos.map((x) => <div key={x.de} className="mi-entra mt-3 rounded-2xl border-2 border-[#c4a882]/60 p-4"><div className="flex gap-3"><Cara jugador={x.nombre} color={v.club.color} /><div><p className="text-lg font-bold leading-tight">{x.nombre} pide {pesos(x.monto)}</p><p className="mt-1 text-base text-zinc-300">{x.texto}</p></div></div><div className="mt-3 grid grid-cols-2 gap-3"><button type="button" onClick={() => hacer({ a: "autorizar", de: x.de, si: true })} className={opcion}>Autorizar</button><button type="button" onClick={() => hacer({ a: "autorizar", de: x.de, si: false })} className={opcion}>No</button></div></div>)}
    {f.gastos.map((g) => <div key={g.id} className="mi-entra mt-3 rounded-2xl border border-white/15 p-4"><p className="text-base">Recibo: comida de <b>{g.de}</b> con <b>{g.con}</b>, {pesos(g.monto)}</p><div className="mt-3 grid grid-cols-2 gap-3"><button type="button" onClick={() => hacer({ a: "gasto", id: g.id, si: true })} className={opcion}>{v.tipo === "club" ? "Lo paga el club" : "Lo paga la empresa"}</button><button type="button" onClick={() => hacer({ a: "gasto", id: g.id, si: false })} className={opcion}>Que lo pague {g.de}</button></div></div>)}
    <dl className="mt-3 grid gap-2 bg-[#f6f3ec] p-5 text-base text-[#0d0d14]"><div className="flex justify-between gap-3"><dt>En el banco</dt><dd className={`font-bold ${monto}`}>{pesos(v.caja)}</dd></div>{f.compromisos.map(([t, n]) => <div key={t} className="flex justify-between gap-3"><dt>{t}</dt><dd className={monto}>−{pesos(n)}</dd></div>)}<div className="flex justify-between gap-3 border-t-2 border-dashed border-[#0d0d14]/40 pt-2 text-lg font-bold"><dt>{libre < 0 ? "Falta" : "Libre de verdad"}</dt><dd className={monto}>{pesos(Math.abs(libre))}</dd></div>{f.debe > 0 && <div className="flex justify-between gap-3 text-[#a33227]"><dt>Aparte, se le debe al banco</dt><dd className={`font-bold ${monto}`}>{pesos(f.debe)}</dd></div>}</dl>
  </section>;
}

function Acuerdos({ v, hacer, invitar }: { v: Vista; hacer: Hacer; invitar: (a: Vista["acuerdos"][number]) => ReactNode }) {
  return <div className="grid gap-12">{v.acuerdos.map((a) => <section key={a.id}>
    <Rotulo>{a.cerrado ? "Cerrado" : "Por acordar"}</Rotulo><h2 className={`${display} mt-1 text-2xl font-bold leading-tight`}>{a.asunto}</h2><p className="mt-2 text-base leading-relaxed text-zinc-200">{a.cuerpo}</p>
    {a.sabes && <div className="mt-4 rounded-xl border-l-4 border-[var(--club)] bg-white/[0.05] p-4"><p className="text-sm text-zinc-400">Solo tú sabes esto</p><p className="mt-1 text-base font-bold leading-relaxed">{a.sabes}</p></div>}
    {a.cerrado ? <><p className="mi-entra mt-4 border-l-4 border-[#00f2ff] pl-4 text-lg font-bold leading-snug">{a.opcion !== null && a.cerrado.decidido && <span className="block text-sm font-normal text-zinc-400">{a.opciones[a.opcion]}</span>}{a.cerrado.paso}</p>
      {a.junta && <p className="mt-3 text-sm text-zinc-400">{comoFue(a, v.yo.puesto)}</p>}</>
    : a.solo ? <><p className="mt-5 text-base text-zinc-300">Hoy no hay nadie más en la oficina: te toca decidir.</p><div className="mt-3 grid gap-3">{a.opciones.map((o, i) => <button key={o} type="button" onClick={() => hacer({ a: "decidir", id: a.id, i })} className={opcion}>{o}</button>)}</div></>
    : <><p className="mt-5 text-sm text-zinc-400">Lo que está en juego</p><ul className="mt-2 grid gap-2">{a.opciones.map((o) => <li key={o} className={`${tarjeta} p-3 text-base leading-snug`}>{o}</li>)}</ul>
      <p className="mt-4 text-sm text-zinc-400">{a.minimo ? `Firman al menos ${a.minimo} de` : "Firman"} {lista(a.firman.map((f) => `${f.puesto === v.yo.puesto ? "tú" : f.nombre}${f.vacante ? " (vacante)" : f.lugar ? "" : " (no ha llegado)"}`))}.</p>
      <div className="mt-4">{invitar(a)}</div></>}
  </section>)}{!v.acuerdos.length && <p className="text-zinc-400">Hoy no hay nada que acordar.</p>}</div>;
}

function Equipo({ v, hacer, firmas, tel }: { v: Vista; hacer: Hacer; firmas: Firmas; tel: Tel }) {
  const [con, setCon] = useState<Puesto | null>(null), enCasa = v.yo.lugar === "casa", hay = v.equipo.filter((q) => q.apodo).map((q) => q.puesto), en = tel.f.v?.enLinea ?? [];
  return <div>{hay.length > 1 && <section className="mb-6"><Rotulo>Hablen</Rotulo><div className="mt-3 grid grid-cols-2 gap-3"><Llamar {...tel} a={hay} voz="Llamar a todos" video="Vernos todos" className={`${opcion} !p-3 !text-sm`} /></div><p className="mt-2 text-sm text-zinc-400">Puedes seguir trabajando mientras hablan. No se graba.</p></section>}
    <p className="text-base leading-relaxed text-zinc-300">{enCasa ? "Hoy trabajas desde casa: no hay comidas. Sí puedes echarle la mano a alguien." : "Salir a comer cuesta 2 horas y $700. Salgan de verdad: ahí es donde se cuentan las cosas."}</p>
    <ul className="mt-5 grid gap-4">{v.equipo.map((q) => <li key={q.puesto} className={`${tarjeta} p-4`}><div className="flex items-center gap-3">{q.apodo ? <Cara jugador={q.apodo} color={v.club.color} /> : <span className="h-12 w-12 shrink-0 rounded-lg border-2 border-dashed border-white/20" />}<div className="min-w-0 flex-1"><p className="text-lg font-bold leading-tight">{q.apodo ?? "Vacante"}</p><p className="text-sm text-zinc-400">{q.cargo}</p></div><p className="text-right text-sm text-zinc-400">{q.listo ? "Ya terminó" : q.lugar === "oficina" ? "En la oficina" : q.lugar === "casa" ? "En casa" : q.apodo ? "No ha llegado" : ""}{en.includes(q.puesto) && <span className="flex items-center justify-end gap-1.5 text-[#00f2ff]"><span aria-hidden="true" className="h-2 w-2 bg-[#00f2ff]" />En línea</span>}</p></div>
      {q.apodo && <div className="mt-3 grid grid-cols-2 gap-3"><Llamar {...tel} a={[q.puesto]} className={`${opcion} !p-3 !text-sm`} /></div>}
      {q.lugar && !v.yo.listo && <div className={`mt-3 grid gap-3 ${enCasa ? "" : "grid-cols-2"}`}>{!enCasa && <button type="button" disabled={v.yo.comio || v.yo.horas < 2 || q.lugar === "casa"} onClick={() => setCon(con === q.puesto ? null : q.puesto)} className={`${opcion} !text-sm`}>{q.lugar === "casa" ? "Está en casa" : v.yo.comio ? "Ya comiste" : "Ir a comer"}</button>}<button type="button" disabled={v.yo.ayudo || q.listo || v.yo.horas < 2} onClick={() => hacer({ a: "ayudar", a_quien: q.puesto })} className={`${opcion} !text-sm`}>{v.yo.ayudo ? "Ya ayudaste" : "Darle 2 horas"}</button></div>}
      {con === q.puesto && !v.yo.comio && <><p className="mt-3 text-sm text-zinc-400">Pídele su firma de hoy para que quede el recibo.</p><PedirFirma de={q.puesto} nombre={q.apodo!} firmas={firmas} boton="Vamos" enviar={async (codigo) => { const s = await hacer({ a: "comer", con: q.puesto, codigo }); if (s) setCon(null); return s; }} /></>}</li>)}</ul></div>;
}

const LISTA_CAMBIOS = (Object.keys(CAMBIOS) as Cambia[]).map((k) => [k, CAMBIOS[k].yo] as const), LISTA_FUE = (Object.keys(FUE) as Fue[]).map((k) => [k, FUE[k]] as const);
function Yo({ v, codigo, hacer, aparatos }: { v: Vista; codigo: string; hacer: Hacer; aparatos: ReactNode }) {
  const [qr, setQr] = useState(""), [contar, setContar] = useState<number[]>([]), [seguro, setSeguro] = useState(false), [cambiaria, setCambiaria] = useState<Cambia | "">(""), [fue, setFue] = useState<Fue | "">("");
  useEffect(() => { let vivo = true; void QRCode.toDataURL(`${location.origin}/academia/semana/${codigo}#f=${v.yo.puesto}.${v.yo.firma}`, { margin: 1, width: 420 }).then((x) => { if (vivo) setQr(x); }).catch(() => {}); return () => { vivo = false; }; }, [codigo, v.yo.puesto, v.yo.firma]);
  const barra = (n: string, x: number) => <div><p className="flex justify-between text-sm text-zinc-400"><span>{n}</span><b className="text-[#f6f3ec] tabular-nums">{x}</b></p><div className="mt-1 flex gap-[2px]">{Array.from({ length: 10 }, (_, i) => <span key={i} className="h-2 flex-1" style={{ background: x > i * 10 + 4 ? (x < 35 ? "#c4a882" : "var(--club)") : "#22222e" }} />)}</div></div>;
  const pendiente = v.tarea?.estado !== "hecha", taller = faltaTaller(v), sinCerrar = v.acuerdos.some((a) => a.mio && !a.cerrado), vencen = venceHoy(v), falta = pendiente || taller || sinCerrar || vencen.length > 0;
  return <div className="grid gap-8">
    <section className={`${tarjeta} p-5 text-center`}>{v.yo.lugar === "casa" ? <><Rotulo>Hoy trabajas desde casa</Rotulo><p className="mt-3 text-base leading-relaxed text-zinc-300">Nadie puede pedirte la firma de frente. A las juntas entras por llamada, y cada una te cuesta {v.yo.distancia === 1 ? "una hora" : "dos horas"}.</p></>
      : <><Rotulo>Tu firma de hoy</Rotulo><p className="font-pixel mt-2 text-5xl tracking-[0.2em]">{v.yo.firma}</p>{qr && <img src={qr} alt="Código con tu firma de hoy" className="mx-auto mt-4 h-44 w-44" />}<p className="mt-4 text-sm leading-relaxed text-zinc-400">{v.yo.puesto === "finanzas" ? "Autoriza gastos y comprueba comidas. Dásela solo a quien ya te convenció. Mañana cambia." : "Comprueba que fuiste a comer con alguien. Dásela de frente. Mañana cambia."}</p></>}</section>
    <section className="grid gap-4"><Rotulo>En el juego</Rotulo>{barra("Confianza de Don Rubén", v.yo.jefe)}{barra("Confianza del equipo", v.yo.equipo)}</section>
    <section><Rotulo>Tu reporte del día</Rotulo>{v.yo.listo ? <p className="mt-3 text-base text-zinc-300">Ya lo entregaste. Falta que cierre el día.</p> : <>
      <p className="mt-2 text-base text-zinc-300">Don Rubén solo sabe lo que tú le cuentes. Marca qué le dices.</p>
      <div className="mt-3 grid gap-2">{v.yo.hechos.map((h, i) => <label key={i} className="flex gap-3 rounded-xl border border-white/10 p-3 text-base leading-snug"><input type="checkbox" checked={contar.includes(i)} onChange={() => setContar(contar.includes(i) ? contar.filter((x) => x !== i) : [...contar, i])} className="mt-1 h-5 w-5 shrink-0 accent-[#00f2ff]" /><span>{h.texto}{h.delicado && <span className="block text-sm text-[#c4a882]">No le va a gustar.</span>}</span></label>)}{!v.yo.hechos.length && <p className="text-sm text-zinc-500">Todavía no haces nada hoy.</p>}</div>
      {falta && <p className="mt-3 text-sm text-[#c4a882]">{pendiente ? "Tu trabajo de hoy sigue sin hacerse. " : ""}{vencen.length ? `Hoy ${vencen.length > 1 ? "vencen" : "vence"} ${lista(vencen.map((x) => `«${x.asunto}»`))}. ` : ""}{taller ? `Todavía te falta «${v.taller!.nombre}». ` : ""}{sinCerrar ? "Falta una junta: puedes entregar y luego ir, pero ve." : ""}</p>}
      <div className="mt-8 grid gap-6"><Rotulo>Antes de irte</Rotulo>
        {v.yo.meta && <Toques pregunta={`Dijiste que ibas a ${CAMBIOS[v.yo.meta].iba}. ¿Cómo te fue con eso?`} de={LISTA_FUE} elegido={fue} elegir={setFue} />}
        <Toques pregunta={v.dia === v.dias ? "Si volvieran a empezar, ¿qué cambiarías?" : "Si repitieras el día, ¿qué cambiarías?"} de={LISTA_CAMBIOS} elegido={cambiaria} elegir={setCambiaria} /></div>
      <Tecla className="mt-6 w-full" disabled={!cambiaria || (!!v.yo.meta && !fue)} onClick={() => { if (falta && !seguro) setSeguro(true); else if (cambiaria) void hacer({ a: "reporte", contar, cambia: cambiaria, ...(fue ? { fue } : {}) }); }}>{seguro ? "Sí, terminar así" : "Terminar mi día"}</Tecla><p className="mt-3 text-sm text-zinc-400">Lo que contestes aquí sale en tu resultado.</p></>}</section>
    {aparatos}
  </div>;
}

const miles = (n: number) => n.toLocaleString("es-MX");
/** Cuánto va del pedido grande y cuánto avanzó hoy. */
function Pedido({ v }: { v: Vista }) {
  const p = v.pedido!, hoy = p.van - p.antes, llenos = Math.floor((p.van / p.de) * 20);
  return <section className={`${tarjeta} p-4`}><p className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="text-sm text-zinc-400">{v.cuadro?.bodega ? "El pedido de Grupo Candil" : "El pedido de la fiesta"}</span><span className="font-pixel text-xl tabular-nums">{miles(p.van)} de {miles(p.de)}</span></p>
    <div className="mt-2 flex gap-[2px]" aria-hidden="true">{Array.from({ length: 20 }, (_, i) => <span key={i} className={`h-3 flex-1 ${i < llenos ? "bg-[var(--club)]" : "bg-[#22222e]"}`} />)}</div>
    {hoy !== 0 && <p className={`mt-2 text-sm font-bold ${hoy > 0 ? "text-[#00f2ff]" : "text-[#c4a882]"}`}>{hoy > 0 ? "+" : "−"}{piezas(Math.abs(hoy), v.cuadro?.cosas)} hoy</p>}</section>;
}
/** Lo que se te venció ya salió arriba con su nombre: aquí solo se repite si costó dinero. */
const Cuentas = ({ v }: { v: Vista }) => <ul className="mt-4 grid gap-2">{v.noche.filter((x) => x.monto !== undefined || !v.pendientes?.some((y) => y.fin?.paso === x.texto)).map((x, i) => <li key={i} className="flex justify-between gap-4 border-b border-white/10 pb-2 text-base"><span>{x.texto}</span>{x.monto !== undefined && <b className={`shrink-0 whitespace-nowrap tabular-nums ${x.monto > 0 ? "text-[#00f2ff]" : "text-[#c4a882]"}`}>{x.monto > 0 ? "+" : ""}{pesos(x.monto)}</b>}</li>)}</ul>;
function Noche({ v, codigo }: { v: Vista; codigo: string }) {
  // Con horario fijo, un día al que no llegó nadie no se pierde.
  if (v.pospuesto) return <main className="mi-entra mx-auto max-w-xl px-5 py-12"><Escudo {...v.club} className="h-24" /><h1 className={`${display} mt-6 text-3xl font-bold leading-tight sm:text-4xl`}>Hoy no llegó nadie</h1><p className="mt-3 text-lg leading-relaxed text-zinc-300">{v.abreEn ? "No se perdió nada: el becario les guardó el día completo." : "Ya van dos veces seguidas. Falta que quien guía escoja otra fecha."}</p><div className="mt-8"><Siguiente v={v} codigo={codigo} antes={`El ${nombreDia(v.dia).toLowerCase()} se juega el`} /></div></main>;
  return <main className="mi-entra mx-auto max-w-xl px-5 py-8"><Rotulo>{nombreDia(v.dia)}, en la noche</Rotulo><h1 className={`${display} mt-2 text-3xl font-bold leading-tight sm:text-4xl`}>Se acabó el día</h1>
    {v.tarea?.paso && <section className="mt-6"><p className="text-sm text-zinc-400">Lo tuyo</p><p className="mt-1 text-lg font-bold leading-snug">{v.tarea.paso}</p>{v.taller?.paso && <p className="mt-2 text-base leading-snug text-zinc-300">{v.taller.paso}</p>}</section>}
    {v.acuerdos.map((a) => <section key={a.id} className="mt-5"><p className="text-sm text-zinc-400">{a.asunto}</p><p className="mt-1 text-lg font-bold leading-snug">{a.cerrado?.paso}</p></section>)}
    <Cerrados v={v} />
    <div className="mt-6"><Racha dia={v.dia} racha={v.yo.racha} /></div>
    <Cuentas v={v} />
    <ul className="mt-6 grid grid-cols-2 gap-3">{([["Caja", "caja"], [v.barras.aficion, "aficion"], [v.barras.animo, "animo"], [v.barras.confianza, "confianza"]] as const).map(([n, k]) => { const d = v[k] - v.antes[k]; return <li key={k} className={`${tarjeta} p-3`}><p className="text-sm text-zinc-400">{n}</p><p className="font-pixel text-xl tabular-nums">{k === "caja" ? pesos(v[k]) : v[k]}</p>{d !== 0 && <p className={`text-sm font-bold ${d > 0 ? "text-[#00f2ff]" : "text-[#c4a882]"}`}>{d > 0 ? "+" : "−"}{k === "caja" ? pesos(Math.abs(d)) : Math.abs(d)}</p>}</li>; })}</ul>
    {v.pedido && <div className="mt-3"><Pedido v={v} /></div>}
    {!!v.tiki?.suyos.some((x) => x.hoy) && <section className="mt-8"><h2 className={`${display} mb-3 text-2xl font-bold`}>Cómo les fue en Tiki Taka</h2><Suyos x={v.tiki.suyos.filter((x) => x.hoy)} color={v.club.color} /><Mueven /></section>}
    <div className="mt-8">{v.abreEn ? <Siguiente v={v} codigo={codigo} antes="Se ven el" /> : <p className="rounded-xl border-l-4 border-[var(--club)] bg-white/[0.04] p-4 text-base">Quien guía abre el siguiente día.</p>}</div></main>;
}

/** Cómo te fue. Se pide hasta que lo quieres ver y sale solo en la pantalla, para poder guardarlo. */
function MiResultado({ codigo, volver }: { codigo: string; volver: () => void }) {
  const [h, setH] = useState<EntregaBasica | null>(null), [error, setError] = useState(""), [otra, setOtra] = useState(0);
  useEffect(() => {
    let vivo = true;
    void fetch(`/api/academia/semana/${codigo}/resultado`, { cache: "no-store", signal: AbortSignal.timeout(20_000) }).then((x) => x.json() as Promise<{ hoja?: EntregaBasica; error?: string }>).then((j) => { if (vivo) { if (j.hoja) setH(j.hoja); else setError(j.error ?? "No se pudo abrir."); } }).catch(() => { if (vivo) setError("Sin conexión."); });
    return () => { vivo = false; };
  }, [codigo, otra]);
  return <main className="mi-entra mx-auto max-w-5xl px-5 py-6"><button type="button" onClick={volver} className="min-h-11 text-base text-zinc-400">← Volver</button>
    <div className="mt-4">{h ? <Basica h={h} pie={<div className="mt-5"><Imprimir tono="noche" /></div>} /> : error ? <><p role="alert" className="text-lg">{error}</p><Tecla className="mt-4" onClick={() => { setError(""); setOtra(otra + 1); }}>Intentar otra vez</Tecla></> : <p className="py-20 text-center"><span className="mi-anillo" /></p>}</div></main>;
}

/** Un renglón que se abre con un toque. */
const Abre = ({ titulo, dice, dia, children }: { titulo: string; dice?: string; dia?: string; children: ReactNode }) => <details className={`${tarjeta} p-4`}><summary className="flex cursor-pointer list-none items-start gap-3 text-lg font-bold leading-snug [&::-webkit-details-marker]:hidden"><span className="min-w-0 flex-1">{dia && <span className="block text-sm font-normal text-[#c4a882]">{dia}</span>}{titulo}{dice && <span className="block text-sm font-normal text-zinc-400">{dice}</span>}</span><span aria-hidden="true" className="font-pixel text-2xl leading-none text-[var(--club)] transition-transform [[open]>summary>&]:rotate-45">+</span></summary>{children}</details>;
const Acordaron = ({ x, conDia }: { x: NonNullable<Vista["final"]>["acuerdos"]; conDia: boolean }) => <div className="mt-4 grid gap-3">{x.map((a) => <Abre key={a.asunto} titulo={a.asunto} dice={a.eligio} dia={conDia ? diaDe(a.dia) : undefined}><p className="mt-3 text-base">{a.paso}</p><ul className="mt-3 grid gap-2 text-base text-zinc-300">{a.sabian.map((s) => <li key={s.nombre}><b className="text-[#f6f3ec]">{s.nombre} sabía:</b> {s.texto}</li>)}</ul></Abre>)}</div>;
const RESULTADO = "#resultado";
function Final({ v, tel, codigo }: { v: Vista; tel: Tel; codigo: string }) {
  const f = v.final!, [visto, setVisto] = useState(!f.partido), [mio, setMio] = useState(false), d = f.partido ? f.partido.nuestros - f.partido.suyos : 0;
  // El «atrás» del celular regresa al partido en vez de salirse de la página.
  useEffect(() => { const va = () => { const si = location.hash === RESULTADO; setMio(si); if (!si) setVisto(true); scrollTo({ top: 0 }); }; const t = setTimeout(() => { if (location.hash === RESULTADO) va(); }, 0); window.addEventListener("popstate", va); return () => { clearTimeout(t); window.removeEventListener("popstate", va); }; }, []);
  if (mio) return <MiResultado codigo={codigo} volver={() => history.back()} />;
  return <main className="mx-auto max-w-3xl px-5 py-8">{!f.partido && <Foto v={v} fiesta />}{f.partido && <Cancha partido={f.partido} color={v.club.color} nombre={v.club.nombre} saltar={visto} onFin={() => setVisto(true)} />}
    {!visto ? <button type="button" onClick={() => setVisto(true)} className="mt-4 min-h-11 w-full text-sm text-zinc-500">Saltar al resultado</button> : <div className="mi-entra">
      <h1 className={`${display} mt-6 text-balance text-4xl font-bold leading-tight sm:text-5xl`}>{!f.partido ? "" : d > 0 ? "Ganaron. " : d === 0 ? "Empataron. " : "Perdieron. "}{f.titulo}.</h1>
      <p className="mt-3 text-lg text-zinc-300">{f.pedido && `Entregaron ${miles(f.pedido.van)} de ${miles(f.pedido.de)} ${v.cuadro?.cosas ?? ""}. `}{f.gente > 0 && `Fueron ${miles(f.gente)} personas. `}{f.neto >= 0 ? `Quedan ${pesos(f.neto)}.` : `Deben ${pesos(-f.neto)}.`} Cerraron {f.decididos} de {f.total} acuerdos.{f.juntas > 0 && ` Se juntaron ${f.juntas === 1 ? "una vez" : `${f.juntas} veces`}, ${f.minutos} minutos en total${f.deFrente === f.juntas ? ", siempre de frente" : `, ${f.deFrente} de frente`}.`}</p>
      <Cuentas v={v} />
      <h2 className={`${display} mt-12 text-3xl font-bold`}>Lo que nadie estaba diciendo</h2>
      <ul className="mt-4 grid gap-3">{f.secretos.map((s) => <li key={s.puesto} className={`${tarjeta} flex gap-3 p-4`}><Cara jugador={s.nombre} color={v.club.color} /><div className="min-w-0"><p className="font-bold text-[var(--club)]">{s.nombre}</p><p className="mt-1 text-base leading-relaxed">{s.texto}</p></div></li>)}
        {f.cuentos.map((c) => <li key={c.de} className={`${tarjeta} flex gap-3 p-4`}><Cara de={c.de} color={v.club.color} /><div className="min-w-0"><p className="font-bold text-[#c4a882]">{c.de}</p><p className="mt-1 text-base leading-relaxed">{c.texto}</p></div></li>)}</ul>
      {f.tiki && v.tiki && <><h2 className={`${display} mt-12 text-3xl font-bold`}>Su video más visto</h2><p className="mb-4 mt-2 text-base text-zinc-300">Subieron {f.tiki.videos} y juntaron {miles(f.tiki.vistas)} vistas. @{v.tiki.cuenta} termina con {miles(f.tiki.seguidores)} seguidores.</p><Suyos final x={v.tiki.suyos.slice(0, 1)} color={v.club.color} /><Mueven /></>}
      <h2 className={`${display} mt-12 text-3xl font-bold`}>Sus acuerdos, con todo sobre la mesa</h2>
      {v.dias <= 5 ? <Acordaron x={f.acuerdos} conDia={false} /> : <div className="mt-4 grid gap-3">{Array.from({ length: semanaDe(v.dias) }, (_, i) => f.acuerdos.filter((a) => semanaDe(a.dia) === i + 1)).map((x, i) => <Abre key={i} titulo={`Semana ${i + 1}`} dice={`${x.length} acuerdos`}><Acordaron x={x} conDia /></Abre>)}</div>}
      <Tecla className="mt-12 w-full" onClick={() => { history.pushState(null, "", RESULTADO); setMio(true); scrollTo({ top: 0 }); }}>Ver cómo te fue a ti</Tecla>
      <h2 className={`${display} mt-12 text-3xl font-bold`}>Platíquenlo</h2><ol className="mt-4 grid gap-3 text-lg"><li>¿Qué sabía cada quien que a los demás les hubiera servido?</li><li>¿Quién pagó lo que decidieron entre todos? ¿Lo harían igual?</li><li>¿Qué supieron hasta que se sentaron a hablar?</li></ol>
      {v.equipo.some((q) => q.apodo) && <div className="mt-6 grid grid-cols-2 gap-3"><Llamar {...tel} a={v.equipo.filter((q) => q.apodo).map((q) => q.puesto)} voz="Llamar a todos" video="Vernos todos" className={`${opcion} !p-3 !text-base`} /></div>}
      {v.yo.racha > 1 && <p className="mt-8 text-base text-zinc-300">Cerraste con {v.yo.racha} días seguidos sin fallar.</p>}</div>}</main>;
}

const PESTANAS = [["hoy", "Hoy"], ["acuerdos", "Acuerdos"], ["equipo", "Equipo"], ["tiki", "Tiki Taka"], ["yo", "Tú"]] as const;
type Pestana = (typeof PESTANAS)[number][0];
export default function Semana({ codigo }: { codigo: string }) {
  const [r, setR] = useState<Resp | null>(null), [fija, setFija] = useState<{ dia: number; k: Pestana }>({ dia: 0, k: "hoy" }), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [lectura, setLectura] = useState<{ dia: number; l: Lectura } | null>(null), [firmas, setFirmas] = useState<Firmas>({}), [escaneada, setEscaneada] = useState<Escaneada>(null), [ocupado, setOcupado] = useState(false);
  const url = `/api/academia/semana/${codigo}`, turno = useRef(0), enVuelo = useRef({ mandar: false, leer: false }), cada = useRef(1), enSala = useRef(false);
  const pedir = useCallback(async (cuerpo?: unknown, a = url): Promise<Resp> => {
    const cual = cuerpo ? "mandar" : "leer";
    if (enVuelo.current.mandar || enVuelo.current[cual]) return {};
    enVuelo.current[cual] = true;
    const n = cuerpo ? ++turno.current : turno.current;
    try {
      const x = await fetch(a, cuerpo ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(30_000) } : { cache: "no-store", signal: AbortSignal.timeout(15_000) });
      const j = await x.json() as Resp;
      // Lo que contesta una acción siempre manda; una consulta que salió antes que ella ya no cuenta.
      if ((cuerpo || n === turno.current) && (j.dentro !== undefined || (!cuerpo && x.status === 404))) {
        setR(j);
        // Cada cuántas vueltas de 6 s se vuelve a preguntar: seguido en el día, poco al esperar y nunca al final.
        cada.current = !j.vista ? 3 : j.vista.fase === "final" ? 0 : j.vista.fase === "noche" ? 3 : 1;
      }
      return j;
    } catch { return { error: "Sin conexión. Intenta otra vez." }; }
    finally { enVuelo.current[cual] = false; }
  }, [url]);
  const v = r?.vista, nombre = (p: Puesto) => (p === v?.yo.puesto ? v.yo.apodo : ((q) => q?.apodo ?? q?.cargo ?? "Alguien")(v?.equipo.find((q) => q.puesto === p))), color = v?.club.color ?? r?.club?.color ?? "#00f2ff";
  // Cada día empieza en «Hoy», aunque ayer se haya quedado en otra pestaña.
  const ver = v && fija.dia === v.dia ? fija.k : "hoy", setVer = (k: Pestana) => setFija({ dia: v?.dia ?? 0, k });
  const { t, f } = useTelefono(codigo, r?.dentro && v ? v.yo.puesto : null, nombre, setAviso), llamada = f.activa ? f.v?.llamada ?? null : null;
  // Al salir de una junta la semana ya cambió: se vuelve a leer. Si se estaban viendo por video, también se cuelga.
  const sala: Sala = useJunta(codigo, (e) => { if (e) setError(e); if (t.foto().v?.llamada?.junta) t.colgar(); void pedir(); }), { entrar: entrarSala, volver: volverSala } = sala, abierta = !!sala.x && !sala.mini;
  useEffect(() => { enSala.current = abierta; }, [abierta]);
  useEffect(() => {
    // Escanearon la firma de alguien o una sala: se queda puesta y se quita de la barra.
    const escaneo = () => { const q = /^#j=([a-z-]{3,20})\.(\d{4})$/.exec(location.hash); if (q) { setEscaneada({ id: q[1], clave: q[2] }); history.replaceState(null, "", location.pathname); } const m = /^#f=(\w+)\.(\d{4})$/.exec(location.hash); if (m && Object.hasOwn(PUESTOS, m[1])) { setFirmas({ [m[1]]: m[2] }); history.replaceState(null, "", location.pathname); setAviso("Ya tienes su firma. Úsala donde la necesites."); } };
    let k = 0;
    const t0 = setTimeout(() => { escaneo(); void pedir().then((j) => {
      if (j.error) setError(j.error);
      // Se recargó la página a media junta: los demás están esperando, así que regresa sola.
      const a = j.vista?.fase === "abierto" && j.vista.acuerdos.find((x) => x.sala?.dentro); if (a) void volverSala(a.id);
    }); }, 0);
    // Con la página atrás solo se pregunta cada minuto, y solo si el día está abierto: así el nombre de la pestaña dice si alguien te espera.
    let atras = Date.now();
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") { if (cada.current === 1 && Date.now() - atras > 55_000) { atras = Date.now(); void pedir(); } return; }
      atras = Date.now(); if (cada.current && ++k % (enSala.current ? 5 : cada.current) === 0) void pedir();
    }, 6_000);
    const vuelve = () => { if (document.visibilityState === "visible") void pedir(); };
    window.addEventListener("hashchange", escaneo); document.addEventListener("visibilitychange", vuelve);
    return () => { clearTimeout(t0); clearInterval(t); window.removeEventListener("hashchange", escaneo); document.removeEventListener("visibilitychange", vuelve); };
  }, [pedir, volverSala]);
  // Cada pantalla nueva (la llegada, el día, la noche) se lee desde arriba: el botón que trae aquí queda abajo.
  const pantalla = v ? `${v.dia} ${v.fase} ${!!v.yo.lugar}` : "";
  useEffect(() => { if (pantalla) scrollTo({ top: 0, behavior: "instant" }); }, [pantalla]);
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(""), 6_000); return () => clearTimeout(t); }, [error]);
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(""), 5_000); return () => clearTimeout(t); }, [aviso]);
  const ancha = useAncha();
  // Los que ya venían hablando entraron a la misma junta: la llamada se va con ellos.
  const une = llamada && sala.x && llamada.junta !== sala.x.j.id && llamada.gente.length > 0 && llamada.gente.every((g) => sala.x!.j.gente.some((q) => q.p === g.p)) ? sala.x.j.id : null, suelta = !!llamada?.junta && !sala.x;
  useEffect(() => { if (une) void t.verse(une, false); }, [une, t]);
  useEffect(() => { if (!suelta) return; const x = setTimeout(() => t.colgar(), 15_000); return () => clearTimeout(x); }, [suelta, t]);
  const llama = v?.ping?.texto ?? "", espera = v?.fase === "abierto" && v.yo.lugar ? v.acuerdos.find((a) => !a.cerrado && a.sala && !a.sala.dentro && !a.sala.empezo && a.mio) : undefined, esperan = espera ? lista(espera.sala!.gente) : "";
  useEffect(() => { if (llama || esperan) navigator.vibrate?.([60, 40, 60]); }, [llama, esperan]);
  const busca = f.v?.entra ? `${nombre(f.v.entra.de)} te está llamando` : esperan ? `${esperan} te ${espera!.sala!.gente.length > 1 ? "esperan" : "espera"}` : v?.ping ? "Don Rubén te escribió" : "";
  useEffect(() => { if (!busca) return; const antes = document.title; document.title = `● ${busca}`; return () => { document.title = antes; }; }, [busca]);
  const avisos = useAvisos(codigo, !!v, setAviso), pedirClave = useCallback(async (): Promise<Clave | null> => {
    try { const x = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ a: "clave" }), signal: AbortSignal.timeout(12_000) }); return x.ok ? await x.json() as Clave : null; } catch { return null; }
  }, [url]);
  const puede = v?.fase === "abierto" && !!v.yo.lugar;
  useEffect(() => {
    // Con la clave escaneada entra directo, en cuanto ya haya llegado a trabajar.
    if (!puede || !escaneada) return;
    const t = setTimeout(() => { setEscaneada(null); void entrarSala(escaneada.id, escaneada.clave).then((e) => { if (e) setError(e); }); }, 0);
    return () => clearTimeout(t);
  }, [puede, escaneada, entrarSala]);
  // La videollamada de la junta se ve en la junta; las demás, aparte.
  const seVen = !!llamada && !!sala.x && llamada.junta === sala.x.j.id, aparte = !!llamada && !seVen, tapa = abierta || (aparte && f.grande);
  useEffect(() => { if (!tapa) return; document.documentElement.style.overflow = "hidden"; return () => { document.documentElement.style.overflow = ""; }; }, [tapa]);
  const mandar = async (cuerpo: unknown) => { if (enVuelo.current.mandar) return false; setOcupado(true); const j = await pedir(cuerpo); setOcupado(false); setError(j.error ?? ""); return !j.error; };
  const hacer: Hacer = (x) => mandar(x);
  const escribir = async (texto: string) => { if (enVuelo.current.mandar) return ""; setOcupado(true); const j = await pedir({ texto }, `${url}/correo`); setOcupado(false); if (j.lectura && j.vista) setLectura({ dia: j.vista.dia, l: j.lectura }); return j.pausa ? PAUSA[j.pausa] : j.error ?? ""; };
  const tel: Tel | null = v ? { t, f, yo: v.yo.puesto, nombre, color } : null, equipo = v?.equipo.filter((q) => q.apodo).map((q) => q.puesto) ?? [];
  const lado = sala.x && sala.mini ? ["lg:pr-[26rem]", "lg:right-[26rem]"] : aparte && !f.grande ? ["lg:pr-[22rem]", "lg:right-[22rem]"] : ["", ""];
  const franja = tel && llamada && !ancha && !(aparte && f.grande) && !abierta && <div><Franja {...tel} abrir={() => { if (seVen) sala.setMini(false); else t.agrandar(true); }} /></div>;
  const marco = (x: ReactNode, abajo = true) => <div className="min-h-dvh bg-[#050508] text-[#f6f3ec]" style={{ "--club": color } as CSSProperties}>
    {ocupado && <div role="progressbar" aria-label="Enviando" className="ac-linea fixed inset-x-0 top-0 z-40 h-1 bg-[var(--club)]" />}{sala.x && tel && <Junta sala={sala} codigo={codigo} color={color} tel={tel} equipo={equipo} />}{tel && aparte && <Reunion {...tel} equipo={equipo} />}<div inert={tapa} className={lado[0]}>{x}</div>
    {abajo && <div className={`fixed inset-x-0 bottom-0 z-20 ${lado[1]}`}>{franja || <EnOtro t={t} f={f} />}</div>}{tel && <Timbre {...tel} />}<Voces t={t} f={f} />
    {aviso && !error && <p role="status" className="mi-entra fixed inset-x-4 top-4 z-[80] mx-auto max-w-lg rounded-xl border-2 border-[var(--club)] bg-[#12121b] p-4 text-base font-bold">{aviso}</p>}{error && <p role="alert" className="mi-entra fixed inset-x-4 top-4 z-[80] mx-auto max-w-lg rounded-xl border-2 border-[#c4a882] bg-[#12121b] p-4 text-base font-bold">{error}</p>}
    <style>{`@keyframes ac-jefe{0%{transform:translateY(110%)}60%{transform:translateY(-6px)}100%{transform:none}}@keyframes ac-cae{from{transform:translateY(-120%)}}@keyframes ac-timbra{0%,64%,100%{transform:none}8%,24%,40%{transform:rotate(-9deg)}16%,32%,48%{transform:rotate(9deg)}}@keyframes ac-ojos{0%,95%,100%{opacity:1}97%{opacity:0}}@keyframes ac-linea{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}@media (prefers-reduced-motion:no-preference){.ac-jefe{animation:ac-jefe .5s cubic-bezier(.34,1.4,.64,1) both}.ac-cae{animation:ac-cae .35s cubic-bezier(.34,1.3,.64,1)}.ac-timbra{animation:ac-timbra 1.2s linear infinite}.ac-ojos{animation:ac-ojos 5s linear infinite}.ac-linea{animation:ac-linea 1s ease-in-out infinite}}`}</style></div>;
  if (!r) return marco(<p className="p-10 text-center text-zinc-500"><span className="mi-anillo" /></p>);
  if (!r.dentro || !v) return marco(r.puestos ? <Entrada p={r as Puerta} firmas={firmas} sala={escaneada} entrar={(puesto, apodo) => mandar({ a: "entrar", puesto, apodo })} juntar={(clave) => mandar({ a: "juntar", clave })} /> : <p className="p-10 text-center text-lg">{r.error ?? "Esa partida no existe."}</p>);
  const ofrece = avisos.ofrece && <Ofrecer a={avisos} v={v} pedir={pedirClave} />;
  if (v.fase === "espera") return marco(<Espera v={v} codigo={codigo} ofrece={ofrece} />);
  if (v.fase === "final") return marco(<Final v={v} tel={tel!} codigo={codigo} />);
  if (v.fase === "noche") return marco(<Noche key={v.dia} v={v} codigo={codigo} />);
  if (!v.yo.lugar) return marco(<Llegada v={v} hacer={hacer} ofrece={ofrece} />);
  const pend = { hoy: v.tarea?.estado !== "hecha" || faltaTaller(v) || venceHoy(v).length > 0 || !!(v.visita && !v.visita.paso && !v.yo.listo) || !!v.finanzas?.permisos.length || !!v.finanzas?.gastos.length, acuerdos: v.acuerdos.some((a) => a.mio && !a.cerrado), equipo: false, yo: false,
    // Alguien del equipo subió un video y todavía no lo has visto.
    tiki: !!v.tiki?.suyos.some((x) => x.hoy && !x.mio && !x.leDi && !x.listo) }, secciones = PESTANAS.filter(([k]) => k !== "tiki" || v.tiki);
  const invitar = (a: Vista["acuerdos"][number]) => <Invitacion key={a.id} a={a} v={v} sala={sala} hacer={hacer} />;
  // Primero lo que se tiene que firmar hoy. A quien no firma solo le aparece si ya hay alguien esperando.
  const juntas = v.acuerdos.filter((a) => !a.cerrado && !a.solo && (a.mio || (a.sala && !a.sala.empezo) || a.sala?.dentro)), decide = v.acuerdos.filter((a) => a.solo && !a.cerrado);
  return marco(<>
    <header className="sticky top-0 z-10 border-b border-white/10 bg-[#050508] px-4 py-3"><div className="mx-auto max-w-2xl">
      <div className="flex items-center gap-3">{v.cuadro ? <Dibujo id={v.cuadro.dibujo} className="h-9 w-9 shrink-0" /> : <Escudo {...v.club} className="h-9" />}<div className="min-w-0 flex-1"><p className="truncate leading-tight"><span className={`${display} text-lg font-bold`}>{diaDe(v.dia)}</span></p><p className="truncate text-xs text-zinc-400">{v.dias > 5 && `Semana ${semanaDe(v.dia)} · `}{v.cargo}</p></div>
        <button type="button" onClick={() => { setVer("yo"); scrollTo({ top: 0 }); }} className="min-h-11 rounded-lg border border-white/20 px-3 text-sm">Mi firma</button></div>
      <div className="mt-3 flex items-end justify-between gap-4"><div className="flex-1"><p className="text-xs text-zinc-400">{v.yo.lugar === "casa" ? `En casa, ${v.yo.horas} ${v.yo.horas === 1 ? "hora" : "horas"}` : v.yo.horas === 1 ? "Te queda 1 hora" : `Te quedan ${v.yo.horas} horas`}</p><div className="mt-1 flex gap-[3px]" aria-hidden="true">{Array.from({ length: Math.max(v.yo.lugar === "casa" ? 10 : 8, v.yo.horas) }, (_, i) => <span key={i} className="h-3 flex-1 transition-colors duration-500" style={{ background: i < v.yo.horas ? "var(--club)" : "#22222e" }} />)}</div></div>{v.pedido && <div className="text-right"><p className="text-xs text-zinc-400">Pedido</p><p key={v.pedido.van} className="mi-pop font-pixel text-lg tabular-nums">{Math.floor((v.pedido.van / v.pedido.de) * 100)}%</p></div>}<div className="text-right"><p className="text-xs text-zinc-400">En el banco</p><p key={v.caja} className="mi-pop font-pixel text-lg tabular-nums">{pesos(v.caja)}</p></div></div>
      <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-[11px] text-zinc-400"><span className="flex gap-3">{(["aficion", "animo", "confianza"] as const).map((k) => <span key={k}>{v.barras[k]} <b className="text-[#f6f3ec]">{v[k]}</b></span>)}</span>{v.cierraEn && <Quedan cierra={v.cierraEn} />}</p>
    </div>{v.pedido && <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px]"><div className="h-full bg-[var(--club)] transition-[width] duration-700" style={{ width: `${(v.pedido.van / v.pedido.de) * 100}%` }} /></div>}</header>
    {/* Las secciones siguen montadas: cambiar de pestaña no borra el correo que se está escribiendo. */}
    <main className={`mx-auto max-w-2xl px-4 pt-6 ${v.ping ? "pb-[35rem]" : "pb-64"}`}>
      <Perdidas {...tel!} />
      <div hidden={ver !== "hoy"} className="mi-entra"><Hoy v={v} hacer={hacer} escribir={escribir} lectura={lectura?.dia === v.dia ? lectura.l : null} firmas={firmas} ofrece={ofrece} juntas={juntas.length + decide.length > 0 && <section className="grid gap-5">
        {juntas.map((a) => <div key={a.id}><Rotulo>{a.mio ? "Hoy se tienen que juntar" : "Hay junta"}</Rotulo><h2 className={`${display} mb-3 mt-1 text-2xl font-bold leading-tight`}>{a.asunto}</h2>{invitar(a)}</div>)}
        {decide.map((a) => <button key={a.id} type="button" onClick={() => { setVer("acuerdos"); scrollTo({ top: 0 }); }} className={opcion}>Te toca decidir: {a.asunto}<span className="mt-1 block text-sm font-normal text-zinc-400">Hoy no hay nadie más en la oficina.</span></button>)}</section>} /></div>
      <div hidden={ver !== "acuerdos"} className="mi-entra"><Acuerdos v={v} hacer={hacer} invitar={invitar} /></div>
      <div hidden={ver !== "equipo"} className="mi-entra"><Equipo v={v} hacer={hacer} firmas={firmas} tel={tel!} /></div>
      {v.tiki && <div hidden={ver !== "tiki"} className="mi-entra"><Tiki v={v} r={v.tiki} hacer={hacer} firmas={firmas} /></div>}
      <div hidden={ver !== "yo"} className="mi-entra"><Yo v={v} codigo={codigo} hacer={hacer} aparatos={<TusAparatos a={avisos} v={v} codigo={codigo} pedir={pedirClave} hacer={hacer} soloEste={() => mandar({ a: "solo_este" })} />} /></div></main>
    <div className={`fixed inset-x-0 bottom-0 z-20 ${lado[1]}`}>
      {v.ping && <div role="dialog" aria-label="Mensaje de Don Rubén" className="ac-jefe mx-auto max-w-2xl px-3 pb-3"><div className="rounded-2xl border-2 border-[#c4a882] bg-[#f6f3ec] p-4 text-[#0d0d14] shadow-[0_-10px_40px_#000]"><div className="flex items-center gap-3"><Cara de="Don Rubén" color={color} className="h-16 w-16" /><div className="min-w-0"><p className="text-sm font-bold text-[#94702f]">Don Rubén, tu jefe</p><p className={`${display} mt-1 text-xl font-bold leading-tight`}>{v.ping.texto}</p></div></div><div className="mt-3 grid gap-2">{v.ping.opciones.map((o) => <button key={o.r} type="button" onClick={() => hacer({ a: "ping", r: o.r })} className="mi-press min-h-11 rounded-lg border-2 border-[#0d0d14]/20 px-3 py-1 text-left text-base font-bold hover:border-[#0d0d14]">{o.texto}</button>)}</div></div></div>}
      {franja || <EnOtro t={t} f={f} />}
      {sala.x ? <div className="lg:hidden"><Barra sala={sala} /></div> : espera && ver !== "hoy" && <button type="button" onClick={() => { setVer("hoy"); scrollTo({ top: 0 }); }} className="mi-entra flex min-h-14 w-full items-center gap-3 bg-[var(--club)] px-4 text-left font-bold text-[#050508]"><span aria-hidden="true" className="ac-ojos h-3 w-3 bg-[#050508]" /><span className="min-w-0 flex-1 truncate">{esperan} {espera.sala!.gente.length > 1 ? "te esperan" : "te espera"} en la sala</span><span>Ir</span></button>}
      <nav aria-label="Secciones" className="border-t border-white/10 bg-[#0b0b12] pb-[env(safe-area-inset-bottom)]"><ul className={`mx-auto grid max-w-2xl ${secciones.length > 4 ? "grid-cols-5" : "grid-cols-4"}`}>{secciones.map(([k, n]) => <li key={k}><button type="button" aria-current={ver === k ? "page" : undefined} onClick={() => { setVer(k); scrollTo({ top: 0 }); }} className={`relative min-h-14 w-full ${secciones.length > 4 ? "text-xs tracking-tighter min-[400px]:text-sm" : "text-sm"} ${ver === k ? "font-bold text-[var(--club)]" : "text-zinc-400"}`}>{n}{pend[k] && <span aria-label="pendiente" className="absolute right-[12%] top-2 h-2 w-2 bg-[#c4a882]" />}</button></li>)}</ul></nav>
    </div>
  </>, false);
}
