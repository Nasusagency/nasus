"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Escena from "@/app/_ui/Escena";
import type { Dibujo } from "@/lib/articulos/portada";
import {
  BOLETOS, CALENDARIO, COLORES, JORNADAS, LISTA_PUESTOS, NUESTRO, PUESTOS, SORPRESAS, TACTICAS, agregarExtra, aPrevia, asistencia, balance, cerrarExtra, contestar, correo, elegir, jugar,
  lanzarSorpresa, leerPartida, lugar, nivelDe, nuevaPartida, oficios, pesos, siguiente, tabla, verCorte,
  type Anotacion, type Estado, type Medidas, type Nivel, type Puesto, type Tactica,
} from "@/lib/academia/futbol";
import type { Lectura } from "@/lib/academia/correo-ia";
import Cancha from "./Cancha";

const GUARDADA = "nasus_academia_futbol", MIN = 25, MAX = 900;
const display = "font-[family-name:var(--font-display)]";
const tarjeta = "rounded-2xl border border-white/10 bg-[#0b0b12]";
const campo = "w-full rounded-xl border-2 border-white/15 bg-[#050508] px-4 py-3 text-base text-[#f6f3ec] outline-none placeholder:text-zinc-600 focus:border-[#00f2ff]/70";
const DIBUJO: Record<string, Dibujo> = {
  lavanderia: "moneda", camion: "camion", panaderia: "tienda", cometa: "balon", apuestas: "ticket", audio: "voz", "sin-uniformes": "playera", playeras: "playera", banco: "moneda", porra: "megafono", carretera: "camion",
  salida: "camion", lesion: "balon", familias: "personas", secundaria: "personas", "oferta-nico": "balon", concierto: "megafono", factura: "hoja", capitan: "chat", sobrecupo: "ticket", premio: "moneda", carta: "megafono",
};

