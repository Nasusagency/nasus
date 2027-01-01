"use client";

import { useState } from "react";
import {
  BOLETOS, CALENDARIO, CLUB, JORNADAS, NUESTRO, PUESTOS, TACTICAS, asistencia, balance, jugar, lugar, pesos, tabla, verCorte, type Estado, type Tactica,
} from "@/lib/academia/futbol";
import Mesa from "../_mesa/Mesa";
import type { Libreto, Paso } from "../_mesa/libreto";
import { Escudo, Opciones, Rotulo, Tecla, Titulo, display } from "../_ui/Piezas";
import Cancha from "./Cancha";

const Marca = ({ e }: { e: Estado }) => <><p className="text-[11px] text-zinc-400 sm:text-sm">Lugar</p><p className="font-pixel text-xl sm:text-3xl">{lugar(e)}<span className="text-sm text-zinc-500">/8</span></p></>;

function Previa({ e, poner }: Paso<Estado>) {
  const [boleto, setBoleto] = useState<number>(80), [tactica, setTactica] = useState<Tactica>("equilibrada"), cal = CALENDARIO[e.jornada - 1];
  return <section className="mi-entra">
    <Rotulo>{cal.casa ? "En casa" : "De visita"} · jornada {e.jornada}</Rotulo><Titulo>{e.club.nombre} contra {cal.rival}</Titulo>
    {cal.casa ? <Opciones titulo="¿A cuánto el boleto?" valor={boleto} poner={setBoleto} lista={BOLETOS.map((b) => ({ v: b.precio, nombre: `${b.nombre} · ${pesos(b.precio)}`, dice: `Llegarían unas ${asistencia(e.aficion, b.factor, e.jornada === JORNADAS).toLocaleString("es-MX")} personas${b.aficion < 0 ? " y se enojan" : b.aficion > 0 ? " y lo agradecen" : ""}` }))} />
      : <p className="mt-6 text-base text-zinc-300 sm:text-xl">Hoy no hay taquilla: solo gastos. {e.viaje ? `El camión cuesta ${pesos(e.viaje)}.` : "El camión ya está pagado."}</p>}
    <Opciones titulo="¿Cómo juegan?" valor={tactica} poner={setTactica} lista={(Object.keys(TACTICAS) as Tactica[]).map((k) => ({ v: k, nombre: TACTICAS[k].nombre, dice: TACTICAS[k].dice }))} />
    <Tecla className="mt-8" onClick={() => { scrollTo({ top: 0 }); poner(jugar(e, { boleto, tactica })); }}>¡A jugar!</Tecla>
  </section>;
}

function Pasa({ e, poner }: Paso<Estado>) {
  const p = e.partido!, [listo, setListo] = useState(false), d = p.nuestros - p.suyos;
  return <section className="mx-auto max-w-4xl">
    <style>{`@keyframes ac-gol{0%{transform:scale(.3) rotate(-6deg);opacity:0}25%{transform:scale(1.15) rotate(2deg);opacity:1}100%{transform:scale(1);opacity:1}}.ac-gol{animation:ac-gol .5s cubic-bezier(.34,1.56,.64,1) both;text-shadow:0 6px 0 #050508}`}</style>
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

const LIBRETO: Libreto<Estado> = {
  id: "club", motor: CLUB, titulo: "El club", dice: "Va en último lugar, debe dinero y faltan seis partidos. Desde hoy lo dirigen ustedes.", dibujo: "balon", empezar: "Tomar el club",
  nombrar: { pregunta: "¿Cómo se llama el club?", ejemplo: "Barrio Norte FC" }, Insignia: Escudo, puestos: PUESTOS, aficion: "Afición", tanda: "Jornada",
  antes: (e) => `antes de jugar contra ${CALENDARIO[e.jornada - 1].rival}`, sigue: "Al partido", apretado: 20_000, Marca, Previa, Pasa,
  dibujos: {
    lavanderia: "moneda", camion: "camion", panaderia: "tienda", cometa: "balon", apuestas: "ticket", audio: "voz", "sin-uniformes": "playera", playeras: "playera", banco: "moneda", porra: "megafono", carretera: "camion",
    salida: "camion", lesion: "balon", familias: "personas", secundaria: "personas", "oferta-nico": "balon", concierto: "megafono", factura: "hoja", capitan: "chat", sobrecupo: "ticket", premio: "moneda", carta: "megafono",
  },
  corte: {
    rotulo: (e) => `${e.club.nombre} ${e.partido!.nuestros} - ${e.partido!.suyos} ${e.partido!.rival}`, titulo: "El corte de la jornada",
    presta: "No alcanzó: el banco cubrió la diferencia y cobra 10%", ultimo: "Cómo quedó el club", Lado: Tabla,
  },
  balance,
  preguntas: {
    deportiva: "¿Qué decisión sobre una persona volverías a pensar?", finanzas: "¿En qué momento se jugaron de verdad el dinero?", patrocinios: "¿A quién le dijeron que no y qué costó?",
    prensa: "¿Qué correo cambiarías si lo pudieras volver a mandar?", operaciones: "¿Qué parecía barato y salió caro?",
  },
  casa: ["apuestas", "lesion", "sobrecupo", "banco"],
};

export default function Juego() {
  return <Mesa l={LIBRETO} />;
}
