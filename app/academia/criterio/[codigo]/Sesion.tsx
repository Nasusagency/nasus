"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Escena from "@/app/_ui/Escena";
import Cara from "@/app/academia/_ui/Cara";
import Imprimir from "@/app/academia/_ui/Imprimir";
import { Rotulo, Tecla, campo, display } from "@/app/academia/_ui/Piezas";
import { CRITERIO, GUARDA_DIAS } from "@/lib/academia/niveles";
import { LARGO } from "@/lib/criterio/comun";
import type { Puerta, Vista } from "@/lib/criterio/sesion";
import HojaCriterio from "../_ui/HojaCriterio";
import { Texto, lista, mmss, useReloj, type Mandar } from "../_ui/Piezas";
import { Ajustes, Correo, Nuevos, Otra, PlanDe } from "./Cambia";
import { Debate } from "./Debate";
import { Decidir, Expediente, Llamadas, Papeles, Sabes, type Paso } from "./Decide";
import { Cree, Mil, ParaElGrupo, Piensa, ProblemaNuevo } from "./Futuros";

type Resp = { version?: number; vista?: Vista; puerta?: Puerta; error?: string; igual?: true };
/** En qué pasos se decide algo: ahí el expediente va a la mano. */
const CON_EXPEDIENTE = ["sabes", "llamadas", "decide", "debate", "otra", "ajustes", "plan", "correo"];
/** Lo que se puede corregir mientras siga abierto el momento. */
const CORRIGE: Record<string, readonly (readonly [paso: string, nombre: string])[]> = {
  decide: [["decide", "Corregir mi decisión"]], debate: [["debate", "Cambiar lo que anoté"]], cambia: [["otra", "Corregir mi decisión"], ["ajustes", "Corregir lo demás que decidí"], ["plan", "Corregir mi plan"], ["correo", "Corregir mi correo"]], futuros: [["mil", "Ver otra vez los mil futuros"], ["piensa", "Corregir lo que pienso"], ["nuevo", "Corregir el problema nuevo"]],
};
/** Quién ve qué, dicho antes de escribir el nombre. */
const QUIEN_VE = [["Quien modera", "Todo lo que escribas aquí."], ["El grupo", "Qué escoges, qué pesó más y cómo te fue en los mil futuros. También lee tu correo, sin tu nombre."], ["Tú", "Todo lo tuyo, en una hoja, al terminar."]] as const;

