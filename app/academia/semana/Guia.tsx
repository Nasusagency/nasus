"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { COLORES, pesos } from "@/lib/academia/futbol";
import { DIAS } from "@/lib/academia/dias";
import type { VistaGuia } from "@/lib/academia/semana";
import Icono from "../_ui/Icono";
import { Escudo, Rotulo, Tecla, campo, display, tarjeta } from "../_ui/Piezas";

type Fila = VistaGuia & { codigo: string; /** Quién prendió los avisos en su celular. */ avisos: string[] };
type Mandar = (b: Record<string, unknown>) => Promise<boolean>;
const FASE = { espera: "Esperando al equipo", abierto: "Día abierto", noche: "Cerrado por hoy", final: "Terminada" };
const enMx = (t: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", ...o }).format(t);
const cuando = (t: number) => enMx(t, { weekday: "short", hour: "numeric" }), hora = (t: number) => enMx(t, { hour: "numeric", minute: "2-digit" }), lista = (x: string[]) => new Intl.ListFormat("es-MX").format(x);
/** Solo aquí: en el juego no aparece que alguien se enteró. */
const ALERTA = { tono: "Escribió algo fuera de tono. No salió: el juego le pidió escribirlo de otra forma.", cuidado: "Escribió algo de su vida que conviene platicar hoy, en persona y con calma. Empieza por preguntarle cómo está, no por el juego. Para orientarte, Línea de la Vida: 800 911 2000. Si hay peligro, 911." };

function Nueva({ mandar }: { mandar: Mandar }) {
  const [nombre, setNombre] = useState(""), [color, setColor] = useState<string>(COLORES[0]), [ritmo, setRitmo] = useState("real"), [corte, setCorte] = useState("21");
  return <form className={`${tarjeta} mt-8 grid gap-5 p-5 sm:p-7`} onSubmit={async (x) => { x.preventDefault(); if (await mandar({ a: "crear", nombre, color, ritmo, corte: Number(corte) })) setNombre(""); }}>
    <h2 className={`${display} text-2xl font-bold`}>Nueva semana</h2>
    <div className="flex flex-wrap items-end gap-4"><label className="min-w-60 flex-1 text-sm text-zinc-400">Nombre del club<input value={nombre} maxLength={24} onChange={(x) => setNombre(x.target.value)} placeholder="Barrio Norte FC" className={`${campo} mt-1`} /></label>
      <div role="radiogroup" aria-label="Color" className="flex gap-2">{COLORES.map((c, i) => <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={`Color ${i + 1}`} onClick={() => setColor(c)} className={`h-12 w-10 rounded-lg border-4 ${c === color ? "border-[#f6f3ec]" : "border-transparent"}`} style={{ background: c }} />)}</div></div>
    <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm text-zinc-400">Ritmo<select value={ritmo} onChange={(x) => setRitmo(x.target.value)} className={`${campo} mt-1`}><option value="real">Un día del juego = un día real</option><option value="guia">Yo abro y cierro cada día</option></select></label>
      {ritmo === "real" && <label className="text-sm text-zinc-400">A qué hora cierra el día<select value={corte} onChange={(x) => setCorte(x.target.value)} className={`${campo} mt-1`}>{[17, 18, 19, 20, 21, 22, 23].map((h) => <option key={h} value={h}>{h - 12}:00 p.m.</option>)}</select></label>}</div>
    <Tecla type="submit" className="justify-self-start">Crear</Tecla></form>;
}

function Partida({ s, mandar }: { s: Fila; mandar: Mandar }) {
  const [qr, setQr] = useState(""), [copiado, setCopiado] = useState(false), [borrar, setBorrar] = useState(false), [cierra, setCierra] = useState(0), [libera, setLibera] = useState<string | null>(null);
  const liga = typeof location === "undefined" ? "" : `${location.origin}/academia/semana/${s.codigo}`, cupo = s.puestos.some((p) => !p.dentro) && s.fase !== "final";
  useEffect(() => { let vivo = true; void QRCode.toDataURL(liga, { margin: 1, width: 480 }).then((x) => { if (vivo) setQr(x); }).catch(() => {}); return () => { vivo = false; }; }, [liga]);
  // Cerrar el día no tiene regreso: si alguien sigue trabajando, se pregunta con nombres.
  const trabajan = s.puestos.filter((p) => p.dentro && !p.listo).map((p) => p.apodo), sinFinanzas = !s.puestos.find((p) => p.puesto === "finanzas")?.dentro, faltan = lista(trabajan as string[]), enJunta = s.acuerdos.filter((a) => a.sala?.inicio && !a.cerrado);
  return <li className={`${tarjeta} p-5 sm:p-7`}>
    <div className="flex flex-wrap items-center gap-4"><Escudo {...s.club} className="h-14" /><div className="flex-1"><h2 className={`${display} text-2xl font-bold`}>{s.club.nombre}</h2><p className="text-sm text-zinc-400">{s.dia ? `${DIAS[s.dia - 1]} · ` : ""}{FASE[s.fase]}{s.cierraEn ? ` · cierra ${cuando(s.cierraEn)}` : s.abreEn ? ` · abre ${cuando(s.abreEn)}` : ""}</p></div>
      {s.dia > 0 && <p className="text-right text-sm text-zinc-400"><span className="font-pixel block text-2xl text-[#f6f3ec]">{pesos(s.caja)}</span>Afición {s.aficion} · Ánimo {s.animo} · Confianza {s.confianza}</p>}</div>
    <div className={`mt-6 grid gap-6 ${cupo ? "lg:grid-cols-[auto_1fr]" : ""}`}>
      {cupo && <div className="text-center">{qr && <img src={qr} alt={`Código para entrar a ${s.club.nombre}`} className="mx-auto h-56 w-56" />}<p className="font-pixel mt-3 text-xl tracking-widest">{s.codigo}</p><button type="button" onClick={() => { void navigator.clipboard?.writeText(liga).then(() => setCopiado(true)).catch(() => {}); }} className="min-h-11 text-sm text-[#00f2ff]">{copiado ? "Enlace copiado" : "Copiar enlace"}</button></div>}
      <div><ul className="grid gap-2">{s.puestos.map((p) => <li key={p.puesto} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-white/10 pb-2"><span className="flex items-center gap-2"><b>{p.apodo ?? "—"}</b> <span className="text-sm text-zinc-400">{p.cargo}</span>{p.dentro && s.avisos.includes(p.puesto) && <span title="Recibe avisos en su celular"><Icono de="campana" className="h-4 w-4 text-[#00f2ff]" /><span className="sr-only">Recibe avisos en su celular</span></span>}</span><span className="flex items-center gap-3 text-sm text-zinc-400">{!p.apodo ? "Libre" : !p.dentro ? "Esperando celular nuevo" : s.fase === "abierto" ? [p.lugar === "casa" ? "En casa" : p.lugar === "oficina" ? "En la oficina" : "No ha llegado", p.lugar && (p.listo ? "terminó" : p.tarea ? "tarea hecha" : "trabajando")].filter(Boolean).join(" · ") : "Dentro"}
        {p.dentro && s.fase !== "final" && (libera === p.puesto ? <button type="button" onClick={() => { setLibera(null); void mandar({ a: "liberar", codigo: s.codigo, puesto: p.puesto }); }} className="min-h-9 text-[#c4a882]">¿Seguro? Liberar</button> : <button type="button" onClick={() => setLibera(p.puesto)} className="min-h-9 underline">Cambió de celular</button>)}</span></li>)}</ul>
        {s.fase === "abierto" && s.acuerdos.map((a) => <p key={a.asunto} className="mt-3 text-sm"><b>{a.asunto}:</b> <span className="text-zinc-400">{a.cerrado ? "cerrado" : a.sala ? `${lista(a.sala.gente)} ${a.sala.gente.length > 1 ? "están" : "está"} ${a.sala.inicio ? `en junta desde las ${hora(a.sala.inicio)}` : "en la sala, esperando"}` : `se tienen que juntar ${lista(a.llevan)}`}</span></p>)}
        {s.alertas.length > 0 && <details className="mt-5 rounded-xl border border-[#c4a882]/50 p-3 text-sm"><summary className="min-h-9 cursor-pointer py-1.5 text-[#c4a882]">{s.alertas.length === 1 ? "Un aviso para ti" : `${s.alertas.length} avisos para ti`}</summary><ul className="mt-2 grid gap-3 leading-relaxed">{[...s.alertas].reverse().map((x) => <li key={`${x.hora}-${x.clase}`}><b>{x.nombre}</b> <span className="text-zinc-400">{DIAS[x.dia - 1]}, {hora(x.hora)}</span><span className="block">{ALERTA[x.clase]}</span></li>)}</ul></details>}
        {s.fase === "espera" && <p className="mt-4 text-sm leading-relaxed text-zinc-400">Se juega desde tres personas; los puestos libres los cubre el becario. {sinFinanzas ? <b className="text-[#c4a882]">Que Finanzas no se quede libre: sin ese puesto nadie autoriza gastos.</b> : "Si son más de cinco, compartan puesto."}</p>}
        {cierra === s.dia && s.fase === "abierto" && trabajan.length + enJunta.length > 0 && <p role="alert" className="mt-4 text-sm text-[#c4a882]">{enJunta.length > 0 && "Hay gente en junta: si cierras, no van a poder firmar. "}{trabajan.length > 0 && `${trabajan.length === 1 ? `Falta que termine ${faltan}` : `Faltan por terminar ${faltan}`}. Si cierras, su día se queda como va.`}</p>}
        <div className="mt-6 flex flex-wrap gap-4">{s.fase === "espera" && s.ritmo === "real" ? <>{s.abreEn ? <p className="flex min-h-13 items-center border-l-4 border-[#00f2ff] pl-4 text-base">Empieza sola el {enMx(s.abreEn, { weekday: "long", day: "numeric", month: "long" }).replace(",", "")} a las 7 a.m.</p> : <Tecla onClick={() => mandar({ a: "programar", codigo: s.codigo })}>Que empiece el lunes a las 7</Tecla>}<Tecla tono="noche" onClick={() => mandar({ a: "abrir", codigo: s.codigo })}>Empezar ahora</Tecla></> : (s.fase === "espera" || s.fase === "noche") && <Tecla onClick={() => mandar({ a: "abrir", codigo: s.codigo })}>Abrir el {DIAS[s.dia].toLowerCase()}</Tecla>}{s.fase === "abierto" && <Tecla tono={cierra === s.dia ? "papel" : "noche"} onClick={() => { if (trabajan.length + enJunta.length && cierra !== s.dia) setCierra(s.dia); else void mandar({ a: "cerrar", codigo: s.codigo }); }}>{cierra === s.dia ? "Sí, cerrar el día" : `Cerrar el ${DIAS[s.dia - 1].toLowerCase()}`}</Tecla>}
          {s.dia > 0 && <a href={`/api/academia/semana/datos?codigo=${s.codigo}`} download className="inline-flex min-h-11 items-center px-3 text-sm text-[#00f2ff] underline">Bajar los datos en Excel</a>}
          {borrar ? <Tecla tono="papel" onClick={() => mandar({ a: "borrar", codigo: s.codigo })}>Sí, borrar todo</Tecla> : <button type="button" onClick={() => setBorrar(true)} className="min-h-11 px-3 text-sm text-zinc-400 underline">Borrar</button>}</div></div>
    </div></li>;
}

export default function Guia() {
  const [semanas, setSemanas] = useState<Fila[] | null>(null), [error, setError] = useState("");
  const pedir = useCallback(async (b?: Record<string, unknown>) => {
    try {
      const r = await fetch("/api/academia/semana", b ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) } : { cache: "no-store" }), j = await r.json() as { semanas?: Fila[]; error?: string };
      if (j.semanas) setSemanas(j.semanas);
      setError(j.error ?? ""); return !j.error;
    } catch { setError("Sin conexión. Intenta otra vez."); return false; }
  }, []);
  useEffect(() => { const t0 = setTimeout(() => void pedir(), 0), t = setInterval(() => { if (document.visibilityState === "visible") void pedir(); }, 8_000); return () => { clearTimeout(t0); clearInterval(t); }; }, [pedir]);
  return <main className="mx-auto min-h-dvh w-full max-w-5xl px-5 py-10 text-[#f6f3ec]"><Link href="/academia" className="inline-flex min-h-11 items-center text-sm text-zinc-400">← Academia</Link>
    <Rotulo className="mt-4">Quien guía</Rotulo><h1 className={`${display} mt-1 text-4xl font-bold sm:text-5xl`}>La semana</h1><p className="mt-3 max-w-2xl text-lg leading-relaxed text-zinc-300">Cada quien escanea el código, escribe su apodo y toma un puesto. Todos los días se tienen que juntar quince minutos para firmar. Aquí no ves sus secretos, para que no se te escapen.</p>
    {error && <p role="alert" className="mt-5 rounded-xl border-2 border-[#c4a882] p-4">{error}</p>}
    {semanas === null ? <p className="mt-10 text-zinc-500"><span className="mi-anillo" /></p> : <ul className="mt-8 grid gap-6">{semanas.map((s) => <Partida key={s.codigo} s={s} mandar={pedir} />)}</ul>}
    {semanas && <Nueva mandar={pedir} />}</main>;
}
