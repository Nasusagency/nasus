"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { COLORES, pesos } from "@/lib/academia/puestos";
import { nombreDia } from "@/lib/academia/dias";
import { fecha, franja, hora } from "@/lib/academia/horario";
import { leerNegocio, nombreDe } from "@/lib/academia/negocio";
import { ACADEMY, comoSeLlama, horarioDe } from "@/lib/academia/niveles";
import type { VistaGuia } from "@/lib/academia/semana";
import Icono from "../_ui/Icono";
import Lugar from "../_ui/Lugar";
import { Escudo, Rotulo, Tecla, campo, display, tarjeta } from "../_ui/Piezas";
import { ArmaDistribuidora, EMPIEZA_CON_D, type BorradorD } from "./Distribuidora";
import { ArmaEmpresa, EMPIEZA_CON, type Borrador } from "./Empresa";
import PonHorario from "./Horario";

type Fila = VistaGuia & { codigo: string; /** Quién prendió los avisos en su celular. */ avisos: string[] };
type Mandar = (b: Record<string, unknown>) => Promise<boolean>;
const FASE = { espera: "Esperando al equipo", abierto: "Día abierto", noche: "Cerrado por hoy", final: "Terminada" };
const lista = (x: string[]) => new Intl.ListFormat("es-MX").format(x), DE_FABRICA = horarioDe(2);
/** Solo aquí: en el juego no aparece que alguien se enteró. */
const ALERTA = { tono: "Escribió algo fuera de tono. No salió: el juego le pidió escribirlo de otra forma.", cuidado: "Escribió algo de su vida que conviene platicar hoy, en persona y con calma. Empieza por preguntarle cómo está, no por el juego. Para orientarte, Línea de la Vida: 800 911 2000. Si hay peligro, 911." };

const TIPOS = [
  ["distribuidora", "Una distribuidora", "Tres semanas · 15 sesiones", "Como las que hay a tres calles: bodega, camiones y clientes que esperan. Hay que ponerla en orden."],
  ["empresa", "La que se les ocurra", "Tres semanas · 15 sesiones", "Tú escoges qué fabrica y en dónde, aunque sea en la Luna. La historia se arma sola."],
  ["club", "El club", "Una semana · 5 sesiones", "Un equipo de futbol en último lugar y un partido el viernes."],
] as const;
function Nueva({ mandar, ahora }: { mandar: Mandar; ahora: number }) {
  const [tipo, setTipo] = useState<(typeof TIPOS)[number][0]>("distribuidora"), [nombre, setNombre] = useState(""), [color, setColor] = useState<string>(COLORES[0]), [b, setB] = useState<Borrador>(EMPIEZA_CON), [d, setD] = useState<BorradorD>(EMPIEZA_CON_D), manda = tipo === "club" ? null : tipo === "empresa" ? b : d, negocio = manda && leerNegocio(manda);
  return <section className={`${tarjeta} mt-8 grid gap-6 p-5 sm:p-7`}>
    <div><Rotulo>{comoSeLlama(2)}</Rotulo><h2 className={`${display} mt-1 text-2xl font-bold`}>Nueva partida</h2></div>
    <div role="radiogroup" aria-label="Qué van a dirigir" className="grid gap-3 sm:grid-cols-3">{TIPOS.map(([k, t, dura, dice]) => <button key={k} type="button" role="radio" aria-checked={tipo === k} onClick={() => setTipo(k)} className={`mi-press rounded-xl border-2 p-4 text-left ${tipo === k ? "border-[#00f2ff] bg-[#00f2ff]/10" : "border-white/12"}`}><span className={`${display} block text-xl font-bold`}>{t}</span><span className="block text-sm text-[#c4a882]">{dura}</span><span className="mt-1 block text-sm leading-relaxed text-zinc-300">{dice}</span></button>)}</div>
    {tipo === "empresa" && <ArmaEmpresa b={b} pon={setB} color={color} nombre={nombre} />}{tipo === "distribuidora" && <ArmaDistribuidora b={d} pon={setD} color={color} nombre={nombre} />}
    <div className="flex flex-wrap items-end gap-4"><label className="min-w-60 flex-1 text-sm text-zinc-400">{tipo === "club" ? "Nombre del club" : "Nombre de la empresa (si lo dejas vacío, este)"}<input value={nombre} maxLength={24} onChange={(x) => setNombre(x.target.value)} placeholder={tipo === "club" ? "Barrio Norte FC" : negocio ? nombreDe(negocio) : ""} className={`${campo} mt-1`} /></label>
      <div role="radiogroup" aria-label="Color" className="flex gap-2">{COLORES.map((c, i) => <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={`Color ${i + 1}`} onClick={() => setColor(c)} className={`h-12 w-10 rounded-lg border-4 ${c === color ? "border-[#f6f3ec]" : "border-transparent"}`} style={{ background: c }} />)}</div></div>
    <PonHorario de={DE_FABRICA} ritmo="real" ahora={ahora} faltan={tipo === "club" ? 5 : 15} plan={null} primera boton="Crear" mandar={async (x) => { const si = await mandar({ a: "crear", nombre, color, ...(manda ? { empresa: manda } : {}), ...x }); if (si) setNombre(""); return si; }} /></section>;
}