const Tecla = ({ children, tono = "", className = "", ...p }: { children: ReactNode; tono?: "" | "papel" | "noche"; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <button type="button" {...p} className={`mi-tecla ${tono && `mi-tecla--${tono}`} min-h-13 rounded-xl px-6 py-3 text-base font-bold sm:text-lg ${className}`}>{children}</button>;
const Rotulo = ({ children, className = "" }: { children: ReactNode; className?: string }) => <p className={`font-pixel text-sm uppercase tracking-wide text-[#c4a882] ${className}`}>{children}</p>;
const Titulo = ({ children }: { children: ReactNode }) => <h1 className={`${display} text-balance text-2xl font-bold leading-tight sm:text-4xl`}>{children}</h1>;

const NOMBRES: [keyof Medidas, string][] = [["caja", "Caja"], ["aficion", "Afición"], ["animo", "Ánimo"], ["confianza", "Confianza"]];
function Cambios({ d }: { d: Medidas }) {
  const hay = NOMBRES.filter(([k]) => d[k]);
  return <ul className="flex flex-wrap gap-2">{hay.map(([k, n]) => <li key={k} className={`rounded-lg border px-3 py-1.5 text-sm font-bold tabular-nums sm:text-base ${d[k] > 0 ? "border-[#00f2ff]/50 text-[#00f2ff]" : "border-[#c4a882]/50 text-[#c4a882]"}`}>{n} {d[k] > 0 ? "+" : "−"}{k === "caja" ? pesos(Math.abs(d[k])) : Math.abs(d[k])}</li>)}
    {!hay.length && <li className="text-sm text-zinc-400">Por ahora nada cambia en los números.</li>}</ul>;
}

function Escudo({ nombre, color, className = "" }: { nombre: string; color: string; className?: string }) {
  const letras = nombre.split(/\s+/).filter((p) => p.length > 2 || /^[A-Z]+$/.test(p)).map((p) => p[0]).join("").slice(0, 2).toUpperCase() || nombre[0]?.toUpperCase();
  return <svg viewBox="0 0 12 14" shapeRendering="crispEdges" aria-hidden="true" className={className}>
    <path d="M1 0h10v9h-1v2H9v1H7v1H5v-1H3v-1H2V9H1z" fill={color} /><path d="M2 1h8v7H9v2H8v1H7v1H5v-1H4v-1H3V8H2z" fill="#0b0b12" />
    <text x="6" y="7.6" textAnchor="middle" fontSize="4.6" fontWeight="700" fill={color} style={{ fontFamily: "var(--font-pixel)" }}>{letras}</text>
  </svg>;
}

function Marcador({ e }: { e: Estado }) {
  const barra = (n: string, v: number) => <div key={n} className="min-w-0">
    <p className="flex justify-between gap-1 text-[11px] text-zinc-400 sm:text-sm"><span>{n}</span><span className="font-bold tabular-nums text-[#f6f3ec]">{v}</span></p>
    <div className="mt-1 flex gap-[2px]" role="meter" aria-label={n} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}>{Array.from({ length: 10 }, (_, i) => <span key={i} className="h-2 flex-1 transition-colors duration-500" style={{ background: v > i * 10 + 4 ? (v < 35 ? "#c4a882" : "var(--club)") : "#22222e" }} />)}</div>
  </div>;
  return <div className="grid grid-cols-3 gap-x-4 gap-y-2 sm:grid-cols-[auto_1fr_1fr_1fr_auto] sm:items-center sm:gap-6">
    <div className="col-span-2 sm:col-span-1"><p className="text-[11px] text-zinc-400 sm:text-sm">En la caja</p><p key={e.caja} className={`mi-pop font-pixel text-xl tabular-nums sm:text-3xl ${e.caja < 20_000 ? "text-[#c4a882]" : ""}`}>{pesos(e.caja)}</p>{e.deuda > 0 && <p className="text-[11px] text-[#c4a882] sm:text-xs">Deben {pesos(e.deuda)}</p>}</div>
    <div className="text-right sm:order-last"><p className="text-[11px] text-zinc-400 sm:text-sm">Lugar</p><p className="font-pixel text-xl sm:text-3xl">{lugar(e)}<span className="text-sm text-zinc-500">/8</span></p></div>
    {barra("Afición", e.aficion)}{barra("Ánimo", e.animo)}{barra("Confianza", e.confianza)}
  </div>;
}

function Inicio({ previa, empezar, seguir }: { previa: Estado | null; empezar: (e: Estado) => void; seguir: () => void }) {
  const [nombre, setNombre] = useState(""), [color, setColor] = useState<string>(COLORES[0]), [gente, setGente] = useState<Partial<Record<Puesto, string>>>({}), [paso, setPaso] = useState(0);
  const club = nombre.trim() || "Barrio Norte FC";
  if (!paso) return <main className="mx-auto grid min-h-dvh max-w-6xl content-center gap-8 px-5 py-10 lg:grid-cols-2 lg:items-center">
    <div>
      <Rotulo>Academia Nasus</Rotulo>
      <h1 className={`${display} mt-3 text-6xl font-bold leading-none sm:text-8xl`}>El club</h1>
      <p className="mt-5 max-w-lg text-lg leading-relaxed text-zinc-300 sm:text-xl">Va en último lugar, debe dinero y faltan seis partidos. Desde hoy lo dirigen ustedes.</p>
      <div className="mt-8 flex flex-wrap gap-4"><Tecla onClick={() => setPaso(1)}>Tomar el club</Tecla>{previa && <Tecla tono="noche" onClick={seguir}>Seguir con {previa.club.nombre}</Tecla>}</div>
      <p className="mt-6 text-sm text-zinc-500">De 3 a 8 personas alrededor de una pantalla · hora y media</p>
    </div>
    <Escena dibujo="balon" className="aspect-video w-full rounded-3xl" />
  </main>;
  return <main className="mx-auto min-h-dvh max-w-5xl px-5 py-8 sm:py-12">
    {paso === 1 ? <section className="mi-entra">
      <Rotulo>Primero</Rotulo><Titulo>¿Cómo se llama el club?</Titulo>
      <div className="mt-8 grid items-center gap-8 sm:grid-cols-[1fr_auto]">
        <div>
          <input autoFocus value={nombre} maxLength={24} onChange={(x) => setNombre(x.target.value)} placeholder="Barrio Norte FC" aria-label="Nombre del club" className={`${campo} text-xl sm:text-2xl`} />
          <p className="mt-2 text-sm text-zinc-500">Inventado: que no exista.</p>
          <div role="radiogroup" aria-label="Color del club" className="mt-6 flex flex-wrap gap-3">{COLORES.map((c, i) => <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={`Color ${i + 1}`} onClick={() => setColor(c)} className={`mi-press h-12 w-12 rounded-lg border-4 ${c === color ? "border-[#f6f3ec]" : "border-transparent"}`} style={{ background: c }} />)}</div>
        </div>
        <Escudo nombre={club} color={color} className="mx-auto h-44 sm:h-64" />
      </div>
      <Tecla className="mt-10" onClick={() => setPaso(2)}>Siguiente</Tecla>
    </section> : <section className="mi-entra">
      <Rotulo>{club}</Rotulo><Titulo>¿Quién se encarga de qué?</Titulo>
      <p className="mt-3 text-base text-zinc-400 sm:text-lg">Apodos, no nombres completos. Si sobra gente, dos comparten un puesto. Cada quien dirige su correo, pero deciden todos.</p>
      <div className="mt-6 grid gap-3">{LISTA_PUESTOS.map((k) => <label key={k} className={`${tarjeta} grid items-center gap-2 p-4 sm:grid-cols-[1fr_18rem]`}>
        <span><span className="block text-lg font-bold">{PUESTOS[k].nombre}</span><span className="text-sm text-zinc-400">{PUESTOS[k].hace}</span></span>
        <input value={gente[k] ?? ""} maxLength={16} autoComplete="off" onChange={(x) => setGente({ ...gente, [k]: x.target.value })} placeholder="Apodo" className={campo} />
      </label>)}</div>
      <div className="mt-8 flex flex-wrap gap-4"><Tecla onClick={() => empezar(nuevaPartida({ nombre: club, color, gente, semilla: Math.floor(Math.random() * 2 ** 32) }))}>Abrir los correos</Tecla><Tecla tono="noche" onClick={() => setPaso(1)}>Atrás</Tecla></div>
    </section>}
  </main>;
}

/** Correo que se contesta escribiendo. La IA responde como el personaje; sin ella, la propia mesa revisa su correo. */
function Escribir({ id, club, enviar }: { id: string; club: string; enviar: (n: Nivel) => void }) {
  const c = correo(id)!, w = c.escribe!;
  const [texto, setTexto] = useState(""), [estado, setEstado] = useState<"" | "enviando" | "mesa" | "pausa" | "corto">(""), [lectura, setLectura] = useState<Lectura | null>(null), [marca, setMarca] = useState([false, false, false]);
  const mandar = async () => {
    if (texto.trim().length < MIN) return setEstado("corto");
    setEstado("enviando");
    try {
      const r = await fetch("/api/academia/correo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, texto, club }), signal: AbortSignal.timeout(28_000) });
      if (!r.ok) throw new Error();
      const l = await r.json() as Lectura;
      if (l.pausa) return setEstado("pausa");
      setLectura(l); setEstado("");
    } catch { setEstado("mesa"); }
  };
  if (lectura || estado === "mesa") {
    const cumple = lectura?.cumple ?? marca;
    return <div className="mi-entra mt-6">
      {lectura ? <><Rotulo>{c.de} contestó</Rotulo><p className="mt-2 rounded-2xl rounded-tl-none border border-[#00f2ff]/40 bg-[#00f2ff]/5 p-4 text-base leading-relaxed sm:p-5 sm:text-xl">{lectura.respuesta}</p></>
        : <><Rotulo>Revísenlo ustedes</Rotulo><p className="mt-2 text-base text-zinc-300 sm:text-lg">Que alguien lo lea en voz alta. ¿Su correo trae esto? Marquen con honestidad.</p></>}
      <ul className="mt-4 grid gap-2">{w.trae.map((t, i) => <li key={t}>{lectura
        ? <p className="flex gap-3 text-sm sm:text-base"><span aria-hidden="true" className={`font-pixel ${cumple[i] ? "text-[#00f2ff]" : "text-zinc-600"}`}>{cumple[i] ? "SÍ" : "NO"}</span><span className={cumple[i] ? "" : "text-zinc-400"}><span className="sr-only">{cumple[i] ? "Sí: " : "No: "}</span>{t}</span></p>
        : <label className="flex cursor-pointer gap-3 rounded-xl border border-white/10 p-3 text-base"><input type="checkbox" checked={marca[i]} onChange={() => setMarca(marca.map((m, k) => k === i ? !m : m))} className="mt-1 h-5 w-5 shrink-0 accent-[#00f2ff]" />{t}</label>}</li>)}</ul>
      {lectura?.consejo && <p className="mt-4 border-l-4 border-[#c4a882] pl-4 text-sm text-zinc-300 sm:text-base">{lectura.consejo}</p>}
      <Tecla className="mt-6" onClick={() => enviar(nivelDe(cumple))}>Ver qué pasó</Tecla>
    </div>;
  }
  return <div className="mt-6">
    <label className="block"><span className="text-base font-bold sm:text-lg">{w.pide}</span>
      <textarea value={texto} maxLength={MAX} rows={6} disabled={estado === "enviando"} onChange={(x) => { setTexto(x.target.value); if (estado !== "enviando") setEstado(""); }} placeholder="Hola…" className={`${campo} mt-3 leading-relaxed sm:text-lg`} /></label>
    <p role="status" className="mt-2 min-h-6 text-sm text-[#c4a882]">{estado === "corto" ? "Está muy corto: cuéntenle un poco más." : estado === "pausa" ? "Antes de mandarlo, platíquenlo con quien guía la mesa y escríbanlo de otra forma." : ""}</p>
    <Tecla className="mt-2" disabled={estado === "enviando"} onClick={mandar}>{estado === "enviando" ? <><span className="mi-anillo mr-2" />Lo está leyendo…</> : "Enviar correo"}</Tecla>
  </div>;
}

function Correos({ e, poner }: { e: Estado; poner: (x: Estado) => void }) {
  const [abierto, setAbierto] = useState<string | null>(null), [resultado, setResultado] = useState<Anotacion | null>(null);
  const lista = [...e.pendientes.map((id) => correo(id)!), ...e.extras];
  const hacer = (x: Estado) => { if (x === e) return; setResultado(x.bitacora.at(-1)!); setAbierto(null); poner(x); scrollTo({ top: 0 }); };
  if (resultado) return <section className="mi-entra mx-auto max-w-3xl">
    <Rotulo>Lo que pasó</Rotulo>
    <p className={`${display} mt-3 text-balance text-2xl font-bold leading-snug sm:text-4xl`}>{resultado.paso}</p>
    <div className="mt-6"><Cambios d={resultado.delta} /></div>
    <div className={`${tarjeta} mt-8 p-4 sm:p-5`}><p className="text-sm text-zinc-400">Lo que acaban de hacer, en un trabajo se llama</p><p className="mt-1 text-lg font-bold text-[#00f2ff] sm:text-xl">{resultado.oficio}</p></div>
    <Tecla className="mt-8" onClick={() => { setResultado(null); if (!lista.length) poner(aPrevia(e)); }}>{lista.length ? "Siguiente correo" : "Al partido"}</Tecla>
  </section>;
  const c = lista.find((x) => x.id === abierto);
  if (c) {
    const fijo = correo(c.id), quien = e.gente[c.para];
    return <article className="mi-entra">
      <button type="button" onClick={() => setAbierto(null)} className="min-h-11 text-sm text-zinc-400 hover:text-[#f6f3ec]">← Correos</button>
      <div className="mt-2 grid items-start gap-5 lg:grid-cols-[1.1fr_1fr] lg:gap-8">
      <div className={`${tarjeta} overflow-hidden`}>
        <div className="grid sm:grid-cols-[1fr_12rem]">
          <div className="p-5 sm:p-7"><p className="text-sm text-zinc-400 sm:text-base">De: <span className="text-[#f6f3ec]">{c.de}</span></p><h1 className={`${display} mt-2 text-balance text-2xl font-bold leading-tight sm:text-3xl`}>{c.asunto}</h1></div>
          <Escena dibujo={DIBUJO[c.id] ?? "sobre"} clave={c.id} className="hidden sm:block" />
        </div>
        <p className="whitespace-pre-line border-t border-white/10 p-5 text-base leading-relaxed text-zinc-200 sm:p-7 sm:text-xl sm:leading-relaxed">{c.cuerpo}</p>
      </div>
      <div>
      <div className="rounded-2xl border-l-4 bg-white/[0.04] p-4 sm:p-5" style={{ borderColor: "var(--club)" }}>
        <p className="text-sm text-zinc-400">Dirige {quien ? <><b className="text-[#f6f3ec]">{quien}</b> · </> : ""}{PUESTOS[c.para].nombre}</p>
        <p className="mt-1 text-base font-bold sm:text-xl">{fijo?.pregunta ?? "Contéstenle en voz alta, todos juntos. La persona invitada decide si la convencieron."}</p>
      </div>
      {fijo?.opciones && <div className="mt-6 grid gap-4">{fijo.opciones.map((o, i) => <button key={o.texto} type="button" onClick={() => hacer(elegir(e, c.id, i))} className="mi-tecla mi-tecla--noche flex min-h-16 items-center gap-4 rounded-xl px-5 py-4 text-left text-base font-bold sm:text-xl"><span aria-hidden="true" className="font-pixel text-[var(--club)]">{"ABC"[i]}</span>{o.texto}</button>)}</div>}
      {fijo?.escribe && <Escribir key={c.id} id={c.id} club={e.club.nombre} enviar={(n) => hacer(contestar(e, c.id, n))} />}
      {!fijo && <div className="mt-6 flex flex-wrap gap-4">{([["bien", "Sí, me convencieron"], ["regular", "Más o menos"], ["mal", "No"]] as const).map(([n, t]) => <Tecla key={n} tono="noche" onClick={() => hacer(cerrarExtra(e, c.id, n))}>{t}</Tecla>)}</div>}
      </div></div>
    </article>;
  }
  const cal = CALENDARIO[e.jornada - 1];
  return <section className="mi-entra">
    <Rotulo>Jornada {e.jornada} de {JORNADAS}</Rotulo>
    <Titulo>{lista.length === 0 ? "Bandeja vacía" : lista.length === 1 ? "Queda un correo" : `Hay ${lista.length} correos`} antes de jugar contra {cal.rival}</Titulo>
    <ul className="mt-6 grid gap-4 lg:grid-cols-3">{lista.map((x) => <li key={x.id}><button type="button" onClick={() => { setAbierto(x.id); scrollTo({ top: 0 }); }} className={`group ${tarjeta} mi-press flex h-full w-full items-stretch overflow-hidden text-left transition-colors hover:border-[var(--club)] lg:flex-col`}>
      <Escena dibujo={DIBUJO[x.id] ?? "sobre"} clave={x.id} className="w-28 shrink-0 lg:aspect-video lg:w-full" />
      <span className="flex min-w-0 flex-1 flex-col p-4 sm:p-5"><span className="text-sm text-zinc-400">{x.de}</span><span className="mt-1 text-lg font-bold leading-snug sm:text-xl">{x.asunto}</span><span className="mt-auto pt-3 text-sm" style={{ color: "var(--club)" }}>{e.gente[x.para] || PUESTOS[x.para].nombre}</span></span>
    </button></li>)}</ul>
    {!lista.length && <Tecla className="mt-6" onClick={() => poner(aPrevia(e))}>Al partido</Tecla>}
  </section>;
}

function Opciones<T extends string | number>({ titulo, valor, poner, lista }: { titulo: string; valor: T; poner: (v: T) => void; lista: { v: T; nombre: string; dice: string }[] }) {
  return <fieldset className="mt-8"><legend className="text-lg font-bold sm:text-xl">{titulo}</legend><div className="mt-3 grid gap-3 sm:grid-cols-3">{lista.map((o) => <label key={o.v} className={`cursor-pointer rounded-xl border-2 p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#f6f3ec] ${o.v === valor ? "border-[var(--club)] bg-white/[0.06]" : "border-white/10 hover:border-white/30"}`}>
    <input type="radio" name={titulo} checked={o.v === valor} onChange={() => poner(o.v)} className="sr-only" /><span className="block text-lg font-bold">{o.nombre}</span><span className="text-sm text-zinc-400 sm:text-base">{o.dice}</span></label>)}</div></fieldset>;
}
function Previa({ e, poner }: { e: Estado; poner: (x: Estado) => void }) {
  const [boleto, setBoleto] = useState<number>(80), [tactica, setTactica] = useState<Tactica>("equilibrada"), cal = CALENDARIO[e.jornada - 1];
  return <section className="mi-entra">
    <Rotulo>{cal.casa ? "En casa" : "De visita"} · jornada {e.jornada}</Rotulo><Titulo>{e.club.nombre} contra {cal.rival}</Titulo>
    {cal.casa ? <Opciones titulo="¿A cuánto el boleto?" valor={boleto} poner={setBoleto} lista={BOLETOS.map((b) => ({ v: b.precio, nombre: `${b.nombre} · ${pesos(b.precio)}`, dice: `Llegarían unas ${asistencia(e.aficion, b.factor, e.jornada === JORNADAS).toLocaleString("es-MX")} personas${b.aficion < 0 ? " y se enojan" : b.aficion > 0 ? " y lo agradecen" : ""}` }))} />
      : <p className="mt-6 text-base text-zinc-300 sm:text-xl">Hoy no hay taquilla: solo gastos. {e.viaje ? `El camión cuesta ${pesos(e.viaje)}.` : "El camión ya está pagado."}</p>}
    <Opciones titulo="¿Cómo juegan?" valor={tactica} poner={setTactica} lista={(Object.keys(TACTICAS) as Tactica[]).map((k) => ({ v: k, nombre: TACTICAS[k].nombre, dice: TACTICAS[k].dice }))} />
    <Tecla className="mt-8" onClick={() => { scrollTo({ top: 0 }); poner(jugar(e, { boleto, tactica })); }}>¡A jugar!</Tecla>
  </section>;
}

function Juego2({ e, poner }: { e: Estado; poner: (x: Estado) => void }) {
  const p = e.partido!, [listo, setListo] = useState(false), d = p.nuestros - p.suyos;
  return <section className="mx-auto max-w-4xl">
    <Cancha partido={p} color={e.club.color} nombre={e.club.nombre} onFin={() => setListo(true)} />
    <div className="mt-6 text-center">{listo ? <div className="mi-entra"><p className={`${display} text-3xl font-bold sm:text-5xl`}>{d > 0 ? "¡Ganaron!" : d === 0 ? "Empataron" : "Perdieron"}</p><Tecla className="mt-6" onClick={() => poner(verCorte(e))}>Ver la caja</Tecla></div>
      : <button type="button" onClick={() => poner(verCorte(e))} className="min-h-11 px-4 text-sm text-zinc-500 hover:text-[#f6f3ec]">Saltar al resultado</button>}</div>
  </section>;
}

function Tabla({ e }: { e: Estado }) {
  return <table className="w-full text-base sm:text-lg"><thead><tr className="text-left text-xs text-zinc-500 sm:text-sm"><th className="pb-2 font-normal">#</th><th className="pb-2 font-normal">Equipo</th><th className="pb-2 text-right font-normal">Dif.</th><th className="pb-2 text-right font-normal">Puntos</th></tr></thead>
    <tbody>{tabla(e).map((x, i) => <tr key={x.nombre} className={`${i === 6 ? "border-t-2 border-dashed border-[#c4a882]/60" : "border-t border-white/5"} ${x.nombre === NUESTRO ? "font-bold" : "text-zinc-400"}`} style={x.nombre === NUESTRO ? { color: "var(--club)" } : undefined}><td className="py-2 pr-2 tabular-nums">{i + 1}</td><td>{x.nombre === NUESTRO ? e.club.nombre : x.nombre}</td><td className="text-right tabular-nums">{x.dif > 0 ? "+" : ""}{x.dif}</td><td className="text-right tabular-nums">{x.puntos}</td></tr>)}</tbody>
    <caption className="caption-bottom pt-2 text-left text-xs text-[#c4a882] sm:text-sm">Los dos de abajo de la línea bajan de división.</caption></table>;
}
function CorteCaja({ e, poner }: { e: Estado; poner: (x: Estado) => void }) {
  const c = e.corte!, p = e.partido!;
  return <section className="mi-entra">
    <Rotulo>{e.club.nombre} {p.nuestros} - {p.suyos} {p.rival}</Rotulo><Titulo>El corte de la jornada</Titulo>
    <div className="mt-6 grid gap-5 lg:grid-cols-2">
      <div className="bg-[#f6f3ec] p-5 text-[#0d0d14] sm:p-7" style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 10px),95% 100%,90% calc(100% - 10px),85% 100%,80% calc(100% - 10px),75% 100%,70% calc(100% - 10px),65% 100%,60% calc(100% - 10px),55% 100%,50% calc(100% - 10px),45% 100%,40% calc(100% - 10px),35% 100%,30% calc(100% - 10px),25% 100%,20% calc(100% - 10px),15% 100%,10% calc(100% - 10px),5% 100%,0 calc(100% - 10px))" }}>
        <dl className="grid gap-2 pb-3 text-sm sm:text-lg">
          <div className="flex justify-between gap-4 text-[#5b5b66]"><dt>Había en la caja</dt><dd className="tabular-nums">{pesos(c.antes)}</dd></div>
          {c.renglones.map(([t, n]) => <div key={t} className="flex justify-between gap-4"><dt>{t}</dt><dd className={`shrink-0 font-bold tabular-nums ${n > 0 ? "text-[#007f89]" : ""}`}>{n > 0 ? "+" : ""}{pesos(n)}</dd></div>)}
          {c.prestado > 0 && <div className="flex justify-between gap-4 text-[#94702f]"><dt>No alcanzó: el banco cubrió la diferencia y cobra 10%</dt><dd className="shrink-0 font-bold tabular-nums">+{pesos(c.prestado)}</dd></div>}
          <div className="mt-2 flex justify-between gap-4 border-t-2 border-dashed border-[#0d0d14]/40 pt-3 text-lg font-bold sm:text-2xl"><dt>Queda</dt><dd className="tabular-nums">{pesos(c.despues)}</dd></div>
        </dl>
      </div>
      <div className={`${tarjeta} p-5 sm:p-7`}><Tabla e={e} /></div>
    </div>
    <Tecla className="mt-8" onClick={() => { scrollTo({ top: 0 }); poner(siguiente(e)); }}>{e.jornada < JORNADAS ? `Jornada ${e.jornada + 1}` : "Cómo quedó el club"}</Tecla>
  </section>;
}

