"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { Puesto } from "@/lib/academia/futbol";
import type { Conexion } from "@/lib/academia/malla";
import { Telefono, type Foto } from "@/lib/academia/telefono";
import Cara from "../../_ui/Cara";
import Icono, { type Dibujo } from "../../_ui/Icono";
import { Tecla, display } from "../../_ui/Piezas";
import { lista, reloj } from "./Juegos";

/** Cómo le decimos a cada quien; el apodo aparte porque de ahí sale su cara. */
export type Tel = { t: Telefono; f: Foto; yo: Puesto; nombre: (p: Puesto) => string; color: string };

/** Pantalla de computadora: lo que en el celular va abajo, aquí va a un lado. */
const ANCHA = "(min-width: 1024px)";
export const useAncha = () => useSyncExternalStore((f) => { const m = matchMedia(ANCHA); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => matchMedia(ANCHA).matches, () => false);
/** La pantalla no se apaga mientras están en junta o en llamada. */
export function useDespierta(activa: boolean) {
  useEffect(() => {
    if (!activa) return;
    let vivo = true, luz: WakeLockSentinel | null = null;
    const pide = async () => { try { if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return; const l = await navigator.wakeLock.request("screen"); if (vivo) luz = l; else void l.release(); } catch { /* sin permiso o sin batería: no pasa nada */ } };
    void pide(); document.addEventListener("visibilitychange", pide);
    return () => { vivo = false; document.removeEventListener("visibilitychange", pide); void luz?.release().catch(() => {}); };
  }, [activa]);
}

/** Tonos de consola vieja, hechos aquí: [hertz, cuándo empieza, cuánto dura]. */
type Nota = [number, number, number];
const TIMBRE: Nota[] = [[988, 0, .08], [1319, .1, .08], [988, .2, .08], [1319, .3, .2], [988, .7, .08], [1319, .8, .08], [988, .9, .08], [1319, 1, .2]], LLAMANDO: Nota[] = [[440, 0, .5]], ENTRO: Nota[] = [[659, 0, .07], [988, .08, .12]];
function suena(c: AudioContext | null, notas: Nota[], fuerza: number) {
  if (c?.state !== "running") return;
  for (const [hz, de, dura] of notas) {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + de;
    o.type = "square"; o.frequency.value = hz; g.gain.setValueAtTime(fuerza, t); g.gain.setTargetAtTime(0, t + dura, .012);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dura + .1);
  }
}

/** El teléfono de esta persona. Mientras no tenga puesto no pregunta nada. */
export function useTelefono(codigo: string, yo: Puesto | null, nombre: (p: Puesto) => string, avisa: (x: string) => void): { t: Telefono; f: Foto } {
  const [t] = useState(() => new Telefono(codigo)), f = useSyncExternalStore(t.oye, t.foto, t.foto), oreja = useRef<AudioContext | null>(null);
  useEffect(() => { t.presenta(nombre, avisa); });
  useEffect(() => { if (!yo) return; t.empieza(yo); return () => t.para(); }, [t, yo]);
  // El navegador solo deja sonar después del primer toque en la página.
  useEffect(() => {
    const abre = () => { try { oreja.current ??= new AudioContext(); void oreja.current.resume(); } catch { /* sin sonido */ } };
    addEventListener("pointerdown", abre); addEventListener("keydown", abre);
    return () => { removeEventListener("pointerdown", abre); removeEventListener("keydown", abre); void oreja.current?.close().catch(() => {}); oreja.current = null; };
  }, []);
  const entra = f.v?.entra, quien = entra ? nombre(entra.de) : "", marcando = f.activa && !f.v?.llamada?.gente.length && !!f.v?.llamada?.timbra.length, conectados = f.pares.filter((p) => p.estado === "si").length;
  useEffect(() => {
    if (!entra?.id) return;
    const antes = document.title, toca = () => { suena(oreja.current, TIMBRE, .05); navigator.vibrate?.([350, 150, 350]); };
    document.title = `${quien} te marca`; toca(); const i = setInterval(toca, 2_400);
    return () => { clearInterval(i); navigator.vibrate?.(0); document.title = antes; };
  }, [entra?.id, quien]);
  useEffect(() => { if (!marcando) return; const toca = () => suena(oreja.current, LLAMANDO, .02), i = setInterval(toca, 2_600); toca(); return () => clearInterval(i); }, [marcando]);
  useEffect(() => { if (conectados) suena(oreja.current, ENTRO, .03); }, [conectados]);
  useDespierta(f.activa);
  return { t, f };
}

