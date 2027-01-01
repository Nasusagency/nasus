"use client";

import { useState } from "react";
import Escena from "@/app/_ui/Escena";
import { ANTES, CANAL, CUANDO, PUESTOS_CANAL, SEMANAS, TIPOS, alcance, balance, despues, estrenar, ideaDe, ideasDe, mil, vistas, type Cuando, type Estado } from "@/lib/academia/canal";
import Mesa from "../_mesa/Mesa";
import type { Libreto, Paso } from "../_mesa/libreto";
import { Opciones, Rotulo, Tecla, Titulo, display, tarjeta } from "../_ui/Piezas";
import Estreno from "./Estreno";

/** La placa del canal: una pantalla de pixeles con sus iniciales. */
function Placa({ nombre, color, className = "" }: { nombre: string; color: string; className?: string }) {
  const letras = nombre.split(/\s+/).filter((p) => !/^(de|del|la|el|las|los|y)$/i.test(p)).map((p) => p[0]).join("").slice(0, 2).toUpperCase() || nombre[0]?.toUpperCase();
  return <svg viewBox="0 0 14 12" shapeRendering="crispEdges" aria-hidden="true" className={className}>
    <path d="M1 0h12v1h1v8h-1v1h-4v1h2v1H3v-1h2v-1H1V9H0V1h1z" fill={color} /><path d="M1 1h12v8H1z" fill="#0b0b12" />
    <text x="7" y="6.6" textAnchor="middle" fontSize="4.6" fontWeight="700" fill={color} style={{ fontFamily: "var(--font-pixel)" }}>{letras}</text>
  </svg>;
}

const Marca = ({ e }: { e: Estado }) => <><p className="text-[11px] text-zinc-400 sm:text-sm">Miles que los siguen</p><p className="font-pixel whitespace-nowrap text-xl tabular-nums sm:text-3xl">{Math.round(e.seguidores / 1000)}<span className="text-sm text-zinc-500">/{ANTES / 1000}</span></p></>;

function Previa({ e, poner }: Paso<Estado>) {
  const [idea, setIdea] = useState(""), [cuando, setCuando] = useState<Cuando>("manana");
  return <section className="mi-entra">
    <Rotulo>Semana {e.jornada} de {SEMANAS}</Rotulo><Titulo>¿Qué video hacen?</Titulo>
    <fieldset className="mt-6"><legend className="sr-only">La idea del video</legend><div className="grid gap-4 lg:grid-cols-3">{ideasDe(e).map((x) => { const [a, b] = alcance(e, x.tipo); return <label key={x.id} className={`group ${tarjeta} flex cursor-pointer overflow-hidden border-2 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#f6f3ec] lg:flex-col ${idea === x.id ? "!border-[var(--club)] bg-white/[0.06]" : "hover:border-white/30"}`}>
      <input type="radio" name="idea" checked={idea === x.id} onChange={() => setIdea(x.id)} className="sr-only" />
      <Escena dibujo={x.dibujo} clave={x.id} className="w-24 shrink-0 sm:w-40 lg:aspect-video lg:w-full" />
      <span className="flex min-w-0 flex-1 flex-col p-4 sm:p-5"><span className="text-lg font-bold leading-snug sm:text-xl">{x.nombre}</span><span className="mt-1 text-sm leading-relaxed text-zinc-300 sm:text-base">{x.dice}</span>
        <span className="mt-auto pt-3 text-sm text-zinc-400"><b style={{ color: "var(--club)" }}>{TIPOS[x.tipo].nombre}.</b> {TIPOS[x.tipo].dice}</span><span className="mt-1 text-sm font-bold sm:text-base">Entre {mil(a)} y {vistas(b)}</span></span>
    </label>; })}</div></fieldset>
    <Opciones titulo="¿Cuándo sale?" valor={cuando} poner={setCuando} lista={(Object.keys(CUANDO) as Cuando[]).map((k) => ({ v: k, nombre: CUANDO[k].nombre, dice: CUANDO[k].dice }))} />
    <Tecla className="mt-8" disabled={!idea} onClick={() => { scrollTo({ top: 0 }); poner(estrenar(e, { idea, cuando })); }}>{idea ? "Subirlo" : "Escojan un video"}</Tecla>
  </section>;
}

function Pasa({ e, poner }: Paso<Estado>) {
  const d = e.estreno!, x = ideaDe(d.idea)!, [listo, setListo] = useState(false), dif = d.despues - d.antes;
  return <section>
    <Rotulo>{e.club.nombre} · semana {e.jornada}</Rotulo><Titulo>{x.nombre}</Titulo>
    <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.7fr_1fr] lg:gap-6">
      <Estreno d={d} nombre={x.nombre} dibujo={x.dibujo} color={e.club.color} listo={listo} onFin={() => setListo(true)} />
      <div className="order-first min-h-11 lg:order-none lg:min-h-24 lg:col-start-1">{listo ? <div className="mi-entra">
        <p className={`${display} text-balance text-2xl font-bold leading-tight sm:text-4xl`}>{d.vistas >= d.antes * 1.25 ? "Todo mundo lo está compartiendo" : d.vistas >= d.antes * 0.9 ? "Gustó" : "Pasó sin hacer mucho ruido"}</p>
        {d.falla && <p className="mt-3 border-l-4 border-[#c4a882] pl-4 text-base leading-relaxed sm:text-lg"><b className="text-[#c4a882]">Nadie lo revisó.</b> {d.falla}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3"><Tecla onClick={() => poner(CANAL.verCorte(e))}>Ver la caja</Tecla><p className="text-base sm:text-lg"><b className="tabular-nums">{dif < 0 ? "−" : "+"}{Math.abs(dif).toLocaleString("es-MX")}</b> seguidores esta semana</p></div>
      </div> : <button type="button" onClick={() => setListo(true)} className="min-h-11 text-sm text-zinc-500 hover:text-[#f6f3ec]">Saltar al resultado</button>}</div>
    </div>
  </section>;
}