const PREGUNTAS: Record<Puesto, string> = {
  deportiva: "¿Qué decisión sobre una persona volverías a pensar?", finanzas: "¿En qué momento se jugaron de verdad el dinero?", patrocinios: "¿A quién le dijeron que no y qué costó?",
  prensa: "¿Qué correo cambiarías si lo pudieras volver a mandar?", operaciones: "¿Qué parecía barato y salió caro?",
};
function Final({ e, otra }: { e: Estado; otra: () => void }) {
  const b = balance(e);
  return <section className="mi-entra">
    <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]"><Escudo {...e.club} className="h-32 sm:h-44" /><div><Rotulo>{e.club.nombre} · fin de temporada</Rotulo><h1 className={`${display} mt-2 text-balance text-4xl font-bold leading-tight sm:text-6xl`}>{b.titulo}</h1></div></div>
    <dl className="mt-8 grid gap-4 sm:grid-cols-2">{b.lecturas.map(([t, d, ok]) => <div key={t} className={`${tarjeta} border-l-4 p-5`} style={{ borderLeftColor: ok ? "var(--club)" : "#3f3f4d" }}><dt className="text-sm text-zinc-400">{t}</dt><dd className="mt-1 text-lg font-bold leading-snug sm:text-xl">{d}</dd></div>)}</dl>
    <h2 className={`${display} mt-12 text-2xl font-bold sm:text-3xl`}>Ahora cuéntenlo ustedes</h2>
    <p className="mt-2 text-base text-zinc-400 sm:text-lg">De pie, un minuto cada quien, frente a toda la mesa.</p>
    <ul className="mt-5 grid gap-3">{LISTA_PUESTOS.map((k) => <li key={k} className={`${tarjeta} grid gap-1 p-4 sm:grid-cols-[14rem_1fr] sm:items-center sm:gap-6 sm:p-5`}><span className="font-bold" style={{ color: "var(--club)" }}>{e.gente[k] || PUESTOS[k].nombre}</span><span className="text-base sm:text-xl">{PREGUNTAS[k]}</span></li>)}</ul>
    <h2 className={`${display} mt-12 text-2xl font-bold sm:text-3xl`}>Lo que hicieron hoy, en un trabajo se llama</h2>
    <ul className="mt-5 flex flex-wrap gap-2">{oficios(e).map((o) => <li key={o} className="rounded-lg border border-[#00f2ff]/40 px-3 py-2 text-sm font-bold text-[#00f2ff] sm:text-base">{o}</li>)}</ul>
    <details className={`${tarjeta} mt-10 p-5`}><summary className="cursor-pointer text-lg font-bold">Todas sus decisiones</summary>
      <ol className="mt-4 grid gap-4">{e.bitacora.map((x, i) => <li key={i} className="border-l-2 border-white/15 pl-4 text-sm sm:text-base"><p className="text-zinc-500">Jornada {x.jornada} · {x.asunto}</p><p className="font-bold">{x.eligio}</p><p className="text-zinc-400">{x.paso}</p></li>)}</ol></details>
    <Tecla tono="papel" className="mt-10" onClick={otra}>Jugar otra vez</Tecla>
  </section>;
}

