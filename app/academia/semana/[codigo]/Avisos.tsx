"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Accion, Vista } from "@/lib/academia/semana";
import Cara from "../../_ui/Cara";
import Icono from "../../_ui/Icono";
import { Rotulo, Tecla, campo, display, tarjeta } from "../../_ui/Piezas";

/**
 * El trabajo te busca: prender y apagar los avisos de este aparato, jugar el mismo puesto en el celular y en la compu, y los
 * mensajes que dejó Don Rubén. `iphone` = ahí solo se puede si la página está en la pantalla de inicio.
 */
type Estado = "viendo" | "no" | "iphone" | "apagado" | "negado" | "prendido";
export type Clave = { clave: string; vence: number };
const esApp = () => matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const esIphone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const guarda = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin permiso para guardar: se vuelve a preguntar */ } };
const lee = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };

/** La suscripción de este navegador con nuestra llave. Si tenía otra, se cambia. */
async function suscribir(reg: ServiceWorkerRegistration, llave: string): Promise<PushSubscription> {
  const bytes = Uint8Array.from(atob(llave.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), ya = await reg.pushManager.getSubscription(), suya = ya?.options.applicationServerKey;
  if (ya && suya) { const b = new Uint8Array(suya); if (b.length === bytes.length && b.every((x, i) => x === bytes[i])) return ya; }
  await ya?.unsubscribe();
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
}

export function useAvisos(codigo: string, dentro: boolean, avisar: (x: string) => void) {
  const [estado, setEstado] = useState<Estado>("viendo"), [ocupado, setOcupado] = useState(false), [decidio, setDecidio] = useState(true), llave = useRef(""), reg = useRef<ServiceWorkerRegistration | null>(null);
  const url = `/api/academia/semana/${codigo}/avisos`, marca = `nasus_avisos_${codigo}`;
  const manda = useCallback((b: unknown) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b), signal: AbortSignal.timeout(15_000) }), [url]);
  /** Lo que ya se vio adentro no se queda en la pantalla del celular. */
  const limpia = useCallback(async () => {
    try { await (navigator as Navigator & { clearAppBadge?: () => Promise<void> }).clearAppBadge?.(); for (const n of await reg.current?.getNotifications() ?? []) if ((n.data as { u?: string } | null)?.u === `/academia/semana/${codigo}`) n.close(); } catch { /* no todos los navegadores lo permiten */ }
  }, [codigo]);
  useEffect(() => {
    if (!dentro) return;
    let vivo = true; const va = (x: Estado) => { if (vivo) setEstado(x); };
    const t = setTimeout(() => void (async () => {
      setDecidio(!!lee(marca));
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return va(esIphone() && !esApp() ? "iphone" : "no");
      try {
        reg.current = await navigator.serviceWorker.register("/academia/sw.js", { scope: "/academia/" }); void limpia();
        const j = await (await fetch(url, { cache: "no-store" })).json() as { publica?: string }; if (!j.publica) return va("no");
        llave.current = j.publica;
        if (Notification.permission === "denied") return va("negado");
        if (Notification.permission !== "granted" || lee(marca) !== "si") return va("apagado");
        // Ya había dicho que sí: se renueva por si el navegador cambió la dirección.
        const r = await manda({ a: "prender", sub: (await suscribir(reg.current, j.publica)).toJSON() }); va(r.ok ? "prendido" : "apagado");
      } catch { va("no"); }
    })(), 0);
    const ve = () => { if (document.visibilityState === "visible") void limpia(); }; document.addEventListener("visibilitychange", ve);
    return () => { vivo = false; clearTimeout(t); document.removeEventListener("visibilitychange", ve); };
  }, [dentro, url, marca, manda, limpia]);
  const prender = async () => {
    if (ocupado) return;
    setOcupado(true);
    try {
      const p = await Notification.requestPermission(); if (p !== "granted") { setEstado(p === "denied" ? "negado" : "apagado"); return; }
      const r = await manda({ a: "prender", prueba: true, sub: (await suscribir(reg.current ?? await navigator.serviceWorker.ready, llave.current)).toJSON() }), j = await r.json() as { ok?: boolean; error?: string };
      if (!r.ok) { avisar(j.error ?? "No se pudo. Intenta otra vez."); return; }
      guarda(marca, "si"); setDecidio(true); setEstado("prendido"); avisar(j.ok ? "Listo. Te mandamos el primero." : "Quedaron prendidos.");
    } catch { avisar("No se pudieron prender. Intenta otra vez."); } finally { setOcupado(false); }
  };
  const apagar = async () => {
    if (ocupado) return;
    setOcupado(true);
    try { const sub = await reg.current?.pushManager.getSubscription(); if (sub && !(await manda({ a: "apagar", sub: sub.toJSON() })).ok) throw new Error(); guarda(marca, "no"); setEstado("apagado"); avisar("Aquí ya no te llegan avisos."); }
    catch { avisar("No se pudieron apagar. Intenta otra vez."); } finally { setOcupado(false); }
  };
  /** Después de cerrar los demás aparatos, este se vuelve a anotar. */
  const renovar = async () => { try { if (estado === "prendido" && reg.current) await manda({ a: "prender", sub: (await suscribir(reg.current, llave.current)).toJSON() }); } catch { /* al volver a abrir la página se anota solo */ } };
  return { estado, ocupado, ofrece: !decidio && (estado === "apagado" || estado === "iphone"), prender, apagar, renovar, luego: () => { guarda(marca, "no"); setDecidio(true); } };
}
export type Avisos = ReturnType<typeof useAvisos>;