/** Las voces de los demás. Va suelto y siempre montado: agrandar o achicar la llamada no la corta. */
export function Voces({ t, f }: Pick<Tel, "t" | "f">) { return <>{f.pares.map((p) => p.voz && <Voz key={p.p} de={p.voz} t={t} mudo={f.mudo} />)}</>; }
function Voz({ de, t, mudo }: { de: MediaStream; t: Telefono; mudo: boolean }) {
  const a = useRef<HTMLAudioElement>(null);
  useEffect(() => { const n = a.current; if (!n) return; if (n.srcObject !== de) n.srcObject = de; if (!mudo) n.play().catch((e: unknown) => { if (e instanceof DOMException && e.name === "NotAllowedError") t.callado(true); }); }, [de, mudo, t]);
  return <audio ref={a} autoPlay />;
}
/** Se toca una vez y ya se oye a todos. */
const oir = (t: Telefono) => { for (const n of document.querySelectorAll("audio")) if (n.srcObject) void n.play().catch(() => {}); t.callado(false); };

export function Video({ de, espejo, className = "" }: { de: MediaStream; espejo?: boolean; className?: string }) {
  const v = useRef<HTMLVideoElement>(null);
  useEffect(() => { const n = v.current; if (!n) return; n.srcObject = de; void n.play().catch(() => {}); return () => { n.srcObject = null; }; }, [de]);
  return <video ref={v} muted playsInline autoPlay aria-hidden="true" className={`object-cover ${espejo ? "-scale-x-100" : ""} ${className}`} />;
}

