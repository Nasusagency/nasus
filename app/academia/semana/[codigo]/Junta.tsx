"use client";

import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { alCalendario } from "@/lib/academia/calendario";
import type { VistaJunta } from "@/lib/academia/junta";
import type { RespuestaJunta } from "@/lib/academia/junta-store";
import type { Accion, Vista } from "@/lib/academia/semana";
import type { Puesto } from "@/lib/academia/futbol";
import { PORQUES, porquesDe, type Porque } from "@/lib/academia/porque";
import Cara from "../../_ui/Cara";
import { Rotulo, Tecla, Toques, campo, display, tarjeta } from "../../_ui/Piezas";
import { Caritas, Destape, Esperan, Ronda, lista, nombreDe, opcion, reloj, useVan, type Manda } from "./Juegos";
import { EnJunta, Franja, Video, cuadros, useDespierta, type Tel } from "./Llamada";
import Icono from "../../_ui/Icono";

const enMx = (t: number) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit" }).format(t);
const LETRAS = ["A", "B", "C"];

// ── La conexión con la sala ─────────────────────────────────────────────────
/** La junta en la que está esta persona. Pregunta seguido mientras la pantalla está a la vista: si se va, el servidor lo nota y el reloj se detiene. */
export function useJunta(codigo: string, alSalir: (error: string) => void) {
  const url = `/api/academia/semana/${codigo}/junta`;
  const [x, setX] = useState<{ j: VistaJunta; llego: number } | null>(null), [mini, setMini] = useState(false), [error, setError] = useState(""), [corte, setCorte] = useState(false), [ocupado, setOcupado] = useState(false);
  const turno = useRef(0), enviando = useRef(0), cola = useRef<Promise<unknown>>(Promise.resolve()), dentro = useRef(false), sale = useRef(alSalir);
  useEffect(() => { sale.current = alSalir; });
  /** Devuelve el error, si hubo. Lo que contesta una acción manda; una consulta que salió antes que ella ya no cuenta. */
  const pedir = useCallback(async (id: string, b?: Record<string, unknown>): Promise<string> => {
    const n = b ? ++turno.current : turno.current;
    try {
      const r = b ? await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...b, id }), signal: AbortSignal.timeout(20_000) }) : await fetch(`${url}?id=${encodeURIComponent(id)}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
      const t = await r.json() as RespuestaJunta | { dentro?: undefined; error: string };
      setCorte(false); if (n !== turno.current) return "";
      if (t.dentro) { dentro.current = true; setX({ j: t.junta, llego: Date.now() }); }
      else if (dentro.current && (t.dentro === false || r.status === 401 || r.status === 404)) { dentro.current = false; setX(null); sale.current(t.error ?? ""); return ""; }
      return t.error ?? "";
    } catch { setCorte(true); return b ? "Sin conexión. Intenta otra vez." : ""; }
  }, [url]);
  const enviar = useCallback(async (id: string, b: Record<string, unknown>): Promise<string> => {
    enviando.current++; setOcupado(true);
    const p = cola.current.then(() => pedir(id, b)); cola.current = p; const e = await p;
    if (!--enviando.current) setOcupado(false);
    return e;
  }, [pedir]);
  const id = x?.j.id ?? null, etapa = x?.j.etapa, anotada = etapa === "fin" && x?.j.fin?.estado !== "falta";
  useEffect(() => {
    if (!id || anotada) return;
    let va = false;
    const mira = async () => { if (va || enviando.current || document.visibilityState !== "visible") return; va = true; await pedir(id); va = false; };
    const t = setInterval(mira, mini ? 3_000 : etapa === "juego" ? 1_500 : 2_000); document.addEventListener("visibilitychange", mira);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", mira); };
  }, [id, etapa, anotada, mini, pedir]);
  useDespierta(!!id);
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(""), 5_000); return () => clearTimeout(t); }, [error]);
  const entrar = useCallback(async (cual: string, clave: string) => { setMini(false); return enviar(cual, { a: "entrar", clave }); }, [enviar]);
  const abrir = useCallback(async (cual: string) => { setMini(false); return enviar(cual, { a: "abrir" }); }, [enviar]);
  const volver = useCallback(async (cual: string) => { setMini(false); return pedir(cual); }, [pedir]);
  const manda: Manda = (b) => { if (x) void enviar(x.j.id, { ...b, s: x.j.sello }).then(setError); };
  return { x, mini, setMini, error, corte, ocupado, entrar, abrir, volver, manda, cerrar: () => { dentro.current = false; setX(null); sale.current(""); } };
}
export type Sala = ReturnType<typeof useJunta>;

// ── Invitación: en «Hoy» y en «Acuerdos» ────────────────────────────────────
export function Invitacion({ a, v, sala, clave0 = "", hacer }: { a: Vista["acuerdos"][number]; v: Vista; sala: Sala; clave0?: string; hacer: (x: Accion) => Promise<boolean> }) {
  const [clave, setClave] = useState(""), [no, setNo] = useState(""), [horas, setHoras] = useState<number[] | null>(null), c = clave || clave0, s = a.sala;
  const va = async (que: Promise<string>) => setNo(await que);
  const quedar = () => { const q = v.citas.cada * 60_000, de = Math.ceil((Date.now() + 60_000) / q) * q; setHoras(Array.from({ length: 64 }, (_, i) => de + i * q).filter((h) => v.cierraEn && h < v.cierraEn)); };
  const caja = `mi-entra rounded-2xl border-2 p-4 sm:p-5 ${s && !s.empezo ? "border-[var(--club)] bg-[var(--club)]/10" : "border-white/15 bg-[#0b0b12]"}`;
  // La sala manda: la semana se entera unos segundos después. En computadora la junta ya está a un lado.
  const aUnLado = !!sala.x && sala.mini;
  if (sala.x?.j.id === a.id || s?.dentro) return <div className={caja}><p className="text-lg font-bold">Estás en esta junta</p>{aUnLado && <p className="mt-1 hidden text-base text-zinc-400 lg:block">La tienes a un lado. Puedes seguir trabajando mientras hablan.</p>}<Tecla className={`mt-3 w-full ${aUnLado ? "lg:hidden" : ""}`} onClick={() => va(sala.volver(a.id))}>Volver a la sala</Tecla></div>;
  if (s?.empezo) return <div className={caja}><p className="text-lg font-bold">{lista(s.gente)} ya {s.gente.length > 1 ? "están" : "está"} en junta</p><p className="mt-1 text-base text-zinc-400">Empezaron sin ti. Pregúntales en qué quedaron.</p></div>;
  return <div className={caja}>
    {s ? <>
      <p className={`${display} text-xl font-bold leading-tight`}>{lista(s.gente)} {a.mio ? (s.gente.length > 1 ? "te esperan" : "te espera") : s.gente.length > 1 ? "están" : "está"} en la sala</p>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void va(sala.entrar(a.id, c)); }}>
        <input value={c} onChange={(e) => { setClave(e.target.value.replace(/\D/g, "").slice(0, 4)); setNo(""); }} inputMode="numeric" autoComplete="off" placeholder="0000" aria-label="Los cuatro números de la sala" className={`${campo} max-w-32 text-center font-pixel text-xl tracking-widest`} />
        <Tecla type="submit" disabled={c.length !== 4 || sala.ocupado} className="flex-1">Entrar</Tecla></form>
      <p className="mt-3 text-sm text-zinc-400">Los números salen en su pantalla. Ve con quien está ahí y pídeselos.</p>
    </> : <>
      <p className="text-base leading-relaxed text-zinc-200">{a.mio ? (v.yo.lugar === "casa" ? "Esto se firma en junta: llámense y abre la sala." : "Esto se firma en junta: siéntense juntos y abre la sala.") : "No llevas firma aquí, pero puedes entrar a opinar o ayudar a que se junten."}</p>
      <Tecla className="mt-4 w-full" disabled={sala.ocupado} onClick={() => va(sala.abrir(a.id))}>Abrir la sala</Tecla>
      {v.cierraEn && (a.cita ? <div className="mt-4 border-t border-white/10 pt-4"><p className="text-base font-bold">{a.cita.de === v.yo.apodo ? "Quedaste" : `${a.cita.de} quiere verse`} a las {enMx(a.cita.hora)}</p><p className="mt-1 text-sm text-zinc-400">{a.cita.van.length > 1 ? `Van ${lista(a.cita.van)}.` : "Nadie más ha contestado."}{a.cita.no.length ? ` No ${a.cita.no.length > 1 ? "pueden" : "puede"} ${lista(a.cita.no)}.` : ""}</p>
        <div className="mt-3 grid grid-cols-2 gap-3">{([[true, "Ahí llego"], [false, "No puedo"]] as const).map(([k, t]) => <button key={t} type="button" aria-pressed={a.cita!.mia === k} onClick={() => hacer({ a: "cita", id: a.id, va: k })} className={`${opcion} !p-3 text-center !text-base ${a.cita!.mia === k ? "!border-[var(--club)] !bg-white/[0.08]" : ""}`}>{t}</button>)}</div>
        {a.cita.mia && v.citas.apunta && <button type="button" onClick={() => alCalendario("junta", { id: `${location.pathname.split("/").at(-1)}-${a.id}`, titulo: `Junta: ${a.asunto}`, donde: v.club.nombre, cuerpo: "Quince minutos juntos y se firma. Entra aquí:", horas: [a.cita!.hora], dura: 30, antes: 10 })} className="mt-2 min-h-11 w-full text-base text-zinc-300 underline">Agregar a mi calendario</button>}</div>
        : horas ? horas.length ? <label className="mt-4 block border-t border-white/10 pt-4 text-base">¿A qué hora se ven?<select defaultValue="" onChange={(e) => { const h = Number(e.target.value); if (h) void hacer({ a: "citar", id: a.id, hora: h }).then(() => setHoras(null)); }} className={`${campo} mt-2`}><option value="" disabled>Escoge la hora</option>{horas.map((h) => <option key={h} value={h}>{enMx(h)}</option>)}</select></label> : <p className="mt-3 text-sm text-zinc-400">Ya casi cierra el día: júntense ahorita.</p>
        : <button type="button" onClick={quedar} className="mt-3 min-h-11 w-full text-base text-zinc-300 underline">Quedar a una hora</button>)}
    </>}
    {no && <p role="alert" className="mt-3 text-base font-bold text-[#c4a882]">{no}</p>}</div>;
}

// ── La sala ─────────────────────────────────────────────────────────────────
type P = { v: VistaJunta; van: number; color: string; manda: Manda };
const Grande = ({ children }: { children: ReactNode }) => <h2 className={`${display} mt-2 text-balance text-3xl font-bold leading-tight @xl:text-4xl`}>{children}</h2>;
const Marcada = "!border-[var(--club)] !bg-white/[0.08] !opacity-100";

/** Quince cuadros, uno por minuto juntos. Se detiene si falta alguien. */
function Tiempo({ v, van }: Pick<P, "v" | "van">) {
  const t = v.juntos + van, min = t / 60_000, fuera = v.gente.filter((g) => g.falta && g.p !== v.yo).map((g) => g.nombre), resta = v.minimo - t;
  return <div><div role="progressbar" aria-label="Minutos juntos" aria-valuemin={0} aria-valuemax={15} aria-valuenow={Math.min(15, Math.floor(min))} className="flex gap-[3px]">{Array.from({ length: 15 }, (_, i) => <span key={i} className="relative h-2.5 flex-1 overflow-hidden bg-[#22222e]"><span className="absolute inset-y-0 left-0" style={{ width: `${Math.max(0, Math.min(1, min - i)) * 100}%`, background: fuera.length ? "#c4a882" : "var(--club)" }} /></span>)}</div>
    <p className="mt-1.5 flex justify-between gap-3 text-xs text-zinc-400">{fuera.length ? <span role="status" className="font-bold text-[#c4a882]">El reloj se detuvo: {lista(fuera)} no {fuera.length > 1 ? "están" : "está"}</span> : <><span>{reloj(Math.floor(t / 1_000) * 1_000)} juntos</span><span className="shrink-0">{resta > 0 ? `la firma se abre en ${reloj(resta)}` : "la firma está abierta"}</span></>}</p></div>;
}
/** El equipo, como en una videollamada: su cámara si la prendió; si no, su cara de siempre. */
function Gente({ v, color, tel }: Pick<P, "v" | "color"> & { tel: Tel }) {
  const turno = v.juego?.ver?.j === "infiltrado" ? v.juego.ver.turno : v.juego?.ver?.j === "fuerte" ? v.juego.ver.abre : v.juego?.ver?.j === "retrato" ? v.juego.ver.testigo : null, firmo = (p: string) => (v.firma?.firmaron ?? v.fin?.firmaron ?? []).some((q) => q === p);
  const vivo = tel.f.v?.llamada?.junta === v.id ? cuadros(tel) : [], alto = vivo.some((c) => c.video);
  return <ul aria-label="En la junta" className="flex justify-center gap-2 @2xl:gap-3 @4xl:grid @4xl:min-h-0 @4xl:flex-1 @4xl:auto-rows-fr @4xl:grid-cols-2">{v.gente.map((g) => { const c = vivo.find((q) => q.p === g.p);
    return <li key={g.p} className={`relative flex min-w-0 max-w-28 flex-1 flex-col items-center overflow-hidden rounded-xl border-2 bg-[#14141f] transition-colors @2xl:h-44 @2xl:max-w-64 @2xl:justify-center @4xl:h-auto @4xl:max-w-none ${alto ? "h-24 max-w-40 justify-center" : "pt-2 @2xl:pt-0"} ${v.gente.length % 2 ? "@4xl:first:col-span-2" : ""} ${v.gente.length === 2 ? "@4xl:col-span-2" : ""} ${c?.habla ? "border-[#00f2ff]" : turno === g.p && v.juego?.gano === null ? "border-[var(--club)]" : g.listo || firmo(g.p) ? "border-[#00f2ff]/60" : "border-transparent"} ${g.falta ? "opacity-40 grayscale" : ""}`}>
    {c?.video ? <Video de={c.video} espejo={c.espejo} className="absolute inset-0 h-full w-full" /> : <Cara jugador={g.nombre} color={color} className="h-11 w-11 !bg-transparent @2xl:h-28 @2xl:w-28 @4xl:h-[min(9rem,60%)] @4xl:w-auto" />}
    <p className={`flex w-full items-center justify-center gap-1 px-1 py-1 text-center text-xs @2xl:absolute @2xl:bottom-2 @2xl:left-2 @2xl:w-auto @2xl:max-w-[calc(100%-1rem)] @2xl:rounded @2xl:bg-[#050508]/80 @2xl:px-2 @2xl:text-sm ${c?.video ? "absolute bottom-0 left-0 bg-[#050508]/75" : ""}`}><span className="truncate">{g.p === v.yo ? "Tú" : g.nombre}</span>{g.lejos && <span className="hidden shrink-0 text-zinc-400 @2xl:inline"> · desde casa</span>}{c && !c.mic && <Icono de="mic" no className="h-3.5 w-3.5" />}</p>
    {(g.falta || g.listo || firmo(g.p)) && <span className={`absolute right-1 top-1 px-1 font-pixel text-[10px] leading-4 text-[#050508] @2xl:text-xs ${g.falta ? "bg-[#c4a882]" : "bg-[#00f2ff]"}`}>{g.falta ? "FUERA" : firmo(g.p) ? "FIRMÓ" : "LISTO"}</span>}</li>; })}</ul>;
}
/** «Listo» de cada quien. Donde hay que platicar, primero corre un rato. */
function Listo({ v, van, manda, texto }: P & { texto: string }) {
  if (v.seguir === null) return null;
  const falta = Math.max(0, v.seguir - van), no = v.gente.filter((g) => !g.listo && g.p !== v.yo).map((g) => g.nombre);
  return <Tecla className="w-full" disabled={v.listo || falta > 0} onClick={() => manda({ a: "listo" })}>{v.listo ? (no.length ? `Falta ${lista(no)}` : "Va…") : falta > 0 ? `Platíquenlo · ${reloj(falta)}` : texto}</Tecla>;
}