/** Con cuántos terminó cada semana, contra los que tenían antes de la broma. */
function Seguidores({ e }: { e: Estado }) {
  const h = e.historial, piso = Math.min(...h, 100_000) * 0.92, techo = Math.max(...h, ANTES) * 1.08;
  const X = (i: number) => 14 + i * 48, Y = (n: number) => 168 - (n - piso) / (techo - piso) * 148, ultimo = h.length - 1, meta = Y(ANTES), baja = ultimo > 0 && h[ultimo] < h[ultimo - 1];
  return <figure>
    <figcaption className="text-base font-bold sm:text-lg">Seguidores</figcaption>
    <svg viewBox="0 0 320 196" role="img" aria-label={`Seguidores por semana: ${h.map((n, i) => `${i ? `semana ${i}` : "al empezar"}, ${mil(n)}`).join("; ")}. Antes de la broma eran ${mil(ANTES)}.`} className="mx-auto mt-2 w-full max-w-md">
      <path d={`M14 ${meta}H306`} stroke="#c4a882" strokeWidth="1" strokeDasharray="4 4" /><text x="14" y={meta - 6} fontSize="11" fill="#a1a1aa">Antes de la broma: {mil(ANTES)}</text>
      <polyline points={h.map((n, i) => `${X(i)},${Y(n)}`).join(" ")} fill="none" stroke="var(--club)" strokeWidth="2" strokeLinejoin="round" />
      {h.map((n, i) => <g key={i}><circle cx={X(i)} cy={Y(n)} r={i === ultimo ? 5 : 4} fill="var(--club)" stroke="#0b0b12" strokeWidth="2" /><circle cx={X(i)} cy={Y(n)} r="14" fill="transparent"><title>{`${i ? `Semana ${i}` : "Al empezar"}: ${mil(n)}`}</title></circle></g>)}
      <text x={X(ultimo)} y={Y(h[ultimo]) + (baja ? 24 : -12)} stroke="#0b0b12" strokeWidth="6" paintOrder="stroke" fontSize="14" fontWeight="700" textAnchor={ultimo > 4 ? "end" : ultimo ? "middle" : "start"} fill="#f6f3ec">{mil(h[ultimo])}</text>
      {Array.from({ length: SEMANAS + 1 }, (_, i) => <text key={i} x={i ? X(i) : 0} y="190" fontSize="11" textAnchor={i ? "middle" : "start"} fill="#8b8b96">{i || "Inicio"}</text>)}
    </svg>
    <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">{e.confianza < 45 ? "Mientras no les crean, cada semana se va gente aunque el video guste." : "Los ve mucha gente. Los siguen quienes les creen."}</p>
  </figure>;
}

const LIBRETO: Libreto<Estado> = {
  id: "canal", motor: CANAL, titulo: "El canal", dice: "Hicieron una broma, salió mal y medio mundo se enteró. Quedan seis videos para que la gente regrese.", dibujo: "camara", empezar: "Tomar el canal",
  nombrar: { pregunta: "¿Cómo se llama el canal?", ejemplo: "Los de Atrás" }, Insignia: Placa, puestos: PUESTOS_CANAL, aficion: "Comunidad", tanda: "Semana",
  antes: () => "antes de grabar", sigue: "A grabar", apretado: 10_000, Marca, Previa, Pasa,
  dibujos: {
    lucha: "tienda", "video-viejo": "ventana", cuarto: "candado", contrato: "hoja", moneda: "moneda", recorte: "voz", domingo: "personas", nieta: "chat", perro: "perro", tendencia: "telefono", jabon: "caja", perdieron: "moneda",
    hater: "chats", permiso: "credencial", cansancio: "calendario", "agencia-manda": "hoja", "sin-nacho": "ticket", cuenta: "candado", nacho: "chat", mochila: "mochila", ubicacion: "ventana", reparto: "moneda", ultimo: "megafono",
  },
  corte: {
    rotulo: (e) => `${ideaDe(e.estreno!.idea)!.nombre} · ${vistas(e.estreno!.vistas)}`, titulo: "El corte de la semana",
    presta: "No alcanzó: las familias pusieron lo que faltaba", ultimo: "Cómo quedó el canal", Lado: Seguidores,
  },
  balance, despues,
  preguntas: {
    deportiva: "¿Qué video harías otra vez, aunque lo hubiera visto menos gente?", finanzas: "¿Qué dinero les salió más caro?", patrocinios: "¿A quién le dijeron que no y qué costó?",
    prensa: "¿Qué mensaje volverías a escribir?", operaciones: "¿Qué se habría evitado con una revisada más?",
  },
  casa: ["moneda", "cansancio", "sin-nacho", "reparto", "ubicacion"],
};

export default function Juego() {
  return <Mesa l={LIBRETO} />;
}