export type Cuadrito = { p: Puesto; apodo: string; nombre: string; video: MediaStream | null; espejo: boolean; mic: boolean; habla: boolean; estado: Conexion | "timbra" | "yo"; enLinea: boolean };
/** Todos los que están o están por entrar, contigo al final. */
export function cuadros({ f, yo, nombre }: Pick<Tel, "f" | "yo" | "nombre">): Cuadrito[] {
  const x = f.v?.llamada; if (!f.activa || !x) return [];
  const base = (p: Puesto) => ({ p, apodo: nombre(p), nombre: nombre(p), video: null, espejo: false, mic: true, habla: false, enLinea: true });
  return [
    ...x.gente.map((g): Cuadrito => { const h = f.pares.find((q) => q.p === g.p); return { ...base(g.p), estado: h?.estado ?? "conectando", ...(h?.estado === "si" ? { video: h.cam ? h.video : null, mic: h.mic, habla: h.habla } : {}) }; }),
    ...x.timbra.map((g): Cuadrito => ({ ...base(g.p), estado: "timbra", enLinea: g.enLinea })),
    { ...base(yo), nombre: "Tú", video: f.cam, espejo: f.lado === "user", mic: f.mic, estado: "yo" },
  ];
}
const pasa = (c: Cuadrito) => (c.estado === "timbra" ? (c.enLinea ? "Timbrando…" : "No tiene abierta la semana") : c.estado === "conectando" ? "Conectando…" : c.estado === "no" ? "No se pudo conectar" : "");
function Cuadro({ c, color, style }: { c: Cuadrito; color: string; style: CSSProperties }) {
  const e = pasa(c);
  return <li style={style} className={`relative flex flex-col items-center justify-center overflow-hidden rounded-xl border-2 bg-[#14141f] transition-colors ${c.habla ? "border-[#00f2ff]" : "border-white/10"}`}>
    {c.video ? <Video de={c.video} espejo={c.espejo} className="absolute inset-0 h-full w-full" /> : <Cara jugador={c.apodo} color={color} className={`h-[min(9rem,55%)] w-auto !bg-transparent ${c.estado === "timbra" ? "ac-timbra" : ""}`} />}
    {e && <p role="status" className="absolute inset-x-2 top-2 text-center text-sm font-bold text-[#c4a882]">{e}</p>}
    <p className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded bg-[#050508]/80 px-2 py-0.5 text-sm"><span className="truncate">{c.nombre}</span>{!c.mic && <Icono de="mic" no className="h-4 w-4" />}</p></li>;
}

/** Cuántas columnas dejan los cuadros lo menos estirados que se pueda, sin tantos huecos: así a nadie se le corta la cara. */
export const columnas = (n: number, w: number, h: number) => {
  let mejor = 1, menos = Infinity;
  if (w && h) for (let c = 1; c <= n; c++) { const f = Math.ceil(n / c), mal = Math.abs(Math.log((w * f) / (c * h) / 1.15)) + (c * f - n) * 0.25; if (mal < menos) { menos = mal; mejor = c; } }
  return mejor;
};
/** Todos los cuadros, acomodados según el espacio que haya. */
function Cuadros({ c, color }: { c: Cuadrito[]; color: string }) {
  const [caja, setCaja] = useState<HTMLUListElement | null>(null), [m, setM] = useState([0, 0]), n = columnas(c.length, m[0], m[1]), f = Math.ceil(c.length / n);
  useEffect(() => { if (!caja) return; const o = new ResizeObserver(([e]) => setM([e.contentRect.width, e.contentRect.height])); o.observe(caja); return () => o.disconnect(); }, [caja]);
  const parte = (k: number) => `calc((100% - ${(k - 1) * 8}px) / ${k} - .1px)`, style = { width: parte(n), height: parte(f) };
  return <ul ref={setCaja} className="flex min-h-0 flex-1 flex-wrap content-start justify-center gap-2 p-3">{c.map((q) => <Cuadro key={q.p} c={q} color={color} style={style} />)}</ul>;
}

function Boton({ de, no, texto, rojo, onClick, className = "" }: { de: Dibujo; no?: boolean; texto: string; rojo?: boolean; onClick: () => void; className?: string }) {
  return <button type="button" aria-label={texto} title={texto} onClick={onClick} className={`mi-press flex h-12 min-w-12 items-center justify-center rounded-xl border-2 ${rojo ? "border-[#ff4d5e] bg-[#ff4d5e] text-[#050508]" : no ? "border-[#ff4d5e]/60 bg-[#12121b]" : "border-white/15 bg-[#12121b]"} ${className}`}><Icono de={de} no={no} /></button>;
}
/** Micrófono, cámara y colgar. */
export function Mandos({ t, f, className = "" }: Pick<Tel, "t" | "f"> & { className?: string }) {
  return <div className={`flex items-center justify-center gap-2 ${className}`}>
    {f.mudo && <button type="button" onClick={() => oir(t)} className="mi-press min-h-12 rounded-xl bg-[#00f2ff] px-4 font-bold text-[#050508]">Toca para oír</button>}
    <Boton de="mic" no={!f.mic} texto={f.mic ? "Silenciar tu micrófono" : "Prender tu micrófono"} onClick={() => void t.microfono()} className="flex-1 max-w-20" />
    <Boton de="camara" no={!f.cam} texto={f.cam ? "Apagar tu cámara" : "Prender tu cámara"} onClick={() => void t.camara()} className="flex-1 max-w-20" />
    {f.cam && <Boton de="voltear" texto="Cambiar de cámara" onClick={() => void t.voltear()} className="max-w-20 flex-1 pointer-fine:hidden" />}
    <Boton de="colgar" rojo texto="Colgar" onClick={t.colgar} className="flex-1 max-w-24" /></div>;
}
/** Cuánto llevan hablando. */
function Duracion({ f }: Pick<Tel, "f">) {
  const van = f.v?.llamada?.van ?? null, [ahora, setAhora] = useState(0);
  useEffect(() => { if (van === null) return; const g = () => setAhora(Date.now()), a = setTimeout(g, 0), i = setInterval(g, 1_000); return () => { clearTimeout(a); clearInterval(i); }; }, [van]);
  return <span className="tabular-nums">{van === null ? "Llamando…" : reloj(Math.floor((van + Math.max(0, ahora - f.llego)) / 1_000) * 1_000)}</span>;
}

/** Alguien te marca: aparece encima de lo que estés haciendo. */
export function Timbre({ t, f, nombre, color }: Tel) {
  const e = f.v?.entra; if (!e) return null;
  const n = nombre(e.de), b = "mi-press flex min-h-14 items-center justify-center gap-2 rounded-xl px-3 text-base font-bold disabled:opacity-50";
  return <div role="alertdialog" aria-label={`${n} te marca`} className="ac-cae fixed inset-x-3 top-[max(.75rem,env(safe-area-inset-top))] z-[70] mx-auto max-w-md rounded-2xl border-2 border-[var(--club)] bg-[#12121b] p-4 shadow-[0_24px_80px_#000]">
    <div className="flex items-center gap-4"><Cara jugador={n} color={color} className="ac-timbra h-16 w-16" /><div className="min-w-0"><p className={`${display} truncate text-2xl font-bold leading-tight`}>{n}</p><p className="text-base text-zinc-300">{e.con.length ? `te marca. Está con ${lista(e.con.map(nombre))}.` : "te está marcando"}</p></div></div>
    <div className="mt-4 grid grid-cols-2 gap-3">
      <button type="button" disabled={f.ocupado} onClick={() => void t.contestar(true)} className={`${b} bg-[#00f2ff] text-[#050508]`}><Icono de="camara" />Con cámara</button>
      <button type="button" disabled={f.ocupado} onClick={() => void t.contestar(false)} className={`${b} border-2 border-[#00f2ff] text-[#00f2ff]`}><Icono de="telefono" />Solo voz</button></div>
    <button type="button" onClick={t.noContesto} className="mt-2 min-h-11 w-full text-base text-zinc-400 underline">Ahorita no</button></div>;
}

/** La llamada en chiquito, para seguir trabajando. */
export function Franja({ abrir, ...x }: Tel & { abrir: () => void }) {
  const { t, f, color } = x, otros = cuadros(x).filter((c) => c.estado !== "yo"), malo = otros.find((c) => c.estado === "no");
  return <div className="flex items-center gap-2 border-t-2 border-[#00f2ff]/60 bg-[#12121b] px-3 py-1.5">
    <button type="button" onClick={abrir} aria-label="Agrandar la llamada" className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left">
      {otros.slice(0, 4).map((c) => <span key={c.p} className={`relative h-12 min-w-0 max-w-16 flex-1 shrink-0 overflow-hidden rounded-lg border-2 bg-[#1a1a28] sm:h-20 sm:max-w-28 ${c.habla ? "border-[#00f2ff]" : "border-transparent"}`}>{c.video ? <Video de={c.video} className="h-full w-full" /> : <Cara jugador={c.apodo} color={color} className={`h-full w-full !bg-transparent ${c.estado === "timbra" ? "ac-timbra" : c.estado === "conectando" ? "opacity-50" : ""}`} />}</span>)}
      <span className="min-w-0 flex-[2] text-sm leading-tight"><b className="block truncate">{lista(otros.map((c) => c.nombre)) || "Solo tú"}</b><span className="block truncate text-zinc-400">{malo ? "No se pudo conectar" : <Duracion f={f} />}</span></span></button>
    {f.mudo ? <button type="button" onClick={() => oir(t)} className="mi-press min-h-12 rounded-xl bg-[#00f2ff] px-3 text-sm font-bold text-[#050508]">Toca para oír</button> : <Boton de="mic" no={!f.mic} texto={f.mic ? "Silenciar tu micrófono" : "Prender tu micrófono"} onClick={() => void t.microfono()} />}
    <Boton de="colgar" rojo texto="Colgar" onClick={t.colgar} /></div>;
}

/** La videollamada como reunión: en grande llena la pantalla; en computadora se queda a un lado y se puede seguir trabajando. */
export function Reunion({ equipo, ...x }: Tel & { equipo: Puesto[] }) {
  const { t, f, nombre, color } = x, c = cuadros(x), dentro = c.map((q) => q.p), faltan = equipo.filter((p) => !dentro.includes(p)), fallan = c.filter((q) => q.estado === "no").map((q) => q.nombre), n = c.length, g = f.grande;
  return <section role={g ? "dialog" : "complementary"} aria-modal={g || undefined} aria-label="Videollamada" className={`fixed inset-y-0 right-0 z-40 flex-col bg-[#050508] text-[#f6f3ec] ${g ? "left-0 z-50 flex" : "hidden w-[22rem] border-l-2 border-[#00f2ff]/60 lg:flex"}`}>
    <header className="flex items-center gap-3 px-4 pb-2 pt-[max(.6rem,env(safe-area-inset-top))]"><span aria-hidden="true" className="ac-ojos h-3 w-3 shrink-0 bg-[#ff4d5e]" /><p className="min-w-0 flex-1 truncate text-sm font-bold">{f.v?.llamada?.van !== null && <span className="max-sm:hidden">En llamada · </span>}<Duracion f={f} /></p>
      <button type="button" onClick={() => t.agrandar(!g)} className="min-h-11 shrink-0 rounded-lg border border-white/20 px-3 text-sm">{g ? "Seguir trabajando" : "Agrandar"}</button></header>
    <Cuadros c={c} color={color} />
    {fallan.length > 0 && <div role="alert" className="mx-3 mb-2 flex items-center gap-3 rounded-xl border-2 border-[#c4a882]/60 p-3 text-sm"><p className="flex-1">No se pudo conectar con {lista(fallan)}. Prueben los dos con wifi.</p><button type="button" onClick={t.otraVez} className="min-h-11 rounded-lg border border-white/20 px-3 font-bold">Reintentar</button></div>}
    <div className="border-t border-white/10 bg-[#0b0b12] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
      {faltan.length > 0 && n < 5 && <div className="mb-3 flex items-center gap-2 overflow-x-auto"><span className="shrink-0 text-sm text-zinc-400">Sumar a</span>{faltan.map((p) => <button key={p} type="button" disabled={f.ocupado} onClick={() => void t.marcar([p], false)} className="mi-press flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-white/15 pr-3 text-sm font-bold"><Cara jugador={nombre(p)} color={color} className="h-11 w-11" />{nombre(p)}</button>)}</div>}
      <Mandos t={t} f={f} /><p className="mt-2 text-center text-xs text-zinc-500">Solo entre ustedes. No se graba.</p></div></section>;
}

/** La misma persona entró a la semana desde otro aparato: la llamada se puede pasar a este. */
export function EnOtro({ t, f }: Pick<Tel, "t" | "f">) {
  if (f.activa || !f.v?.llamada || f.v.llamada.aqui) return null;
  return <div className="flex items-center gap-3 border-t-2 border-[#00f2ff]/60 bg-[#12121b] px-4 py-2"><p className="min-w-0 flex-1 text-sm leading-tight">Estás en una llamada en otro dispositivo.</p><button type="button" disabled={f.ocupado} onClick={() => void t.traer()} className="mi-press min-h-11 shrink-0 rounded-xl bg-[#00f2ff] px-3 text-sm font-bold text-[#050508] disabled:opacity-50">Pasarla aquí</button></div>;
}
/** Quién te buscó y no te encontró. */
export function Perdidas({ t, f, nombre, color }: Tel) {
  const p = f.v?.perdidas ?? [], hora = (h: number) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit" }).format(h);
  if (!p.length || f.activa) return null;
  return <section aria-label="Llamadas perdidas" className="mi-entra mb-6 rounded-2xl border-2 border-[#c4a882]/60 p-4"><ul className="grid gap-3">{p.map((x) => <li key={x.de} className="flex items-center gap-3"><Cara jugador={nombre(x.de)} color={color} /><p className="min-w-0 flex-1 text-base leading-tight"><b className="block truncate">{nombre(x.de)} te marcó</b><span className="text-sm text-zinc-400">{hora(x.hora)}</span></p><button type="button" disabled={f.ocupado} onClick={() => void t.marcar([x.de], false)} className="mi-press flex min-h-11 items-center gap-2 rounded-xl border-2 border-[#00f2ff] px-3 text-sm font-bold text-[#00f2ff]"><Icono de="telefono" className="h-5 w-5" />Marcarle</button></li>)}</ul>
    <button type="button" onClick={t.enterado} className="mt-1 min-h-11 text-sm text-zinc-400 underline">Ya lo vi</button></section>;
}
/** Botones para marcarle a alguien. */
export function Llamar({ t, f, a, video = "Video", voz = "Llamar", className }: Pick<Tel, "t" | "f"> & { a: Puesto[]; video?: ReactNode; voz?: ReactNode; className: string }) {
  if (f.v?.llamada && a.every((p) => f.v!.llamada!.gente.some((g) => g.p === p))) return <p className="col-span-2 rounded-xl border-2 border-[#00f2ff]/40 px-3 py-2 text-center text-sm font-bold text-[#00f2ff]">En llamada contigo</p>;
  const b = `${className} flex items-center justify-center gap-2`;
  return <><button type="button" disabled={f.ocupado} onClick={() => void t.marcar(a, false)} className={b}><Icono de="telefono" className="h-5 w-5" />{voz}</button><button type="button" disabled={f.ocupado} onClick={() => void t.marcar(a, true)} className={b}><Icono de="camara" className="h-5 w-5" />{video}</button></>;
}
/** La videollamada de la junta: prenderla, o sus botones si ya está. `otros` = quiénes ya se están viendo. */
export function EnJunta({ t, f, nombre, yo, junta, className = "" }: Omit<Tel, "color"> & { junta: string; className?: string }) {
  const otros = (f.v?.juntas.find((x) => x.junta === junta)?.gente ?? []).filter((p) => p !== yo);
  if (f.activa && f.v?.llamada?.junta === junta) return <Mandos t={t} f={f} className={className} />;
  return <div className={className}><Tecla tono="noche" className="flex w-full items-center justify-center gap-3" disabled={f.ocupado} onClick={() => void t.verse(junta, true)}><Icono de="camara" />{otros.length ? `Verse con ${lista(otros.map(nombre))}` : "Videollamada"}</Tecla></div>;
}