/** Panel de quien guía la mesa: correo de la persona invitada, sorpresas, deshacer y reglas. */
function Guia({ e, cerrar, poner, deshacer, otra }: { e: Estado; cerrar: () => void; poner: (x: Estado) => void; deshacer: (() => void) | null; otra: () => void }) {
  const [x, setX] = useState({ de: "", asunto: "", cuerpo: "", para: "prensa" }), [seguro, setSeguro] = useState(false), caja = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = caja.current; d?.showModal(); return () => d?.close(); }, []);
  const abierta = e.fase === "correos", usadas = new Set(e.bitacora.map((b) => b.id));
  return <dialog ref={caja} onClose={cerrar} aria-label="Quien guía" className="m-0 ml-auto h-dvh max-h-none w-full max-w-xl overflow-y-auto border-l border-white/15 bg-[#0b0b12] p-5 text-[#f6f3ec] backdrop:bg-black/70 sm:p-8">
    <div className="flex items-center justify-between"><h2 className={`${display} text-2xl font-bold`}>Quien guía</h2><button type="button" onClick={cerrar} className="min-h-11 px-2 text-zinc-400 hover:text-white">Cerrar</button></div>
    <ul className="mt-4 grid gap-2 text-sm leading-relaxed text-zinc-300"><li>Lee el correo en voz alta y haz la pregunta. No des tu opinión.</li><li>Que hable primero quien menos ha hablado.</li><li>Tres minutos por correo. Si se traban, votan.</li></ul>
    <h3 className="mt-8 text-lg font-bold">Correo de la persona invitada</h3>
    {!abierta ? <p className="mt-2 text-sm text-zinc-500">Se puede mandar mientras contestan correos.</p> : e.extras.length >= 2 ? <p className="mt-2 text-sm text-zinc-500">Ya hay dos esperando respuesta.</p> : <form className="mt-3 grid gap-3" onSubmit={(v) => { v.preventDefault(); const n = agregarExtra(e, x); if (n !== e) { poner(n); cerrar(); } }}>
      <input value={x.de} maxLength={40} onChange={(v) => setX({ ...x, de: v.target.value })} placeholder="Quién escribe (un aficionado, un proveedor…)" aria-label="Quién escribe" className={campo} />
      <input required value={x.asunto} maxLength={70} onChange={(v) => setX({ ...x, asunto: v.target.value })} placeholder="Asunto" aria-label="Asunto" className={campo} />
      <textarea required value={x.cuerpo} maxLength={600} rows={4} onChange={(v) => setX({ ...x, cuerpo: v.target.value })} placeholder="¿Qué necesita o de qué se queja?" aria-label="Mensaje" className={campo} />
      <select value={x.para} onChange={(v) => setX({ ...x, para: v.target.value })} aria-label="Para quién" className={campo}>{LISTA_PUESTOS.map((k) => <option key={k} value={k}>Para {PUESTOS[k].nombre}</option>)}</select>
      <Tecla type="submit">Mandar a la bandeja</Tecla></form>}
    <h3 className="mt-8 text-lg font-bold">Sorpresas</h3>
    <div className="mt-3 grid gap-3">{SORPRESAS.map((s) => <button key={s.id} type="button" disabled={!abierta || usadas.has(s.id)} onClick={() => { poner(lanzarSorpresa(e, s.id)); cerrar(); }} className="mi-press rounded-xl border border-white/15 p-3 text-left disabled:opacity-40"><b>{s.nombre}</b><span className="block text-sm text-zinc-400">{s.paso}</span></button>)}</div>
    <div className="mt-8 flex flex-wrap gap-3 border-t border-white/10 pt-6">
      <Tecla tono="noche" disabled={!deshacer} onClick={() => { deshacer?.(); cerrar(); }}>Deshacer lo último</Tecla>
      {seguro ? <Tecla tono="papel" onClick={otra}>Sí, borrar la partida</Tecla> : <Tecla tono="noche" onClick={() => setSeguro(true)}>Empezar de nuevo</Tecla>}</div>
    <p className="mt-6 text-xs leading-relaxed text-zinc-500">La partida vive solo en este navegador. Los correos que escribe la mesa los lee una IA para contestar como el personaje; no se guardan.</p>
  </dialog>;
}