function Entrada({ p, entrar, ocupado }: { p: Puerta; entrar: (x: Record<string, unknown>) => void; ocupado: boolean }) {
  const [nombre, setNombre] = useState("");
  return <main className="mx-auto grid min-h-dvh max-w-6xl content-center gap-10 px-5 py-10 lg:grid-cols-2 lg:gap-16"><div><Rotulo>{CRITERIO}</Rotulo><h1 className={`${display} mt-2 text-balance text-4xl font-bold leading-none sm:text-6xl`}>{p.portada.titulo}</h1><p className="mt-4 max-w-md text-lg leading-relaxed text-zinc-300">{p.portada.linea}</p><Escena dibujo={p.portada.dibujo} className="mt-8 aspect-[16/9] rounded-2xl" /><p className="mt-3 text-base text-zinc-400">{p.portada.real ? "Es un caso real, sin los nombres de verdad." : "Es un caso inventado: ni la empresa ni las personas existen."}</p></div>
    <div className="self-center">{p.sueltos.length > 0 && <div className="mb-8"><p className="text-xl font-bold">¿Ya estabas dentro?</p><div className="mt-3 flex flex-wrap gap-3">{p.sueltos.map((s) => <Tecla key={s.id} tono="noche" disabled={ocupado} onClick={() => entrar({ id: s.id })}>Soy {s.nombre}</Tecla>)}</div></div>}
      {p.abierta ? <form onSubmit={(e) => { e.preventDefault(); entrar({ nombre }); }}><label className="block text-xl font-bold">Tu nombre o un apodo<input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={LARGO.nombre} autoComplete="off" required className={`${campo} mt-3 text-lg font-normal`} /></label><Tecla type="submit" disabled={ocupado} className="mt-4 w-full">Entrar</Tecla></form> : <p className="text-lg leading-relaxed">{p.sueltos.length ? "Nadie más puede entrar: la sesión ya va a la mitad." : "Esta sesión ya va a la mitad o ya está llena."}</p>}
      <h2 className="mt-10 text-lg font-bold">Quién ve qué</h2><dl className="mt-2 divide-y divide-white/10 border-y border-white/10">{QUIEN_VE.map(([q, d]) => <div key={q} className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5 text-base leading-snug"><dt className="text-[#c4a882]">{q}</dt><dd className="text-zinc-300">{d}</dd></div>)}</dl>
      <p className="mt-3 text-base leading-relaxed text-zinc-400">Por ahora es solo para mayores de edad. No te pedimos correo ni teléfono, y todo se borra {GUARDA_DIAS} días después de la última vez que se use.</p></div></main>;
}

/** Ya hizo lo suyo: quién falta y, mientras, qué puede corregir. */
function Espera({ v, corregir }: { v: Vista; corregir: (paso: string) => void }) {
  const faltan = v.gente.filter((g) => !g.listo && g.id !== v.yo.id).map((g) => g.nombre), sala = v.momento === "sala", solo = v.gente.length === 1;
  const titulo = sala ? `Ya estás dentro, ${v.yo.nombre}` : solo || !faltan.length ? "Listo. Sigue quien modera" : `Listo. ${faltan.length > 1 ? "Faltan" : "Falta"} ${lista(faltan)}`;
  return <div><h1 className={`${display} text-balance text-3xl font-bold leading-tight sm:text-5xl`}>{titulo}</h1><p className="mt-4 max-w-2xl text-lg leading-relaxed text-zinc-300">{sala ? "Empieza cuando quien modera lo abra. Deja esta página abierta." : v.momento === "decide" ? "Todavía no cuentes qué escogiste: eso viene en un momento." : v.momento === "debate" ? "Sigan platicando: aquí no hay nada más que hacer." : "En cuanto se abra lo que sigue, aparece solo."}</p>
    <ul className="mt-10 flex flex-wrap gap-5">{v.gente.map((g) => <li key={g.id} className="w-24 text-center"><Cara jugador={g.nombre} color="#00f2ff" className={`h-24 w-24 border-4 ${sala || g.listo ? "border-[#00f2ff]" : "border-white/15"}`} /><p className="mt-2 truncate text-base font-bold">{g.id === v.yo.id ? "Tú" : g.nombre}</p>{!sala && <p className={`text-sm ${g.listo ? "text-[#00f2ff]" : "text-zinc-400"}`}>{g.listo ? "Listo" : "En eso"}</p>}</li>)}</ul>
    {CORRIGE[v.momento] && <div className="mt-10 flex flex-col items-start gap-1">{CORRIGE[v.momento].map(([k, t]) => <Texto key={k} onClick={() => corregir(k)}>{t}</Texto>)}</div>}</div>;
}

/** En qué momento va el grupo y cuánto falta, según el tiempo sugerido. */
function Cabecera({ v, desfase, abrir }: { v: Vista; desfase: number; abrir?: () => void }) {
  const ahora = useReloj(), t = ahora ? ahora + desfase : v.ahora, i = v.momentos.findIndex((m) => m.id === v.momento), quedan = Math.ceil((v.desde + v.minutos * 60_000 - t) / 60_000), ultimo = v.ultimo !== null && v.ultimo > t ? v.ultimo - t : 0;
  return <header className="sticky top-0 z-20 border-b border-white/10 bg-[#050508] print:hidden"><div className="mx-auto flex max-w-7xl items-center gap-4 px-5 py-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline gap-x-3"><p className={`${display} text-lg font-bold leading-tight sm:text-xl`}>{v.momentos[i].nombre}</p>{v.momento !== "sala" && v.momento !== "cierre" && !ultimo && quedan > 0 && <p className="text-sm text-zinc-400">{quedan === 1 ? "queda 1 min" : `quedan ${quedan} min`}</p>}</div><ol aria-label={`Paso ${i + 1} de ${v.momentos.length}`} className="mt-2 flex gap-1">{v.momentos.map((m, k) => <li key={m.id} className={`h-1.5 flex-1 ${k < i ? "bg-[#c4a882]" : k === i ? "bg-[#00f2ff]" : "bg-white/15"}`}><span className="sr-only">{m.nombre}</span></li>)}</ol></div>{abrir && <button type="button" onClick={abrir} className="mi-press min-h-11 shrink-0 rounded-xl border-2 border-white/20 px-4 text-base font-bold lg:hidden">Expediente</button>}</div>
    {ultimo > 0 && <p role="status" className="mi-entra bg-[#c4a882] px-5 py-2 text-center text-base font-bold text-[#0d0d14]">Último minuto <span aria-hidden="true" className="ml-2 tabular-nums">{mmss(ultimo)}</span></p>}</header>;
}

export default function Sesion({ codigo }: { codigo: string }) {
  const url = `/api/academia/criterio/${codigo}`, [r, setR] = useState<Resp | null>(null), [desfase, setDesfase] = useState(0), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false), [corrige, setCorrige] = useState<{ momento: string; paso: string } | null>(null), [abierto, setAbierto] = useState(false), version = useRef(0), vuelo = useRef(0), caja = useRef<HTMLDialogElement>(null);
  const llega = useCallback((j: Resp) => {
    if (j.igual) return;
    // Lo que salió antes y llegó después no pisa lo nuevo.
    if (j.version) { if (j.version < version.current) return; version.current = j.version; } else version.current = 0;
    if (j.vista) setDesfase(j.vista.ahora - Date.now());
    setR(j);
  }, []);
  const pedir = useCallback(async () => {
    if (vuelo.current) return;
    try { const x = await fetch(`${url}${version.current ? `?v=${version.current}` : ""}`, { cache: "no-store", signal: AbortSignal.timeout(12_000) }), j = await x.json() as Resp; if (!vuelo.current) { if (j.vista || j.puerta || j.igual) llega(j); else setR((y) => (y?.vista ? y : j)); } } catch { setR((y) => y ?? { error: "No hay conexión. En cuanto regrese, sigue solo." }); }
  }, [url, llega]);
  useEffect(() => {
    const t0 = setTimeout(() => void pedir(), 0), ve = () => { if (document.visibilityState === "visible") void pedir(); }, t = setInterval(ve, 4_000);
    document.addEventListener("visibilitychange", ve); return () => { clearTimeout(t0); clearInterval(t); document.removeEventListener("visibilitychange", ve); };
  }, [pedir]);
  const mandar: Mandar = useCallback(async (b) => {
    vuelo.current++; setOcupado(true); setError("");
    try { const x = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b), signal: AbortSignal.timeout(15_000) }), j = await x.json() as Resp; if (j.vista || j.puerta) llega(j); if (j.error) setError(j.error); return x.ok; } catch { setError("No se mandó. Revisa tu conexión e intenta otra vez."); return false; } finally { vuelo.current--; setOcupado(false); }
  }, [url, llega]);
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(""), 7_000); return () => clearTimeout(t); }, [error]);

  const v = r?.vista, paso = v ? (corrige?.momento === v.momento && v.paso === "listo" ? corrige.paso : v.paso) : "", corrigiendo = !!v && paso !== v.paso;
  // Cada pantalla nueva se lee desde arriba.
  useEffect(() => { if (paso) scrollTo({ top: 0, behavior: "instant" }); }, [paso, v?.momento]);
  useEffect(() => { const d = caja.current; if (!d) return; if (abierto && !d.open) d.showModal(); if (!abierto && d.open) d.close(); }, [abierto]);

  const marco = (x: ReactNode) => <div className="min-h-dvh bg-[#050508] text-[#f6f3ec] print:bg-white">{ocupado && <div role="progressbar" aria-label="Enviando" className="fixed inset-x-0 top-0 z-50 h-1 animate-pulse bg-[#00f2ff] print:hidden" />}{x}{error && <p role="alert" className="mi-entra fixed inset-x-4 bottom-24 z-50 mx-auto max-w-lg rounded-xl border-2 border-[#c4a882] bg-[#12121b] p-4 text-base font-bold sm:bottom-6">{error}</p>}</div>;
  if (!r) return marco(<p className="p-16 text-center"><span className="mi-anillo" /><span className="sr-only">Cargando</span></p>);
  if (r.puerta) return marco(<Entrada p={r.puerta} ocupado={ocupado} entrar={(x) => void mandar({ a: "entrar", ...x })} />);
  if (!v) return marco(<p className="p-16 text-center text-lg">{r.error ?? "Esa sesión no existe o ya se borró."}</p>);

  const de: Paso = { v, mandar, guarda: `nasus_criterio_${codigo}_${v.yo.id}_${paso}`, ...(corrigiendo ? { volver: () => setCorrige(null) } : {}) }, k = `${v.momento}-${paso}-${corrigiendo}`, con = CON_EXPEDIENTE.includes(paso);
  const pantalla = { papeles: () => <Papeles {...de} />, sabes: () => <Sabes {...de} />, llamadas: () => <Llamadas {...de} />, decide: () => <Decidir {...de} />, debate: () => <Debate {...de} />, nuevos: () => <Nuevos {...de} />, otra: () => <Otra {...de} />, ajustes: () => <Ajustes {...de} />, plan: () => <PlanDe {...de} />, correo: () => <Correo {...de} />, cree: () => <Cree {...de} />, mil: () => <Mil {...de} url={url} />, piensa: () => <Piensa {...de} />, nuevo: () => <ProblemaNuevo {...de} />, hoja: () => <><HojaCriterio h={v.hoja!} yo /><div className="mt-10 print:hidden"><Imprimir /></div></> }[paso];
  return marco(<><Cabecera v={v} desfase={desfase} abrir={con ? () => setAbierto(true) : undefined} />
    <div className={`mx-auto grid max-w-7xl gap-12 px-5 pb-16 pt-8 sm:pt-12 print:block print:p-0 ${con ? "lg:grid-cols-[minmax(0,1fr)_24rem]" : ""}`}><main key={k} className={`min-w-0 ${con || paso === "papeles" || paso === "nuevos" ? "" : "mx-auto w-full max-w-5xl"}`}>{v.momento === "futuros" && paso !== "cree" && v.futuros?.mil && <ParaElGrupo mil={v.futuros.mil} yo={v.yo.id} una={v.gente.length === 1} abierto={paso === "mil"} />}{pantalla ? pantalla() : <Espera v={v} corregir={(p) => setCorrige({ momento: v.momento, paso: p })} />}</main>
      {con && <aside aria-label="Expediente" className="hidden lg:block"><div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto border-l border-white/10 pl-6 pr-1"><Expediente v={v} /></div></aside>}</div>
    {con && <dialog ref={caja} aria-label="Expediente" onClose={() => setAbierto(false)} className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-[#050508] px-5 pb-10 text-[#f6f3ec] backdrop:bg-black/70 lg:hidden"><div className="sticky top-0 z-10 -mx-5 flex items-center justify-between border-b border-white/10 bg-[#050508] px-5 py-3"><p className={`${display} text-xl font-bold`}>Expediente</p><button type="button" onClick={() => setAbierto(false)} className="min-h-11 text-base font-bold text-[#00f2ff]">Cerrar</button></div><div className="pt-6">{abierto && <Expediente v={v} />}</div></dialog>}</>);
}