/** Seis números para abrir el mismo puesto en otro aparato. Cambian solos y sirven una vez. */
export function SeisNumeros({ pedir }: { pedir: () => Promise<Clave | null> }) {
  const [c, setC] = useState<Clave | null>(null);
  useEffect(() => {
    let vivo = true, t: ReturnType<typeof setTimeout>;
    const va = async () => { const x = document.visibilityState === "visible" ? await pedir() : null; if (!vivo) return; if (x) setC(x); t = setTimeout(() => void va(), x ? Math.max(5_000, x.vence - Date.now() - 45_000) : 4_000); };
    t = setTimeout(() => void va(), 0); return () => { vivo = false; clearTimeout(t); };
  }, [pedir]);
  return <p className="font-pixel my-3 text-center text-4xl tracking-[0.12em] tabular-nums" aria-live="polite">{c ? `${c.clave.slice(0, 3)} ${c.clave.slice(3)}` : <span className="mi-anillo text-base" />}</p>;
}
const Paso = ({ n, children }: { n: number; children: ReactNode }) => <li className="flex gap-3"><span className="font-pixel mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center bg-[var(--club)] text-sm text-[#050508]">{n}</span><span className="min-w-0 pt-0.5">{children}</span></li>;
const EnIphone = ({ pedir, n }: { pedir: () => Promise<Clave | null>; n: number }) => <><ol className="mt-4 grid gap-3 text-base leading-snug">
  <Paso n={1}>Ábrela en <b>Safari</b> y toca <b>Compartir</b>, el cuadro con la flecha.</Paso><Paso n={2}>Elige <b>Agregar a inicio</b>.</Paso><Paso n={3}>Entra desde ese ícono, toca «Ya juego en otro aparato» y escribe:</Paso></ol><SeisNumeros key={n} pedir={pedir} /></>;

/** Se pregunta una sola vez, donde no estorba. Después vive en «Tú». */
export function Ofrecer({ a, v, pedir }: { a: Avisos; v: Vista; pedir: () => Promise<Clave | null> }) {
  if (!a.ofrece) return null;
  return <section className="mi-entra rounded-2xl border-2 border-[var(--club)] bg-[#0b0b12] p-5 text-left">
    <div className="flex items-center gap-4"><Cara de="Don Rubén" color={v.club.color} className="h-16 w-16" /><h2 className={`${display} text-2xl font-bold leading-tight`}>¿Te buscamos si te necesitan?</h2></div>
    <p className="mt-3 text-base leading-relaxed text-zinc-300">Te llega si alguien te marca, si te esperan en la sala o si Don Rubén pregunta por ti. Pregunta mucho.</p>
    {a.estado === "iphone" ? <EnIphone pedir={pedir} n={v.yo.aparatos} /> : <Tecla className="mt-4 w-full" disabled={a.ocupado} onClick={() => void a.prender()}>Sí, búsquenme</Tecla>}
    <button type="button" onClick={a.luego} className="mt-3 min-h-11 w-full text-base text-zinc-400 underline">Ahorita no</button></section>;
}