export default function Juego() {
  const [e, setE] = useState<Estado | null>(null), [previa, setPrevia] = useState<Estado | null>(null), [antes, setAntes] = useState<Estado | null>(null), [guia, setGuia] = useState(false), [vuelta, setVuelta] = useState(0), [listo, setListo] = useState(false);
  useEffect(() => { const t = setTimeout(() => { try { setPrevia(leerPartida(localStorage.getItem(GUARDADA))); } catch { /* sin almacenamiento se juega igual */ } setListo(true); }, 0); return () => clearTimeout(t); }, []);
  const guardar = (x: Estado | null) => { try { if (x) localStorage.setItem(GUARDADA, JSON.stringify(x)); else localStorage.removeItem(GUARDADA); } catch { /* igual */ } };
  const poner = (x: Estado) => { if (x === e) return; setAntes(e); setE(x); guardar(x); };
  const otra = () => { guardar(null); setE(null); setPrevia(null); setAntes(null); setGuia(false); scrollTo({ top: 0 }); };
  const color = e?.club.color ?? COLORES[0];
  return <div data-clarity-mask="True" className="min-h-dvh bg-[#050508] text-[#f6f3ec]" style={{ "--club": color } as CSSProperties}>
    <style>{`@keyframes ac-gol{0%{transform:scale(.3) rotate(-6deg);opacity:0}25%{transform:scale(1.15) rotate(2deg);opacity:1}100%{transform:scale(1);opacity:1}}.ac-gol{animation:ac-gol .5s cubic-bezier(.34,1.56,.64,1) both;text-shadow:0 6px 0 #050508}`}</style>
    {!e ? (listo && <Inicio previa={previa} empezar={(x) => { scrollTo({ top: 0 }); poner(x); }} seguir={() => previa && poner(previa)} />) : <>
      <header className="sticky top-0 z-10 border-b border-white/10 bg-[#050508] px-4 py-3 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-3 flex items-center gap-3"><Escudo {...e.club} className="h-9 sm:h-11" /><p className={`${display} min-w-0 flex-1 truncate text-lg font-bold sm:text-2xl`}>{e.club.nombre}</p>
            <button type="button" onClick={() => setGuia(true)} className="min-h-11 rounded-lg border border-white/15 px-3 text-sm text-zinc-300 hover:border-white/40">Quien guía</button></div>
          {e.fase !== "partido" && <Marcador e={e} />}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
        {e.fase === "correos" && <Correos key={`${e.jornada}-${vuelta}`} e={e} poner={poner} />}
        {e.fase === "previa" && <Previa key={e.jornada} e={e} poner={poner} />}
        {e.fase === "partido" && <Juego2 key={e.jornada} e={e} poner={poner} />}
        {e.fase === "corte" && <CorteCaja e={e} poner={poner} />}
        {e.fase === "final" && <Final e={e} otra={otra} />}
      </main>
      {guia && <Guia e={e} cerrar={() => setGuia(false)} poner={(x) => { poner(x); setVuelta(vuelta + 1); }} deshacer={antes ? () => { setE(antes); guardar(antes); setAntes(null); setVuelta(vuelta + 1); } : null} otra={otra} />}
    </>}
  </div>;
}