function Vestibulo({ v, codigo, manda, tel, equipo }: P & { codigo: string; tel: Tel; equipo: Puesto[] }) {
  const [qr, setQr] = useState(""), s = v.sala!;
  useEffect(() => { let vivo = true; void QRCode.toDataURL(`${location.origin}/academia/semana/${codigo}#j=${v.id}.${s.clave}`, { margin: 1, width: 420 }).then((x) => { if (vivo) setQr(x); }).catch(() => {}); return () => { vivo = false; }; }, [codigo, v.id, s.clave]);
  const faltan = equipo.filter((p) => !v.gente.some((g) => g.p === p) && !tel.f.v?.llamada?.gente.some((g) => g.p === p) && !tel.f.v?.llamada?.timbra.some((g) => g.p === p));
  return <div className="text-center"><Rotulo>Sala de juntas</Rotulo><h2 className={`${display} mt-1 text-balance text-2xl font-bold leading-tight @xl:text-4xl`}>{v.asunto}</h2>
    <p className="mt-4 text-base text-zinc-300">Dile estos números a quien falta</p>
    <p className="font-pixel mt-2 text-6xl tracking-[0.2em] text-[var(--club)] @xl:text-7xl">{s.clave}</p>
    <p role="status" className="mt-4 text-lg font-bold">{s.falta || "Ya están todos."}</p>{s.falta && s.esperan && <p className="mt-1 text-sm text-zinc-400">{s.esperan}</p>}
    {qr && <img src={qr} alt="Código para entrar a la sala" className="mx-auto mt-4 h-40 w-40" />}
    {faltan.length > 0 && <div className="mt-6"><p className="text-base text-zinc-300">¿No está contigo? Márcale y díctale los números.</p><div className="mt-3 flex flex-wrap justify-center gap-2">{faltan.map((p) => <button key={p} type="button" disabled={tel.f.ocupado} onClick={() => void tel.t.marcar([p], true)} className="mi-press flex min-h-12 items-center gap-2 rounded-xl border-2 border-white/15 bg-[#12121b] pr-3 text-base font-bold"><Cara jugador={tel.nombre(p)} color={tel.color} className="h-12 w-12" />{tel.nombre(p)}<Icono de="telefono" className="h-5 w-5 text-[#00f2ff]" /></button>)}</div></div>}
    <button type="button" onClick={() => manda({ a: "salir" })} className="mt-6 min-h-11 px-4 text-base text-zinc-400 underline">Salir de la sala</button></div>;
}
function Hielo({ v, color, manda }: P) {
  const h = v.hielo!, votos = (p: string) => Object.entries(h.senala ?? {}).filter(([, q]) => q === p).map(([k]) => (k === v.yo ? "tú" : nombreDe(v, k as VistaJunta["yo"])));
  return <><Rotulo>Para calentar · {h.n} de {h.de}</Rotulo><Grande>{h.pregunta}</Grande><p className="mt-2 text-base text-zinc-400">{h.senala ? "¿Están de acuerdo?" : "Escoge sin decirlo. Se ve cuando todos hayan escogido."}</p>
    <div className="mt-5"><Caritas v={v} color={color} elegido={h.senala ? "" : h.mio} elegir={(p) => manda({ a: "senala", a_quien: p })} pie={h.senala ? (p) => <span className="text-sm font-normal text-zinc-400"><b className="font-pixel block text-xl text-[var(--club)]">{votos(p).length}</b>{lista(votos(p))}</span> : undefined} /></div>
    {!h.senala && <Esperan v={v} van={h.van} />}</>;
}
function Juego({ v, van, color, manda }: P) {
  const j = v.juego!;
  if (!j.n) return <><Rotulo>El juego de hoy</Rotulo><Grande>{j.nombre}</Grande><ol className="mt-6 grid gap-4">{j.regla.map((r, i) => <li key={r} className="flex gap-4 text-lg leading-snug"><span className="font-pixel text-2xl leading-none text-[var(--club)]">{i + 1}</span>{r}</li>)}</ol></>;
  if (j.destape) return <><Rotulo>{j.nombre}</Rotulo><Grande>Se destapa la caja</Grande><Destape v={v} d={j.destape} /></>;
  return <><p className="flex items-baseline justify-between gap-3"><Rotulo>{j.nombre}</Rotulo><span className="shrink-0 text-sm text-zinc-400">Ronda {j.n}{j.rondas > 0 && ` · ${j.ganadas} ${j.ganadas === 1 ? "ganada" : "ganadas"}`}</span></p><Ronda v={v} van={van} color={color} manda={manda} /></>;
}
/** Qué puso cada quien sobre la mesa. */
function Mesa({ v, color, manda }: Pick<P, "v" | "color" | "manda">) {
  const c = v.cartas!, mia = c.mia;
  if (!c.mesa) return null;
  return <div className="mt-6"><ul className="grid gap-3">{c.mesa.map((m) => <li key={m.p} className={`${tarjeta} flex gap-3 p-4`}><Cara jugador={nombreDe(v, m.p)} color={color} /><div className="min-w-0"><p className="text-sm text-zinc-400">{m.p === v.yo ? "Tú" : nombreDe(v, m.p)}</p><p className={`mt-0.5 text-base leading-relaxed ${m.texto ? "font-bold" : "text-[#c4a882]"}`}>{m.texto ?? (m.que === "parte" ? "Sabe algo y contó solo una parte." : "Sabe algo y no lo quiso contar.")}</p></div></li>)}</ul>
    {mia?.puse && mia.puse !== "todo" && <button type="button" onClick={() => manda({ a: "contar" })} className={`${opcion} mt-3 !border-[#c4a882]/60`}>Mejor sí lo cuento todo<span className="mt-1 block text-sm font-normal text-zinc-400">Van a leer: «{mia.dicho}»</span></button>}</div>;
}
function Cartas(p: P) {
  const { v, manda } = p, c = v.cartas!, m = c.mia;
  return <><Rotulo>Las cartas sobre la mesa</Rotulo><Grande>{v.asunto}</Grande><p className="mt-3 text-base leading-relaxed text-zinc-300">{v.cuerpo}</p>
    {!c.mesa && (m ? <><div className="mt-5 rounded-xl border-l-4 border-[var(--club)] bg-white/[0.05] p-4"><p className="text-sm text-zinc-400">Solo tú sabes esto</p><p className="mt-1 text-lg font-bold leading-relaxed">{m.texto}</p></div>
      <p className="mt-5 text-lg font-bold">¿Qué haces con eso?</p><div className="mt-3 grid gap-3">{([["todo", "Contarlo todo", `Van a leer: «${m.dicho}»`], ["parte", "Contar una parte", "Van a saber que hay algo más. Tú decides qué les dices."], ["nada", "Guardármelo", "Van a ver que sabes algo y no lo contaste."]] as const).map(([k, t, d]) => <button key={k} type="button" disabled={!!m.puse} aria-pressed={m.puse === k} onClick={() => manda({ a: "carta", que: k })} className={`${opcion} ${m.puse === k ? Marcada : ""}`}>{t}<span className="mt-1 block text-sm font-normal text-zinc-400">{d}</span></button>)}</div></>
      : <p className="mt-5 text-lg font-bold">A ti no te contaron nada de esto. Prepárate para preguntar.</p>)}
    {!c.mesa ? <p role="status" className="mt-4 min-h-6 text-base text-zinc-400">{(!m || m.puse) && `Falta ${lista(c.de.filter((q) => !c.van.includes(q) && q !== v.yo).map((q) => nombreDe(v, q)))}…`}</p> : <Mesa {...p} />}</>;
}
/** Por qué votó así, para ponerlo junto a su nombre. */
const razon = (x?: { porque?: Porque }) => (x?.porque ? PORQUES[x.porque].corto : "");
function Voto(p: P) {
  const { v, color, manda } = p, x = v.voto!, [porque, setPorque] = useState<Porque | "">(""), [o, setO] = useState<number | null>(null), marcada = x.mio?.o ?? o;
  return <><Rotulo>{x.vuelta > 1 ? `Votación ${x.vuelta}` : "A votar"}</Rotulo><Grande>{x.mostrar ? "Todavía no coinciden" : v.asunto}</Grande>
    <p className="mt-2 text-base leading-relaxed text-zinc-300">{x.mostrar ? "Vean qué pesó más para cada quien y platíquenlo. Luego votan otra vez." : `Se ve hasta que voten todos. ${x.minimo ? `Hacen falta ${x.minimo} de acuerdo${x.forzoso ? `, y ${x.forzoso === v.yo ? "tú tienes" : `${nombreDe(v, x.forzoso)} tiene`} que estar entre quienes firman` : ""}.` : "Tienen que coincidir quienes llevan firma."}`}</p>
    <div className="mt-5 grid gap-3">{v.opciones.map((t, i) => { const de = x.mostrar ? v.gente.filter((g) => x.mostrar![g.p]?.o === i) : []; return <button key={t} type="button" disabled={!!x.mio || !!x.mostrar} aria-pressed={marcada === i} onClick={() => setO(i)} className={`${opcion} ${x.mostrar ? "!opacity-100" : ""} ${marcada === i ? Marcada : ""}`}><span className="flex gap-3"><span className="font-pixel text-xl leading-tight text-[var(--club)]">{LETRAS[i]}</span><span className="min-w-0">{t}</span></span>
      {de.length > 0 && <span className="mt-3 flex flex-wrap gap-2">{de.map((g) => <span key={g.p} className="flex items-center gap-1.5 text-sm font-normal text-zinc-300"><Cara jugador={g.nombre} color={color} className="h-8 w-8" /><span>{g.p === v.yo ? "Tú" : g.nombre}{razon(x.mostrar![g.p]) && <span className="text-[var(--club)]">: {razon(x.mostrar![g.p])}</span>}</span></span>)}</span>}</button>; })}</div>
    {!x.mostrar && !x.mio && <>{o !== null && <Toques className="mi-entra mt-6" pregunta="¿Qué pesó más?" de={porquesDe(x.vuelta).map((k) => [k, PORQUES[k].yo] as const)} elegido={porque} elegir={setPorque} />}<Tecla className="mt-5 w-full" disabled={o === null || !porque} onClick={() => o !== null && porque && manda({ a: "vota", o, porque })}>Este es mi voto</Tecla></>}
    {!x.mostrar && <Esperan v={v} van={x.van} />}
    {v.cartas?.mesa && v.cartas.mesa.length > 0 && <details open={!!x.mostrar} className="mt-6"><summary className="min-h-11 cursor-pointer py-3 text-base text-zinc-400">Lo que ya se dijo</summary><Mesa {...p} /></details>}</>;
}
function Duele({ v, color, manda }: P) {
  const d = v.duele!, r = d.res, porques = v.gente.filter((g) => d.votaron[g.p]?.o === v.opcion && razon(d.votaron[g.p]));
  return <><Rotulo>Quedaron en esto</Rotulo><p className="mt-2 border-l-4 border-[var(--club)] pl-4 text-lg font-bold leading-snug">{v.opciones[v.opcion!]}</p>
    {!r && porques.length > 0 && <p className="mt-2 pl-5 text-sm leading-relaxed text-zinc-400">{porques.map((g) => `${g.p === v.yo ? "Tú" : g.nombre}: ${razon(d.votaron[g.p])}`).join(". ")}.</p>}
    <Grande>{r ? "Le toca pagar a…" : "¿A quién le va a doler más?"}</Grande>
    {!r ? <><div className="mt-5 grid gap-3">{d.quienes.map((q, i) => <button key={q} type="button" disabled={d.mio !== null} aria-pressed={d.mio === i} onClick={() => manda({ a: "duele", q: i })} className={`${opcion} ${d.mio === i ? Marcada : ""}`}>{q}</button>)}</div><Esperan v={v} van={d.van} /></> : <>
      <div className="mi-pop mt-4 rounded-xl border-2 border-[#00f2ff] bg-[#00f2ff]/5 p-4"><p className="text-xl font-bold leading-snug">{lista(r.a.map((i) => d.quienes[i]))}</p><p className="mt-1 text-base leading-relaxed text-zinc-200">{r.porque}</p></div>
      <p className="mt-3 text-sm leading-relaxed text-zinc-400">{d.quienes.map((q, i) => { const de = v.gente.filter((g) => r.elige[g.p] === i), yo = de.length === 1 && de[0].p === v.yo, bien = r.a.includes(i); return de.length ? `${yo ? "Tú" : lista(de.map((g) => (g.p === v.yo ? "tú" : g.nombre)))} ${bien ? `le ${yo ? "atinaste" : de.length > 1 ? "atinaron" : "atinó"}` : `${yo ? "dijiste" : de.length > 1 ? "dijeron" : "dijo"} «${q}»`}.` : ""; }).filter(Boolean).join(" ")}</p>
      <p className={`${display} mt-6 text-2xl font-bold leading-tight`}>¿Quién se lo va a decir?</p>
      {d.cara ? <div className="mi-entra mt-4 flex flex-wrap items-center gap-3">{d.cara.length ? <>{d.cara.map((p) => <Cara key={p} jugador={nombreDe(v, p)} color={color} />)}<p className="text-lg font-bold">{d.cara.length === 1 && d.cara[0] === v.yo ? "Tú das la cara." : `${lista(d.cara.map((p) => (p === v.yo ? "Tú" : nombreDe(v, p))))} ${d.cara.length > 1 ? "dan" : "da"} la cara.`}</p></> : <p className="text-lg font-bold text-[#c4a882]">Nadie quiso. Se va a enterar por otro lado.</p>}</div>
        : <><div className="mt-4 grid gap-3 @xl:grid-cols-2">{([[true, "Yo se lo digo"], [false, "Que se lo diga alguien más"]] as const).map(([k, t]) => <button key={t} type="button" disabled={d.miCara !== null} aria-pressed={d.miCara === k} onClick={() => manda({ a: "cara", si: k })} className={`${opcion} ${d.miCara === k ? Marcada : ""}`}>{t}</button>)}</div><Esperan v={v} van={d.vanCara} /></>}</>}</>;
}
/** Se firma con el dedo. El trazo se queda en la pantalla: no se manda ni se guarda. */
function Firmar({ listo, firmar }: { listo: boolean; firmar: () => void }) {
  const [trazos, setTrazos] = useState<string[]>([]), [largo, setLargo] = useState(0), ultimo = useRef<[number, number] | null>(null);
  const punto = (e: PointerEvent<SVGSVGElement>): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 300), Math.round((e.clientY - r.top) / r.height * 110)]; };
  const baja = (e: PointerEvent<SVGSVGElement>) => { e.currentTarget.setPointerCapture(e.pointerId); const p = punto(e); ultimo.current = p; setTrazos([...trazos.slice(-30), `M${p[0]} ${p[1]}`]); };
  const mueve = (e: PointerEvent<SVGSVGElement>) => { const u = ultimo.current; if (!u) return; const p = punto(e), d = Math.hypot(p[0] - u[0], p[1] - u[1]); if (d < 2) return; ultimo.current = p; setLargo((n) => n + d); setTrazos((t) => [...t.slice(0, -1), `${t.at(-1)}L${p[0]} ${p[1]}`]); };
  const ya = largo > 60;
  return <div className="mt-4"><div className="relative rounded-xl bg-[#f6f3ec]"><svg viewBox="0 0 300 110" preserveAspectRatio="none" role="img" aria-label="Espacio para firmar con el dedo" onPointerDown={baja} onPointerMove={mueve} onPointerUp={() => { ultimo.current = null; }} onPointerCancel={() => { ultimo.current = null; }} className="block h-32 w-full touch-none @xl:h-40">
    <line x1="24" x2="276" y1="84" y2="84" stroke="#0d0d14" strokeOpacity=".25" strokeWidth="1" />{trazos.map((d, i) => <path key={i} d={d} fill="none" stroke="#0d0d14" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}</svg>
    {!trazos.length && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-sm text-[#0d0d14]/60">Firma aquí con el dedo</span>}</div>
    <div className="mt-2 flex justify-between text-sm text-zinc-400">{ya ? <button type="button" onClick={() => { setTrazos([]); setLargo(0); }} className="min-h-11 underline">Otra vez</button> : <button type="button" onClick={() => setLargo(61)} className="min-h-11 underline">No puedo dibujar</button>}<span className="py-3">No se guarda</span></div>
    <Tecla className="mt-1 w-full" disabled={!ya || !listo} onClick={firmar}>Firmar</Tecla></div>;
}
function Firma({ v, van, manda }: P) {
  const f = v.firma!, resta = v.minimo - v.juntos - van, abre = f.abre || resta <= 0, mia = f.firmaran.includes(v.yo), ya = f.firmaron.includes(v.yo), [seguro, setSeguro] = useState(false);
  const nombres = (x: typeof f.firmaran) => lista(x.map((p) => (p === v.yo ? "tú" : nombreDe(v, p)))), faltan = f.firmaran.filter((p) => !f.firmaron.includes(p));
  return <><Rotulo>{abre ? "A firmar" : "Todavía no se firma"}</Rotulo>
    {!abre && <><p className="font-pixel mt-2 text-6xl tabular-nums text-[var(--club)]">{reloj(resta)}</p><div key={f.piensen} className="mi-entra mt-5"><p className="text-sm text-zinc-400">Mientras, platiquen</p><Grande>{f.piensen}</Grande></div></>}
    <div className={`border-l-4 border-[var(--club)] pl-4 ${abre ? "mt-3" : "mt-6"}`}><p className={`font-bold leading-snug ${abre ? `${display} text-2xl` : "text-lg"}`}>{v.opciones[v.opcion!]}</p><p className="mt-1 text-sm text-zinc-400">{f.firmaran.length > 1 ? "Firman" : "Firma"} {nombres(f.firmaran)}.</p></div>
    {abre && mia && !ya && <Firmar listo={abre} firmar={() => manda({ a: "firma" })} />}
    {abre && !mia && <p className="mt-4 text-base text-zinc-300">Votaste por otra cosa, así que no firmas. Quédate hasta que terminen.</p>}
    {abre && ya && <p role="status" className="mi-entra mt-5 text-lg"><b className="text-[#00f2ff]">Ya firmaste.</b>{faltan.length > 0 && ` Falta ${nombres(faltan)}.`}</p>}
    <button type="button" onClick={() => { if (seguro) manda({ a: "reabrir" }); else setSeguro(true); }} className="mt-4 min-h-11 text-left text-base text-zinc-400 underline">{seguro ? "Sí, votar otra vez" : "Quiero hablarlo otra vez"}</button></>;
}
function Fin({ v, color }: Pick<P, "v" | "color">) {
  const f = v.fin!, tarde = f.estado === "tarde";
  return <><Rotulo>{v.asunto}</Rotulo><p className={`mi-pop ${display} mt-2 inline-block -rotate-3 border-4 px-4 py-1 text-4xl font-bold uppercase @xl:text-5xl ${tarde ? "border-[#c4a882] text-[#c4a882]" : "border-[#00f2ff] text-[#00f2ff]"}`}>{tarde ? "Tarde" : "Firmado"}</p>
    <p className="mt-6 text-xl font-bold leading-snug">{f.paso || "Anotando…"}</p>
    <div className="mt-6 flex flex-wrap items-center gap-2">{f.firmaron.map((p) => <Cara key={p} jugador={nombreDe(v, p)} color={color} className="h-11 w-11" />)}<p className="text-base text-zinc-300">{f.minutos} minutos juntos. Ganaron {f.ganadas} de {f.rondas} rondas.</p></div>
    <div className={`${tarjeta} mt-6 p-4`}><p className="text-sm text-zinc-400">Solo tú ves esto</p><ul className="mt-2 grid gap-1 text-base leading-relaxed">{f.tuyo.map((t) => <li key={t}>{t}</li>)}</ul></div></>;
}

const SIGUE: Partial<Record<VistaJunta["etapa"], (v: VistaJunta) => string>> = {
  hielo: (v) => (v.hielo!.n < v.hielo!.de ? "Siguiente" : "Vamos al juego"), juego: (v) => (v.juego!.n ? "Seguir" : "Entendido"), cartas: () => "Ya lo platicamos", voto: () => "Votar otra vez", duele: () => "Seguir",
};
/** ¿Los demás están esperando algo de esta persona? */
const teToca = (v: VistaJunta): boolean => v.etapa === "voto" ? !v.voto!.mostrar && !v.voto!.mio : v.etapa === "cartas" ? !v.cartas!.mesa && !!v.cartas!.mia && !v.cartas!.mia.puse : v.etapa === "firma" ? v.firma!.abre && v.firma!.firmaran.includes(v.yo) && !v.firma!.firmaron.includes(v.yo) : v.juego?.ver?.j === "infiltrado" && v.juego.gano === null && v.juego.ver.turno === v.yo;

/** Un momento de la junta. Al abrirse, el teclado y el lector de pantalla empiezan desde arriba (si la junta está a un lado, no: alguien puede estar escribiendo). Una flecha avisa si hay más abajo. */
function Hoja({ lado, children }: { lado: boolean; children: ReactNode }) {
  const [el, setEl] = useState<HTMLDivElement | null>(null), [mas, setMas] = useState(false), aUnLado = useRef(lado);
  useEffect(() => {
    if (!el) return;
    if (!aUnLado.current) el.focus({ preventScroll: true });
    const f = () => setMas(el.scrollHeight - el.scrollTop - el.clientHeight > 48), o = new ResizeObserver(f);
    o.observe(el); o.observe(el.firstElementChild!); el.addEventListener("scroll", f, { passive: true });
    return () => { o.disconnect(); el.removeEventListener("scroll", f); };
  }, [el]);
  return <div className="relative min-h-0 flex-1"><div ref={setEl} tabIndex={-1} className="h-full overflow-y-auto overflow-x-hidden overscroll-contain px-5 pb-8 pt-3 outline-none @4xl:p-8"><div className="mi-entra mx-auto max-w-xl @2xl:max-w-2xl">{children}</div></div>
    {mas && <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-20 items-end justify-end bg-gradient-to-t from-[#050508] to-transparent pb-3 pr-3 @4xl:rounded-b-2xl"><button type="button" aria-label="Ver lo que sigue abajo" onClick={() => el?.scrollBy({ top: el.clientHeight * 0.7, behavior: "smooth" })} className="mi-press pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border-2 border-white/15 bg-[#12121b]"><svg viewBox="0 0 7 4" shapeRendering="crispEdges" fill="var(--club)" aria-hidden="true" className="h-4 w-7"><path d="M0 0h1v1h1v1h1v1h1V2h1V1h1V0h1v1H6v1H5v1H4v1H3V3H2V2H1V1H0z" /></svg></button></div>}</div>;
}
/** La junta, como una reunión: las caras de un lado y lo que están haciendo del otro. En compu se puede dejar a un lado (`sala.mini`) y seguir trabajando; en el celular queda la barra. */
export default function Junta({ sala, codigo, color, tel, equipo }: { sala: Sala; codigo: string; color: string; tel: Tel; equipo: Puesto[] }) {
  const { j: v, llego } = sala.x!, van = useVan(v.corre && !sala.corte, llego), { manda } = sala, p: P = { v, van, color, manda };
  const lado = sala.mini, toca = teToca(v), idos = v.gente.filter((g) => g.sinQuien), quedan = v.gente.filter((g) => g.p !== v.yo && !g.sinQuien);
  const seVen = tel.f.activa && tel.f.v?.llamada?.junta === v.id, otros = (tel.f.v?.juntas.find((x) => x.junta === v.id)?.gente ?? []).length > 0;
  useEffect(() => { navigator.vibrate?.(toca ? [50, 40, 50] : 30); }, [v.etapa, toca]);
  return <div role={lado ? "complementary" : "dialog"} aria-modal={lado ? undefined : true} aria-label={`Junta: ${v.asunto}`} className={`@container fixed inset-y-0 right-0 z-50 flex-col bg-[#050508] text-[#f6f3ec] ${lado ? "hidden w-[26rem] border-l-2 border-[var(--club)] lg:flex" : "left-0 flex"}`}>
    <header className="border-b border-white/10 px-4 pb-2 pt-[max(.6rem,env(safe-area-inset-top))]"><div className="mx-auto max-w-6xl"><div className="flex items-center gap-3"><span aria-hidden="true" className={`h-3 w-3 shrink-0 ${v.corre ? "ac-ojos bg-[#ff4d5e]" : "bg-white/25"}`} /><p className="min-w-0 flex-1 truncate text-sm font-bold">{v.asunto}</p>
      {!seVen && !otros && v.etapa !== "fin" && <button type="button" disabled={tel.f.ocupado} aria-label="Videollamada de la junta" onClick={() => void tel.t.verse(v.id, true)} className="mi-press flex h-11 w-12 shrink-0 items-center justify-center rounded-lg border-2 border-white/20 @4xl:hidden"><Icono de="camara" /></button>}{v.etapa !== "fin" && <button type="button" onClick={() => sala.setMini(!lado)} className="min-h-11 shrink-0 rounded-lg border border-white/20 px-3 text-sm">{lado ? "Agrandar" : "Mi trabajo"}</button>}</div>
      {v.etapa !== "sala" && v.etapa !== "fin" && <div className="mt-2"><Tiempo v={v} van={van} /></div>}</div></header>
    {tel.f.activa && !seVen && <Franja {...tel} abrir={() => { sala.setMini(true); tel.t.agrandar(true); }} />}
    {(sala.corte || sala.error) && <p role="alert" className="bg-[#c4a882] px-4 py-2 text-center text-sm font-bold text-[#050508]">{sala.error || "Sin conexión. Reintentando…"}</p>}
    {idos.length > 0 && v.etapa !== "fin" && <div role="alert" className="flex flex-wrap items-center justify-center gap-3 bg-[#1a1a26] px-4 py-3 text-base">{quedan.length ? idos.map((g) => <button key={g.p} type="button" onClick={() => manda({ a: "sin", q: g.p })} className="min-h-11 rounded-lg border-2 border-[#c4a882] px-4 font-bold">Seguir sin {g.nombre}</button>) : <button type="button" onClick={() => manda({ a: "volver" })} className="min-h-11 rounded-lg border-2 border-[#c4a882] px-4 font-bold">Se fueron. Empezar otra vez cuando vuelvan</button>}</div>}
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col @4xl:grid @4xl:grid-cols-[minmax(18rem,2fr)_3fr] @4xl:gap-6 @4xl:p-6">
      <div className="flex flex-col gap-2 px-4 py-3 @4xl:min-h-0 @4xl:gap-4 @4xl:p-0"><Gente v={v} color={color} tel={tel} />{v.etapa !== "fin" && <EnJunta {...tel} junta={v.id} className={seVen || otros ? "" : "hidden @4xl:block"} />}</div>
      <section className="flex min-h-0 flex-1 flex-col @4xl:rounded-2xl @4xl:border @4xl:border-white/10 @4xl:bg-[#0b0b12]">
        <Hoja key={v.sello} lado={lado}>
          {v.etapa === "sala" ? <Vestibulo {...p} codigo={codigo} tel={tel} equipo={equipo} /> : v.etapa === "hielo" ? <Hielo {...p} /> : v.etapa === "juego" ? <Juego {...p} /> : v.etapa === "cartas" ? <Cartas {...p} /> : v.etapa === "voto" ? <Voto {...p} /> : v.etapa === "duele" ? <Duele {...p} /> : v.etapa === "firma" ? <Firma {...p} /> : <Fin v={v} color={color} />}</Hoja>
        {(v.seguir !== null || v.etapa === "sala" || v.etapa === "fin") && <div className="border-t border-white/10 bg-[#0b0b12] px-5 pb-[max(1.1rem,env(safe-area-inset-bottom))] pt-3 @4xl:rounded-b-2xl @4xl:px-8"><div className="mx-auto max-w-xl @2xl:max-w-2xl">
          {v.etapa === "sala" ? <Tecla className="w-full" disabled={!!v.sala!.falta || sala.ocupado} onClick={() => manda({ a: "empezar" })}>Empezar la junta</Tecla> : v.etapa === "fin" ? <Tecla className="w-full" onClick={sala.cerrar}>Volver al trabajo</Tecla> : <Listo {...p} texto={SIGUE[v.etapa]!(v)} />}</div></div>}
      </section></div></div>;
}
/** La junta minimizada: sigues dentro mientras revisas algo tuyo. */
export function Barra({ sala }: { sala: Sala }) {
  const { j: v, llego } = sala.x!, van = useVan(v.corre, llego), toca = teToca(v);
  return <button type="button" onClick={() => sala.setMini(false)} className="mi-press flex min-h-14 w-full items-center gap-3 bg-[var(--club)] px-4 text-left font-bold text-[#050508]"><span aria-hidden="true" className="ac-ojos h-3 w-3 bg-[#050508]" /><span className="min-w-0 flex-1 truncate">{v.etapa === "fin" ? "Ya firmaron" : v.etapa === "sala" ? "Estás en la sala" : toca ? "Te están esperando" : `En junta · ${reloj(Math.floor((v.juntos + van) / 1_000) * 1_000)}`}</span><span>{v.etapa === "fin" ? "Ver" : "Volver"}</span></button>;
}