/** Lo que escribió Don Rubén mientras no llegabas, como un chat. */
export function MientrasNoEstabas({ v, hora }: { v: Vista; hora: (t: number) => string }) {
  if (!v.buscado.length) return null;
  return <section aria-label="Mensajes de Don Rubén" className="mt-6 flex gap-3"><Cara de="Don Rubén" color={v.club.color} className="h-14 w-14" /><div className="min-w-0 flex-1"><p className="text-sm text-zinc-400">Don Rubén, mientras no estabas</p>
    <ul className="mt-2 grid justify-items-start gap-2">{v.buscado.map((m, i) => <li key={m.hora} className={`mi-entra max-w-full bg-[#f6f3ec] px-4 py-2 text-base leading-snug text-[#0d0d14] ${i ? "rounded-2xl" : "rounded-2xl rounded-tl-none"}`} style={{ animationDelay: `${i * 0.25}s` }}>{m.texto} <span className="ml-1 whitespace-nowrap text-xs text-[#0d0d14]/60">{hora(m.hora)}</span></li>)}</ul></div></section>;
}

/** Los días seguidos en que llegó y entregó su día. */
export function Racha({ dia, racha }: { dia: number; racha: number }) {
  // En una partida de varias semanas se ve la que va corriendo.
  const lunes = Math.floor((dia - 1) / 5) * 5 + 1;
  return <section className={`${tarjeta} p-4`}><div className="flex items-center gap-4"><p className="font-pixel text-4xl tabular-nums" style={{ color: racha ? "var(--club)" : "#c4a882" }}>{racha}</p><p className="min-w-0 flex-1 text-base font-bold leading-snug">{racha ? (racha === 1 ? "Un día sin fallar" : `${racha} días seguidos sin fallar`) : "Hoy se rompió tu racha"}<span className="block text-sm font-normal text-zinc-400">{racha ? "Llegaste y le contaste tu día a Don Rubén." : "Cuenta si llegas y entregas tu reporte."}</span></p></div>
    <div className="mt-3 flex gap-[3px]" aria-hidden="true">{["L", "M", "M", "J", "V"].map((d, i) => { const n = lunes + i; return <span key={i} className={`flex h-8 flex-1 items-center justify-center text-xs font-bold ${n <= dia && n > dia - racha ? "bg-[var(--club)] text-[#050508]" : n <= dia ? "bg-[#c4a882]/25 text-[#c4a882]" : "bg-[#22222e] text-zinc-500"}`}>{d}</span>; })}</div></section>;
}

