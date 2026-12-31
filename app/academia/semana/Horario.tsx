"use client";

import { useState } from "react";
import { medianoche } from "@/lib/academia/dias";
import { LIMITES, fecha, franja, leerHorario, posibles, rato, sesiones, sugerida, type Horario } from "@/lib/academia/horario";
import { Rotulo, Tecla, campo } from "../_ui/Piezas";

const SEMANA = [[1, "L", "lunes"], [2, "M", "martes"], [3, "M", "miércoles"], [4, "J", "jueves"], [5, "V", "viernes"], [6, "S", "sábado"], [0, "D", "domingo"]] as const;
const CADA: [number, string][] = [[1, "Todos esos días"], [2, "Un día sí y uno no"], ...[3, 4, 5, 6].map((n): [number, string] => [n, `Cada ${n} días`]), [7, "Una vez por semana"], [14, "Cada dos semanas"]];
const DURA = [45, 60, 75, 90, 105, 120, 150, 180, 240, 300, 360, 480, 600, 720, 840];
const aHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
/** Todas las sesiones en un renglón: «lun 4 · mar 5 · mié 6 de enero». El mes se dice cuando cambia. */
function dias(t: number[]): string {
  const f = (x: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", ...o }).format(x), mes = (x: number) => f(x, { month: "long" });
  return t.map((x, i) => `${f(x, { weekday: "short" })} ${f(x, { day: "numeric" })}${mes(x) !== (t[i + 1] ? mes(t[i + 1]) : "") ? ` de ${mes(x)}` : ""}`).join(" · ");
}

export type Elegido = { ritmo: "real" | "guia"; horario: Horario; cuando?: number };
type P = {
  de: Horario; ritmo: "real" | "guia"; ahora: number;
  /** Cuántas sesiones faltan y cuál era la que seguía. */
  faltan: number; plan: number | null; primera?: boolean;
  /** El día de hoy ya se está jugando: la fecha que se escoge es la de después. */
  hoy?: boolean;
  boton: string; mandar: (x: Elegido) => Promise<boolean>;
};
/** Qué días se juega, a qué hora, cuánto dura cada sesión y cada cuánto. Lo que se ve abajo es lo que se guarda. */
export default function PonHorario({ de, ritmo: ritmo0, ahora, faltan, plan, primera, hoy, boton, mandar }: P) {
  const [ritmo, setRitmo] = useState(ritmo0), [h, setH] = useState(de), [cual, setCual] = useState<number | null>(null), [va, setVa] = useState(false);
  const pon = (x: Partial<Horario>) => setH({ ...h, ...x }), mal = leerHorario(h).error;
  const libres = mal ? [] : posibles(h, hoy ? medianoche(ahora) + 86_399_999 : ahora), planeada = plan ?? (mal || !primera ? 0 : sugerida(h, ahora));
  // Si cambió la hora, se queda el mismo día; si ese día ya no se juega, el que sigue.
  const cuando = libres.find((t) => t === cual) ?? libres.find((t) => t >= medianoche(planeada)) ?? libres[0];
  const duras = DURA.includes(h.dura) ? DURA : [...DURA, h.dura].sort((a, b) => a - b), etiqueta = "text-sm text-zinc-400";
  return <div className="grid gap-5">
    <label className={etiqueta}>Cómo avanza<select value={ritmo} onChange={(x) => setRitmo(x.target.value as "real" | "guia")} className={`${campo} mt-1`}><option value="real">Abre y cierra solo</option><option value="guia">Yo lo abro y lo cierro</option></select></label>
    {ritmo === "real" && <>
      <div className="grid gap-4 sm:grid-cols-2"><label className={etiqueta}>Empieza<input type="time" value={aHora(h.empieza)} min={aHora(LIMITES.abre)} max={aHora(LIMITES.cierra - LIMITES.dura[0])} onChange={(x) => { const [a, b] = x.target.value.split(":").map(Number); if (Number.isInteger(a) && Number.isInteger(b)) pon({ empieza: a * 60 + b }); }} className={`${campo} mt-1 min-h-[54px]`} /></label>
        <label className={etiqueta}>Dura<select value={h.dura} onChange={(x) => pon({ dura: Number(x.target.value) })} className={`${campo} mt-1`}>{duras.map((d) => <option key={d} value={d}>{rato(d)}</option>)}</select></label></div>
      <fieldset><legend className={etiqueta}>Qué días</legend><div className="mt-1 grid grid-cols-7 gap-1.5">{SEMANA.map(([d, l, n]) => { const si = h.dias.includes(d); return <button key={d} type="button" aria-pressed={si} aria-label={n} onClick={() => pon({ dias: si ? h.dias.filter((y) => y !== d) : [...h.dias, d].sort() })} className={`font-pixel min-h-12 rounded-lg border-2 text-lg ${si ? "border-[#00f2ff] bg-[#00f2ff]/15 text-[#f6f3ec]" : "border-white/15 text-zinc-500"}`}>{l}</button>; })}</div></fieldset>
      <div className="grid gap-4 sm:grid-cols-2"><label className={etiqueta}>Cada cuánto<select value={h.cada} onChange={(x) => pon({ cada: Number(x.target.value) })} className={`${campo} mt-1`}>{CADA.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></label>
        <label className={etiqueta}>{primera ? "Empiezan el" : "La siguiente es el"}<select value={cuando ?? ""} disabled={!libres.length} onChange={(x) => setCual(Number(x.target.value))} className={`${campo} mt-1`}>{libres.map((t) => <option key={t} value={t}>{fecha(t)}</option>)}</select></label></div>
      {mal ? <p role="alert" className="text-base text-[#c4a882]">{mal}</p> : cuando && faltan > 0 && <div aria-live="polite" className="border-l-4 border-[#00f2ff] pl-4"><Rotulo>{faltan === 1 ? "La última sesión" : `${faltan} sesiones de ${rato(h.dura)}`}</Rotulo><p className="mt-1 text-base leading-relaxed">{dias(sesiones(h, cuando, faltan))}<span className="block text-zinc-400">{franja(cuando, h.dura)}, hora del centro de México</span></p></div>}</>}
    <Tecla className="justify-self-start" disabled={va || (ritmo === "real" && (!!mal || !cuando))} onClick={async () => { setVa(true); if (await mandar({ ritmo, horario: h, ...(ritmo === "real" && cuando ? { cuando } : {}) })) setCual(null); setVa(false); }}>{boton}</Tecla></div>;
}