function Partida({ s, mandar, ahora }: { s: Fila; mandar: Mandar; ahora: number }) {
  const [qr, setQr] = useState(""), [copiado, setCopiado] = useState(false), [borrar, setBorrar] = useState(false), [cierra, setCierra] = useState(0), [libera, setLibera] = useState<string | null>(null), [mueve, setMueve] = useState(false);
  const liga = typeof location === "undefined" ? "" : `${location.origin}/academia/semana/${s.codigo}`, cupo = s.puestos.some((p) => !p.dentro) && s.fase !== "final";
  useEffect(() => { let vivo = true; void QRCode.toDataURL(liga, { margin: 1, width: 480 }).then((x) => { if (vivo) setQr(x); }).catch(() => {}); return () => { vivo = false; }; }, [liga]);
  // Cerrar el día no tiene regreso: si alguien sigue trabajando, se pregunta con nombres.
  const trabajan = s.puestos.filter((p) => p.dentro && !p.listo).map((p) => p.apodo), sinFinanzas = !s.puestos.find((p) => p.puesto === "finanzas")?.dentro, faltan = lista(trabajan as string[]), enJunta = s.acuerdos.filter((a) => a.sala?.inicio && !a.cerrado);
  // A una sesión con horario fijo no llegó nadie: ese día se vuelve a jugar, no se pierde.
  const nadie = s.fase === "abierto" && s.ritmo === "real" && !s.puestos.some((p) => p.lugar), cual = s.pospuesto ? s.dia : s.dia + 1, sigue = cual <= s.dias ? nombreDia(cual).toLowerCase() : "", hoy = s.dia ? nombreDia(s.dia) : "", cerrado = s.fase === "espera" || s.fase === "noche", puedeMover = cerrado || (s.fase === "abierto" && s.dia < s.dias);
  return <li className={`${tarjeta} p-5 sm:p-7`}>
    <div className="flex flex-wrap items-center gap-4">{s.cuadro ? <Lugar c={s.cuadro} color={s.club.color} nombre={s.club.nombre} aficion={s.aficion} animo={s.animo} pedido={s.pedido} fiesta={s.fase === "final"} className="rounded-xl sm:!w-56" /> : <Escudo {...s.club} className="h-14" />}<div className="flex-1"><h2 className={`${display} text-2xl font-bold`}>{s.club.nombre}</h2>{s.que && <p className="text-base text-zinc-300">{s.que}</p>}{s.edicion.suya !== s.edicion.hoy && <p className="text-sm text-[#c4a882]">Empezó con la edición {s.edicion.suya} de la historia y hoy va la {s.edicion.hoy}: no se compara con las nuevas.</p>}<p className="text-sm text-zinc-400">{hoy && `${hoy} · `}{FASE[s.fase]}{s.cierraEn ? ` · cierra a las ${hora(s.cierraEn)}` : ""}</p></div>
      {s.dia > 0 && <p className="text-right text-sm text-zinc-400"><span className="font-pixel block text-2xl text-[#f6f3ec]">{pesos(s.caja)}</span>{s.barras.aficion}&nbsp;{s.aficion} · {s.barras.animo}&nbsp;{s.animo} · {s.barras.confianza}&nbsp;{s.confianza}{s.pedido && <span className="block">Pedido: {s.pedido.van.toLocaleString("es-MX")} de {s.pedido.de.toLocaleString("es-MX")}</span>}</p>}</div>
    <div className={`mt-6 grid gap-6 ${cupo ? "lg:grid-cols-[auto_1fr]" : ""}`}>
      {cupo && <div className="text-center">{qr && <img src={qr} alt={`Código para entrar a ${s.club.nombre}`} className="mx-auto h-56 w-56" />}<p className="font-pixel mt-3 text-xl tracking-widest">{s.codigo}</p><button type="button" onClick={() => { void navigator.clipboard?.writeText(liga).then(() => setCopiado(true)).catch(() => {}); }} className="min-h-11 text-sm text-[#00f2ff]">{copiado ? "Enlace copiado" : "Copiar enlace"}</button></div>}
      <div><ul className="grid gap-2">{s.puestos.map((p) => <li key={p.puesto} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-white/10 pb-2"><span className="flex items-center gap-2"><b>{p.apodo ?? "—"}</b> <span className="text-sm text-zinc-400">{p.cargo}</span>{p.dentro && s.avisos.includes(p.puesto) && <span title="Recibe avisos en su celular"><Icono de="campana" className="h-4 w-4 text-[#00f2ff]" /><span className="sr-only">Recibe avisos en su celular</span></span>}</span><span className="flex items-center gap-3 text-sm text-zinc-400">{!p.apodo ? "Libre" : !p.dentro ? (p.otra ? "Falta que entre otra persona" : "Falta que entre de nuevo") : s.fase === "abierto" ? [p.lugar === "casa" ? "En casa" : p.lugar === "oficina" ? "En la oficina" : "No ha llegado", p.lugar && (p.listo ? "terminó" : p.tarea ? "tarea hecha" : "trabajando")].filter(Boolean).join(" · ") : "Dentro"}
        {p.apodo && s.dia > 0 && <Link href={`/academia/resultado/${s.codigo}/${p.puesto}`} className="inline-flex min-h-9 items-center text-[#00f2ff] underline">Cómo {s.fase === "final" ? "le fue" : "va"}</Link>}
        {p.dentro && s.fase !== "final" && <button type="button" aria-expanded={libera === p.puesto} onClick={() => setLibera(libera === p.puesto ? null : p.puesto)} className="min-h-9 underline">Cambiar</button>}</span>
        {libera === p.puesto && p.dentro && <span className="mi-entra flex w-full flex-wrap items-center gap-x-5 gap-y-1 rounded-lg bg-white/[0.05] px-3 py-1.5 text-sm"><span className="text-zinc-400">¿Quién va a entrar?</span>{([[false, `${p.apodo}, desde otro celular`], [true, "Otra persona"]] as const).map(([otra, t]) => <button key={t} type="button" onClick={() => { setLibera(null); void mandar({ a: "liberar", codigo: s.codigo, puesto: p.puesto, otra }); }} className="min-h-11 text-[#00f2ff] underline">{t}</button>)}<span className="w-full pb-1 text-zinc-400">Si es otra persona, sigue con el trabajo, pero lo que se midió hasta hoy no cuenta en su resultado.</span></span>}</li>)}</ul>
        {s.fase === "abierto" && s.acuerdos.map((a) => <p key={a.asunto} className="mt-3 text-sm"><b>{a.asunto}:</b> <span className="text-zinc-400">{a.cerrado ? "cerrado" : a.sala ? `${lista(a.sala.gente)} ${a.sala.gente.length > 1 ? "están" : "está"} ${a.sala.inicio ? `en junta desde las ${hora(a.sala.inicio)}` : "en la sala, esperando"}` : a.llevan.length > 1 ? `se tienen que juntar ${lista(a.llevan)}` : `${lista(a.llevan)} se tiene que juntar con alguien más`}</span></p>)}
        {s.alertas.length > 0 && <details className="mt-5 rounded-xl border border-[#c4a882]/50 p-3 text-sm"><summary className="min-h-9 cursor-pointer py-1.5 text-[#c4a882]">{s.alertas.length === 1 ? "Un aviso para ti" : `${s.alertas.length} avisos para ti`}</summary><ul className="mt-2 grid gap-3 leading-relaxed">{[...s.alertas].reverse().map((x) => <li key={`${x.hora}-${x.clase}`}><b>{x.nombre}</b> <span className="text-zinc-400">{nombreDia(x.dia)}, {hora(x.hora)}</span><span className="block">{ALERTA[x.clase]}</span></li>)}</ul></details>}
        {s.fase === "espera" && <p className="mt-4 text-sm leading-relaxed text-zinc-400">Se juega desde tres personas; los puestos libres los cubre el becario. {sinFinanzas ? <b className="text-[#c4a882]">Que Finanzas no se quede libre: sin ese puesto nadie autoriza gastos.</b> : "Si son más de cinco, compartan puesto."}</p>}
        {cerrado && s.ritmo === "real" && <div className={`mt-5 border-l-4 pl-4 ${s.abreEn ? "border-[#00f2ff]" : "border-[#c4a882]"}`}>{s.abreEn ? <><p className="text-sm text-zinc-400">{s.pospuesto ? `No llegó nadie. El ${sigue} se juega otra vez el` : s.fase === "espera" ? "Empieza sola el" : `El ${sigue} se juega el`}</p><p className={`${display} text-xl font-bold`}>{fecha(s.abreEn)}, {franja(s.abreEn, s.horario.dura)}</p></> : <p className="text-base">{s.pospuesto ? "Dos veces seguidas no llegó nadie, así que se detuvo." : "Dio la hora y todavía no entraba nadie."} Escoge otra fecha.</p>}</div>}
        {cierra === s.dia && nadie && <p role="alert" className="mt-4 text-sm text-[#c4a882]">Hoy no ha llegado nadie. Si cierras, el {hoy.toLowerCase()} se juega otra vez en la siguiente sesión.</p>}
        {cierra === s.dia && s.fase === "abierto" && !nadie && trabajan.length + enJunta.length > 0 && <p role="alert" className="mt-4 text-sm text-[#c4a882]">{enJunta.length > 0 && "Hay gente en junta: si cierras, no van a poder firmar. "}{trabajan.length > 0 && `${trabajan.length === 1 ? `Falta que termine ${faltan}` : `Faltan por terminar ${faltan}`}. Si cierras, su día se queda como va.`}</p>}
        <div className="mt-6 flex flex-wrap gap-4">{cerrado && <Tecla tono={s.ritmo === "real" ? "noche" : ""} onClick={() => mandar({ a: "abrir", codigo: s.codigo })}>{s.fase === "espera" && s.ritmo === "real" ? "Empezar ahora" : s.ritmo === "real" ? `Abrir el ${sigue} ahora` : `Abrir el ${sigue}`}</Tecla>}{s.cierraEn && <Tecla tono="noche" onClick={() => mandar({ a: "mas", codigo: s.codigo })}>15 minutos más</Tecla>}{s.fase === "abierto" && <Tecla tono={cierra === s.dia ? "papel" : "noche"} onClick={() => { if (trabajan.length + enJunta.length && cierra !== s.dia) setCierra(s.dia); else void mandar({ a: "cerrar", codigo: s.codigo }); }}>{cierra === s.dia ? "Sí, cerrar el día" : `Cerrar el ${hoy.toLowerCase()}`}</Tecla>}</div>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1">{puedeMover && <button type="button" aria-expanded={mueve} onClick={() => setMueve(!mueve)} className="min-h-11 text-sm text-[#00f2ff] underline">Cambiar horario</button>}
          {s.dia > 0 && <a href={`/api/academia/semana/datos?codigo=${s.codigo}`} download className="inline-flex min-h-11 items-center text-sm text-[#00f2ff] underline">Bajar los datos en Excel</a>}
          {borrar ? <Tecla tono="papel" onClick={() => mandar({ a: "borrar", codigo: s.codigo })}>Sí, borrar todo</Tecla> : <button type="button" onClick={() => setBorrar(true)} className="min-h-11 text-sm text-zinc-400 underline">Borrar</button>}</div>
        {mueve && puedeMover && <div className="mi-entra mt-5 rounded-xl border border-white/15 p-4 sm:p-5">{s.fase === "abierto" && <p className="mb-4 text-sm leading-relaxed text-zinc-400">Cuenta desde la siguiente sesión. Hoy termina a la hora que ya tenía.</p>}
          <PonHorario key={`${s.dia}${s.fase}`} de={s.horario} ritmo={s.ritmo} ahora={ahora} faltan={s.dias - s.dia + (s.pospuesto ? 1 : 0)} plan={s.sigue ?? s.abreEn} primera={s.fase === "espera"} hoy={s.fase === "abierto"} boton="Guardar horario" mandar={async (x) => { const si = await mandar({ a: "horario", codigo: s.codigo, ...x }); if (si) setMueve(false); return si; }} /></div>}</div>
    </div></li>;
}

export default function Guia() {
  const [semanas, setSemanas] = useState<Fila[] | null>(null), [error, setError] = useState(""), [ahora, setAhora] = useState(0);
  const pedir = useCallback(async (b?: Record<string, unknown>) => {
    try {
      const r = await fetch("/api/academia/semana", b ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) } : { cache: "no-store" }), j = await r.json() as { semanas?: Fila[]; error?: string };
      if (j.semanas) { setSemanas(j.semanas); setAhora(Date.now()); }
      setError(j.error ?? ""); return !j.error;
    } catch { setError("Sin conexión. Intenta otra vez."); return false; }
  }, []);
  useEffect(() => { const t0 = setTimeout(() => void pedir(), 0), t = setInterval(() => { if (document.visibilityState === "visible") void pedir(); }, 8_000); return () => { clearTimeout(t0); clearInterval(t); }; }, [pedir]);
  return <main className="mx-auto min-h-dvh w-full max-w-5xl px-5 py-10 text-[#f6f3ec]"><Link href="/academia" className="inline-flex min-h-11 items-center text-sm text-zinc-400">← {ACADEMY}</Link>
    <Rotulo className="mt-4">Quien guía</Rotulo><h1 className={`${display} mt-1 text-4xl font-bold sm:text-5xl`}>Partidas</h1><p className="mt-3 max-w-2xl text-lg leading-relaxed text-zinc-300">Cada quien escanea el código, escribe su apodo y toma un puesto. Todos los días se tienen que juntar quince minutos para firmar. Aquí no ves sus secretos, para que no se te escapen.</p>
    {error && <p role="alert" className="mt-5 rounded-xl border-2 border-[#c4a882] p-4">{error}</p>}
    {semanas === null ? <p className="mt-10 text-zinc-500"><span className="mi-anillo" /></p> : <ul className="mt-8 grid gap-6">{semanas.map((s) => <Partida key={s.codigo} s={s} mandar={pedir} ahora={ahora} />)}</ul>}
    {semanas && <Nueva mandar={pedir} ahora={ahora} />}</main>;
}