/** En «Tú»: prender o apagar los avisos, descansar de Don Rubén por hoy y abrir el mismo puesto en otro aparato. */
export function TusAparatos({ a, v, codigo, pedir, hacer, soloEste }: { a: Avisos; v: Vista; codigo: string; pedir: () => Promise<Clave | null>; hacer: (x: Accion) => Promise<boolean>; soloEste: () => Promise<boolean> }) {
  // Se cierran solos cuando ya entró el otro aparato.
  const [abre, setAbre] = useState(0), [calla, setCalla] = useState<boolean | null>(null), n = v.yo.aparatos;
  return <>
    <section className={`${tarjeta} p-5`}><Rotulo>Que te encuentren</Rotulo>
      <div className="mt-2 flex items-start gap-3"><Icono de="campana" no={a.estado !== "prendido"} className={`mt-0.5 h-7 w-7 ${a.estado === "prendido" ? "text-[#00f2ff]" : "text-zinc-400"}`} /><p className="min-w-0 flex-1 text-base leading-relaxed text-zinc-300">{{
        viendo: "Revisando este aparato…", prendido: `Los avisos llegan a este aparato ${v.ritmo === "real" ? "un rato antes de abrir y mientras dura el día" : "mientras el día está abierto"}.`, apagado: "Aquí no te llegan avisos: nadie te encuentra si cierras la página.",
        negado: "Tu navegador los tiene bloqueados para esta página. Se cambia en el candado de la barra de arriba, en Notificaciones.", iphone: "En iPhone llegan si la agregas a tu pantalla de inicio.", no: "Este navegador no puede recibir avisos. Ábrela en Chrome o en Safari.",
      }[a.estado]}</p></div>
      {a.estado === "iphone" && <EnIphone pedir={pedir} n={n} />}
      {a.estado === "apagado" && <Tecla className="mt-4 w-full" disabled={a.ocupado} onClick={() => void a.prender()}>Prender avisos</Tecla>}
      {a.estado === "prendido" && <button type="button" disabled={a.ocupado} onClick={() => void a.apagar()} className="mt-2 min-h-11 text-sm text-zinc-400 underline">Apagarlos aquí</button>}
      <label className="mt-4 flex gap-3 border-t border-white/10 pt-4 text-base leading-snug"><input type="checkbox" checked={calla ?? v.yo.calla} onChange={(x) => { const si = x.target.checked; setCalla(si); void hacer({ a: "calla", si }).then(() => setCalla(null)); }} className="mt-1 h-5 w-5 shrink-0 accent-[#00f2ff]" /><span>Hoy, que Don Rubén no me escriba<span className="block text-sm text-zinc-400">No te cuesta nada. Mañana vuelve.</span></span></label></section>
    <section className={`${tarjeta} p-5`}><Rotulo>En la compu o la tableta</Rotulo><div className="mt-2 flex items-start gap-3"><Icono de="compu" className="mt-0.5 h-7 w-7 text-zinc-400" /><p className="min-w-0 flex-1 text-base leading-relaxed text-zinc-300">Tu mismo puesto en pantalla grande, para trabajar mientras hablas.</p></div>
      {abre === n ? <div className="mi-entra mt-4 text-base leading-relaxed"><p>Ahí abre <b className="break-all">{typeof location === "undefined" ? "" : location.host}/academia/semana/{codigo}</b>, toca «Ya juego en otro aparato» y escribe:</p><SeisNumeros pedir={pedir} /><p className="text-center text-sm text-zinc-400">No se los pases a nadie: entran como si fueran tú.</p></div>
        : <button type="button" onClick={() => setAbre(n)} className="mi-press mt-4 min-h-12 w-full rounded-xl border-2 border-white/20 px-4 text-base font-bold">Ver mis seis números</button>}
      {n > 1 && <p className="mt-4 border-t border-white/10 pt-3 text-sm text-zinc-400">Estás en {n} aparatos. <button type="button" onClick={() => void soloEste().then((x) => { if (x) void a.renovar(); })} className="min-h-11 px-1 underline">Cerrar los demás</button></p>}</section>
  </>;
}

/** Al entrar por primera vez en un aparato: si ya tenía puesto en otro, con seis números se pasa aquí. */
export function YaJuego({ entrar, abierto = false }: { entrar: (clave: string) => Promise<boolean>; abierto?: boolean }) {
  const [abre, setAbre] = useState(abierto), [c, setC] = useState("");
  if (!abre) return <button type="button" onClick={() => setAbre(true)} className="mt-6 min-h-12 w-full text-base text-zinc-300 underline">Ya juego en otro aparato</button>;
  return <form className={`${tarjeta} mi-entra mt-6 p-5`} onSubmit={(x) => { x.preventDefault(); void entrar(c).then((si) => { if (!si) setC(""); }); }}>
    <h2 className={`${display} text-xl font-bold`}>Ya juego en otro aparato</h2><p className="mt-1 text-base leading-relaxed text-zinc-300">Allá entra a «Tú» y toca «Ver mis seis números».</p>
    <div className="mt-4 flex gap-2"><input value={c} onChange={(x) => setC(x.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" aria-label="Los seis números" className={`${campo} min-w-0 flex-1 text-center font-pixel text-xl tracking-widest`} /><Tecla type="submit" disabled={c.length !== 6}>Entrar</Tecla></div></form>;
}
