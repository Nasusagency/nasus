"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { NOMBRE_FRENO, compararPareado, pesos, type Decision, type Persona, type Voto } from "@/lib/simulador/core";
import type { Resultado } from "@/lib/simulador/motor";
import { ETAPAS, type Etapa, type Perfil, type Sugerencia } from "@/lib/asistente/perfil";
import { trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import Multitud, { type MandoMultitud } from "./Multitud";
import { leerFlujo } from "./leer";

type Campos = { producto: string; precio: string; para: string; detalle: string };
const VACIO: Campos = { producto: "", precio: "", para: "", detalle: "" };
const EJEMPLOS: Array<[string, Campos]> = [
  ["Frutería", { ...VACIO, producto: "Frutería a domicilio", detalle: "Vendo cajas de fruta de 5 kg para la semana. Compro en el mercado de abastos y entrego los martes.", precio: "280" }],
  ["Dentista", { ...VACIO, producto: "Consultorio dental", detalle: "Limpiezas, resinas y ortodoncia. Atiendo con cita de lunes a sábado.", precio: "600" }],
  ["Ropa", { ...VACIO, producto: "Ropa para mujer por Instagram", detalle: "Vestidos y blusas por talla. Envío a todo México y a veces aparto con anticipo.", precio: "450" }],
  ["Una idea", { ...VACIO, producto: "Clases de inglés por WhatsApp", detalle: "15 minutos al día con maestra, para adultos que trabajan.", precio: "450" }],
];
const GRUPO: Record<Decision, number> = { compra: 0, tal_vez: 1, no: 2, a: 0, ninguna: 1, b: 2 };
const display = "font-[family-name:var(--font-display)]";
const campo = "w-full rounded-lg border border-white/15 bg-white/[.04] px-3 py-3 text-base text-[#f6f3ec] placeholder:text-zinc-500 focus:border-[#00f2ff] focus:outline-none";
const cuerpoDe = (c: Campos) => ({ producto: c.producto, precio: c.precio, para: c.para, detalle: c.detalle });
const titulo = (c: Campos) => `${c.producto}${c.precio ? ` $${c.precio}` : ""}`;
const recorte = (v: number) => (v >= 100 ? Math.round(v / 5) * 5 : Math.round(v));

export interface ProductoOpcion { nombre: string; precio: number | null }
/** Lo que queda al terminar en /asistente. `resultado` es null si ya no había simulaciones gratis: el perfil sale igual. */
export interface FinPublico { perfil: Perfil | null; plan: Sugerencia | null; codigo: string | null; resultado: Resultado | null; precio: number | null }
export interface ModoTablero { token: string; productos: ProductoOpcion[]; restantes: number }

type Corrida = { campos: Campos; b: Campos | null; personas: Persona[]; votos: Array<Voto | null>; resultado: Resultado; codigo: string | null; semilla: string };

/** El simulador completo: la idea, la multitud decidiendo y el resultado. Lo usan la página pública y el tablero. */
export default function Simulador({ gente, tablero, encabezado, alFinal, alCambiar }: { gente: Persona[]; tablero?: ModoTablero; encabezado?: ReactNode; alFinal?: (f: FinPublico) => ReactNode; alCambiar?: (f: FinPublico | null) => void }) {
  const [campos, setCampos] = useState<Campos>(VACIO);
  const [conB, setConB] = useState(false);
  const [b, setB] = useState<Campos>(VACIO);
  const [mas, setMas] = useState(false);
  const [estado, setEstado] = useState<"inicio" | "corriendo" | "fin">("inicio");
  const [paso, setPaso] = useState("");
  const [cuenta, setCuenta] = useState([0, 0, 0]);
  const [error, setError] = useState("");
  const [corrida, setCorrida] = useState<Corrida | null>(null);
  const [anterior, setAnterior] = useState<Corrida | null>(null);
  const [restantes, setRestantes] = useState(tablero?.restantes ?? 0);
  const [etapa, setEtapa] = useState<Etapa>("vendo");
  const [sinCupo, setSinCupo] = useState<FinPublico | null>(null);
  const router = useRouter();
  const mando = useRef<MandoMultitud>(null);
  const control = useRef<AbortController | null>(null);
  const escena = useRef<HTMLDivElement>(null);
  const final = useRef<HTMLDivElement>(null);
  const n = tablero ? 200 : 100;
  const comparando = estado === "inicio" ? conB : !!corrida?.b || (estado === "corriendo" && conB);
  const nombres = comparando ? ["Eligen A", "Ninguna", "Eligen B"] : ["Lo compran", "Tal vez", "No"];

  useEffect(() => () => control.current?.abort(), []);

  async function correr(c: Campos, otra: Campos | null, base: Corrida | null) {
    control.current?.abort();
    const ac = new AbortController();
    control.current = ac;
    const votos: Array<Voto | null> = Array(n).fill(null);
    setError(""); setEstado("corriendo"); setPaso("Buscando a tu público…"); setCuenta([0, 0, 0]); setAnterior(base); setSinCupo(null);
    if (!base) { setCorrida(null); alCambiar?.(null); }
    if (!tablero) trackAsistentePaso("simulador_inicio");
    escena.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    const cont = [0, 0, 0];
    let personas: Persona[] = [];
    await leerFlujo(tablero ? `/api/asistente/${tablero.token}/simulador` : "/api/simulador",
      { ...(tablero ? { a: cuerpoDe(c), b: otra ? cuerpoDe(otra) : null } : { ...cuerpoDe(c), etapa }), semilla: base?.semilla, anterior: base?.codigo },
      (r) => {
        if (ac.signal.aborted) return;
        if (r.t === "publico") { personas = r.personas; mando.current?.poner(r.personas, !!otra); setPaso(`${r.personas.length} personas viendo «${r.nombre}»`); }
        else if (r.t === "voto") {
          const v: Voto = { d: r.d, pienso: r.m, freno: r.f }, g = GRUPO[r.d];
          votos[r.i] = v; cont[g]++; setCuenta([...cont]);
          mando.current?.decidir(r.i, g, v);
        } else if (r.t === "resumiendo") setPaso("Juntando lo que dijeron…");
        else if (r.t === "sin_simulacion") {
          const f: FinPublico = { perfil: r.perfil, plan: r.plan, codigo: null, resultado: null, precio: null };
          setEstado("fin"); setAnterior(null);
          // Al cambiar el precio ya hay un resultado en pantalla: se queda, solo se avisa.
          if (base) { setCorrida(base); setError("Ya usaste tus simulaciones gratis de hoy. Con tu asistente tienes más."); return; }
          setSinCupo(f); alCambiar?.(f);
          setTimeout(() => final.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 200);
        }
        else if (r.t === "error") { setError(r.mensaje); setEstado(base ? "fin" : "inicio"); if (base) setCorrida(base); }
        else {
          setCorrida({ campos: c, b: otra, personas, votos, resultado: r.resultado, codigo: r.codigo, semilla: r.semilla });
          alCambiar?.({ perfil: r.resultado.perfil ?? null, plan: r.resultado.plan ?? null, codigo: r.codigo, resultado: r.resultado, precio: Number(c.precio.replace(/,/g, "")) || null });
          setEstado("fin"); setRestantes((x) => Math.max(0, x - 1));
          if (tablero) router.refresh(); else trackAsistentePaso("simulador_fin");
          setTimeout(() => final.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 900);
        }
      }, ac.signal);
  }

  const enviar = (e: FormEvent) => { e.preventDefault(); if (campos.producto.trim().length < 3) return setError(tablero ? "Escribe qué vendes o quieres vender." : "Cuéntame de qué es tu negocio o tu idea."); void correr(campos, tablero && conB ? b : null, null); };
  const otroPrecio = (precio: number) => { if (!corrida) return; const c = { ...corrida.campos, precio: String(precio) }; setCampos(c); void correr(c, null, corrida); };
  const nueva = () => { control.current?.abort(); setEstado("inicio"); setCorrida(null); setAnterior(null); setSinCupo(null); alCambiar?.(null); setCampos(VACIO); setB(VACIO); setError(""); mando.current?.poner(gente); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const total = cuenta[0] + cuenta[1] + cuenta[2];

  return <div className={tablero ? "" : "flex flex-1 flex-col"}>
    <style>{ESTILO}</style>
    {estado === "inicio" && encabezado}

    {estado === "inicio" && !tablero ? (
      <form onSubmit={enviar} className="sim-sube relative z-10 mx-auto w-full max-w-2xl px-5">
        <div className="sim-marco rounded-2xl p-[1px]"><div className="space-y-3 rounded-2xl bg-[#0b0b12] p-4 sm:p-5">
          <label className="block"><span className="mb-1 block text-xs text-zinc-400">Tu negocio o idea</span>
            <input value={campos.producto} onChange={(e) => setCampos((c) => ({ ...c, producto: e.target.value }))} maxLength={160} required autoComplete="off" placeholder="Frutería a domicilio" className={campo} /></label>
          <label className="block"><span className="mb-1 block text-xs text-zinc-400">Cuéntame cómo funciona: qué vendes, a quién y cómo trabajas</span>
            <textarea value={campos.detalle} onChange={(e) => setCampos((c) => ({ ...c, detalle: e.target.value }))} maxLength={600} rows={4} placeholder="Vendo cajas de fruta de 5 kg. Compro en el mercado de abastos y entrego los martes." className={`${campo} resize-none`} /></label>
          <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
            <label className="block"><span className="mb-1 block text-xs text-zinc-400">¿En cuánto lo vendes?</span><span className="relative block"><span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
              <input value={campos.precio} onChange={(e) => setCampos((c) => ({ ...c, precio: e.target.value.replace(/[^\d.,]/g, "") }))} inputMode="decimal" maxLength={12} placeholder="Opcional" className={`${campo} pl-7`} /></span></label>
            <fieldset><legend className="mb-1 text-xs text-zinc-400">¿En qué vas?</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{(Object.keys(ETAPAS) as Etapa[]).map((e) => <label key={e} className={`mi-press grid min-h-12 cursor-pointer place-items-center rounded-lg border px-1 text-center text-xs leading-tight transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#00f2ff] ${etapa === e ? "border-[#00f2ff] bg-[#00f2ff]/10 text-[#f6f3ec]" : "border-white/15 text-zinc-300 hover:border-white/40"}`}>
                <input type="radio" name="etapa" value={e} checked={etapa === e} onChange={() => setEtapa(e)} className="sr-only" />{ETAPAS[e]}</label>)}</div></fieldset>
          </div>
          <button className="mi-cta mi-press flex w-full items-center justify-center gap-2 rounded-lg bg-[#00f2ff] px-6 py-3.5 text-base font-bold text-[#050508] [--mi-brillo:rgba(255,255,255,.55)]">Ver si me comprarían <span aria-hidden="true" className="mi-flecha">→</span></button>
        </div></div>
        {error && <p role="alert" className="mt-3 text-center text-sm text-[#ffb4a8]">{error}</p>}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs"><span className="text-zinc-500">Ejemplos:</span>
          {EJEMPLOS.map(([nombre, c]) => <button key={nombre} type="button" onClick={() => { setCampos(c); setEtapa(nombre === "Una idea" ? "idea" : "vendo"); setError(""); }} className="mi-press min-h-9 rounded-full border border-white/15 px-3 text-zinc-300 transition hover:border-[#c4a882] hover:text-white">{nombre}</button>)}
        </div>
      </form>
    ) : estado === "inicio" ? (
      <form onSubmit={enviar} className="sim-sube relative z-10 w-full">
        <div className="sim-marco rounded-2xl p-[1px]"><div className="space-y-2 rounded-2xl bg-[#0b0b12] p-3 sm:p-4">
          {conB && <p className="font-pixel text-xs text-[#00f2ff]">A</p>}
          <div className="grid gap-2 sm:grid-cols-[1fr_9rem_auto]">
            <label className="block"><span className="sr-only">¿Qué vendes o quieres vender?</span>
              <input value={campos.producto} onChange={(e) => {
                const v = e.target.value, p = tablero?.productos.find((x) => x.nombre === v);
                setCampos((c) => ({ ...c, producto: v, ...(p?.precio ? { precio: String(p.precio) } : {}) }));
              }} list={tablero ? "sim-productos" : undefined} maxLength={160} required autoComplete="off" enterKeyHint="go" placeholder="¿Qué vendes o quieres vender?" className={campo} /></label>
            <label className="relative block"><span className="sr-only">Precio en pesos (opcional)</span><span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
              <input value={campos.precio} onChange={(e) => setCampos((c) => ({ ...c, precio: e.target.value.replace(/[^\d.,]/g, "") }))} inputMode="decimal" maxLength={12} placeholder="Precio" className={`${campo} pl-7`} /></label>
            {!conB && <button className="mi-cta mi-press flex items-center justify-center gap-2 rounded-lg bg-[#00f2ff] px-6 py-3 text-base font-bold text-[#050508] [--mi-brillo:rgba(255,255,255,.55)]">Simular <span aria-hidden="true" className="mi-flecha">→</span></button>}
          </div>
          {tablero && <datalist id="sim-productos">{tablero.productos.map((p) => <option key={p.nombre} value={p.nombre} />)}</datalist>}
          {conB && <>
            <p className="font-pixel pt-1 text-xs text-[#c4a882]">B</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
              <input aria-label="Versión B: qué vendes" value={b.producto} onChange={(e) => setB((c) => ({ ...c, producto: e.target.value }))} maxLength={160} required placeholder="La otra versión: otro texto u otro producto" className={campo} />
              <label className="relative block"><span className="sr-only">Precio de B</span><span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
                <input value={b.precio} onChange={(e) => setB((c) => ({ ...c, precio: e.target.value.replace(/[^\d.,]/g, "") }))} inputMode="decimal" maxLength={12} placeholder="Precio" className={`${campo} pl-7`} /></label>
            </div>
          </>}
          {mas && <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="¿Para quién es?" value={campos.para} onChange={(e) => setCampos((c) => ({ ...c, para: e.target.value }))} maxLength={160} placeholder="¿Para quién? Ej. mamás jóvenes en ciudad" className={campo} />
            <input aria-label="Detalles" value={campos.detalle} onChange={(e) => setCampos((c) => ({ ...c, detalle: e.target.value }))} maxLength={600} placeholder="Detalles: qué incluye, envío, garantía…" className={campo} />
          </div>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
            <button type="button" onClick={() => setMas((x) => !x)} aria-expanded={mas} className="min-h-9 underline underline-offset-4 hover:text-white">{mas ? "Menos detalles" : "+ Para quién y detalles"}</button>
            {tablero && <button type="button" onClick={() => { setConB((x) => !x); if (!b.producto) setB({ ...VACIO, producto: campos.producto }); }} aria-pressed={conB} className="min-h-9 underline underline-offset-4 hover:text-white">{conB ? "Quitar versión B" : "+ Comparar con otra versión"}</button>}
            {tablero && <span className="ml-auto">Te quedan {restantes} este mes</span>}
          </div>
          {conB && <button className="mi-cta mi-press flex w-full items-center justify-center gap-2 rounded-lg bg-[#00f2ff] px-6 py-3 text-base font-bold text-[#050508]">Comparar A y B <span aria-hidden="true" className="mi-flecha">→</span></button>}
        </div></div>
        {error && <p role="alert" className="mt-3 text-sm text-[#ffb4a8]">{error}</p>}
      </form>
    ) : sinCupo ? null : (
      <div className={`sim-sube w-full ${tablero ? "" : "mx-auto max-w-5xl px-5 pt-2"}`}>
        {comparando ? <p className="text-center text-sm text-zinc-400"><b className="text-[#00f2ff]">A</b> {titulo(corrida && estado === "fin" ? corrida.campos : campos)} <span className="px-1">contra</span> <b className="text-[#c4a882]">B</b> {titulo((estado === "fin" ? corrida?.b : null) ?? b)}</p> : <p className="flex justify-center gap-2 text-sm text-zinc-400"><span className="truncate text-[#f6f3ec]">{(corrida && estado === "fin" ? corrida.campos : campos).producto}</span>{campos.precio && <span className="shrink-0">${campos.precio}</span>}</p>}
        <div className="mt-2 grid grid-cols-3 text-center" aria-hidden="true">
          {cuenta.map((c, i) => <div key={i}>
            <p className={`font-pixel text-4xl tabular-nums sm:text-6xl ${(comparando ? ["text-[#00f2ff]", "text-zinc-500", "text-[#c4a882]"] : ["text-[#00f2ff]", "text-[#c4a882]", "text-zinc-500"])[i]}`}>{c}</p>
            <p className="mt-1 text-[11px] uppercase tracking-widest text-zinc-400">{nombres[i]}</p>
          </div>)}
        </div>
      </div>
    )}

    <div ref={escena} className={`relative ${sinCupo ? "hidden" : ""} ${tablero ? "mt-4" : estado === "inicio" ? "mt-2 min-h-[240px] flex-1" : "mt-3"}`}>
      <Multitud inicial={gente} mando={mando} className={tablero ? "h-[300px] sm:h-[340px]" : estado === "inicio" ? "h-full min-h-[240px]" : "h-[46vh] min-h-[300px] sm:h-[54vh]"} />
      <div aria-hidden="true" className="h-px w-full bg-gradient-to-r from-transparent via-[#c4a882]/60 to-transparent" />
      {estado === "corriendo" && <div className="mx-auto mt-3 max-w-md px-5" role="status" aria-live="polite">
        <div className="h-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-[#00f2ff] transition-[width] duration-300" style={{ width: `${Math.max(4, (total / n) * 100)}%` }} /></div>
        <p className="mt-2 text-center text-xs text-zinc-400">{paso}</p>
      </div>}
    </div>

    {estado === "fin" && corrida && <div ref={final} className={`scroll-mt-4 ${tablero ? "mt-6" : "mx-auto w-full max-w-5xl px-5 pb-16 pt-8"}`}>
      {error && <p role="alert" className="mb-4 text-sm text-[#ffb4a8]">{error}</p>}
      <Final c={corrida} anterior={anterior} onPrecio={otroPrecio} onNueva={nueva}>
        {alFinal?.({ perfil: corrida.resultado.perfil ?? null, plan: corrida.resultado.plan ?? null, codigo: corrida.codigo, resultado: corrida.resultado, precio: Number(corrida.campos.precio.replace(/,/g, "")) || null })}
      </Final>
    </div>}
    {estado === "fin" && sinCupo && <div ref={final} className="mx-auto w-full max-w-5xl scroll-mt-4 px-5 pb-16 pt-8">
      <p className="mb-5 rounded-2xl border border-white/10 p-4 text-sm text-zinc-300">Las simulaciones gratis de hoy ya se acabaron. Con lo que me contaste, esto es lo que tu asistente lleva por ti.</p>
      {alFinal?.(sinCupo)}
      <button type="button" onClick={nueva} className="mi-press mt-6 min-h-11 rounded-lg border border-white/20 px-4 text-sm font-semibold hover:border-[#c4a882]">Contar otro negocio</button>
    </div>}
  </div>;
}

function Caja({ titulo, children, tono = "" }: { titulo: string; children: ReactNode; tono?: string }) {
  return <section className={`rounded-2xl border border-white/10 bg-white/[.025] p-4 sm:p-5 ${tono}`}><h3 className={`${display} text-xs font-bold uppercase tracking-[.2em] text-[#c4a882]`}>{titulo}</h3><div className="mt-3 text-sm leading-relaxed text-zinc-300">{children}</div></section>;
}

function Final({ c, anterior, onPrecio, onNueva, children }: { c: Corrida; anterior: Corrida | null; onPrecio: (p: number) => void; onNueva: () => void; children?: ReactNode }) {
  const r = c.resultado, k = r.conteos, precio = Number(c.campos.precio.replace(/,/g, "")) || null;
  const [propio, setPropio] = useState("");
  // Solo se compara si de verdad opinó la misma gente.
  const cambio = anterior && !c.b && JSON.stringify(anterior.personas) === JSON.stringify(c.personas) ? compararPareado(anterior.votos, c.votos) : null;
  const max = Math.max(1, ...r.frenos.map((f) => f.n));
  const titular = r.gana === "empate" ? "Empate: la diferencia es tan chica que pudo ser suerte." : r.gana ? `Gana la versión ${r.gana.toUpperCase()}.` : r.resumen?.titular ?? `${k.compra ?? 0} de ${k.total} lo comprarían.`;
  return <div className="sim-sube space-y-5">
    <div>
      <p className="text-xs text-zinc-500">{r.personas} personas simuladas · {r.publicoTexto}</p>
      <h2 className={`${display} mt-2 text-2xl font-bold leading-tight sm:text-4xl`}>{titular}</h2>
      {r.gana && r.resumen && <p className="mt-2 text-sm text-zinc-300">{r.resumen.titular}</p>}
      <p className="sr-only">{c.b ? `Eligieron A ${k.a ?? 0}, eligieron B ${k.b ?? 0}, ninguna ${k.ninguna ?? 0}.` : `Lo comprarían ${k.compra ?? 0}, tal vez ${k.tal_vez ?? 0}, no ${k.no ?? 0}.`}</p>
    </div>

    {cambio && anterior && <div className="rounded-2xl border border-[#00f2ff]/40 bg-[#00f2ff]/[.06] p-4 text-sm text-[#f6f3ec]">
      <p>La misma gente, de {anterior.campos.precio ? `$${anterior.campos.precio}` : "sin precio"} a <b>${c.campos.precio}</b>: <b className="text-[#00f2ff]">{cambio.suben} se animaron más</b> y <b className="text-[#c4a882]">{cambio.bajan} se echaron para atrás</b>.</p>
      <p className="mt-1 text-xs text-zinc-400">{cambio.claro ? "El cambio es claro." : "La diferencia es chica: pudo ser suerte."}</p>
    </div>}

    <div className="grid gap-4 md:grid-cols-2">
      <Caja titulo="Qué los frena">
        {r.frenos.length ? <ul className="space-y-2.5">{r.frenos.slice(0, 5).map((f) => <li key={f.freno}>
          <div className="flex justify-between gap-3"><span>{NOMBRE_FRENO[f.freno]}</span><span className="tabular-nums text-zinc-500">{f.n}</span></div>
          <div className="mt-1 h-1.5 rounded bg-white/[.06]"><div className="sim-barra h-full rounded bg-[#c4a882]" style={{ width: `${(f.n / max) * 100}%` }} /></div>
        </li>)}</ul> : <p>Casi nadie puso peros.</p>}
      </Caja>
      <Caja titulo="Qué cambiar">
        {r.resumen?.cambiar.length ? <ol className="space-y-3">{r.resumen.cambiar.map((t, i) => <li key={t} className="flex gap-3"><span className="font-pixel text-[#00f2ff]">{i + 1}</span><span className="text-[#f6f3ec]">{t}</span></li>)}</ol> : <p>No alcanzó para sacar recomendaciones. Vuelve a simular.</p>}
      </Caja>
      <Caja titulo="Quién se interesa más">
        {r.grupo ? <p><b className="text-[#f6f3ec]">Destacan: {r.grupo.grupo}.</b> Su interés es de {r.grupo.dentro} de 100, contra {r.grupo.fuera} en los demás.</p> : <p>Ningún grupo sobresale con claridad: reaccionan parecido por edad, ingreso y lugar.</p>}
        {r.resumen?.gusta.length ? <p className="mt-3 text-zinc-400">Lo que gustó: {r.resumen.gusta.join(" · ")}</p> : null}
        {r.interes !== null && <p className="mt-3 text-zinc-400">Interés promedio por lo que dijeron: <b className="text-[#f6f3ec]">{r.interes} de 5</b></p>}
      </Caja>
      <Caja titulo="Lo que dijeron">
        <ul className="space-y-2">{r.frases.filter((f, i, l) => l.filter((x) => x.d === f.d).indexOf(f) < 2).map((f) => <li key={f.d + f.pienso} className={`border-l-2 pl-3 ${f.d === "compra" || f.d === "a" ? "border-[#00f2ff]" : f.d === "tal_vez" || f.d === "b" ? "border-[#c4a882]" : "border-zinc-600"}`}>«{f.pienso}»</li>)}</ul>
      </Caja>
    </div>

    {!c.b && precio !== null && <Caja titulo="La misma gente, otro precio">
      <div className="flex flex-wrap items-center gap-2">
        {[0.8, 1.2].map((m) => { const p = Math.max(1, recorte(precio * m)); return <button key={m} type="button" onClick={() => onPrecio(p)} className="mi-press min-h-11 rounded-lg border border-white/20 px-4 font-semibold text-[#f6f3ec] transition hover:border-[#00f2ff]">{pesos(p)}</button>; })}
        <form onSubmit={(e) => { e.preventDefault(); const v = Number(propio); if (v > 0) onPrecio(v); }} className="flex gap-2">
          <input value={propio} onChange={(e) => setPropio(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" aria-label="Otro precio" placeholder="Otro" maxLength={9} className="w-24 rounded-lg border border-white/15 bg-white/[.04] px-3 text-base text-[#f6f3ec] focus:border-[#00f2ff] focus:outline-none" />
          <button className="mi-press min-h-11 rounded-lg border border-[#00f2ff]/60 px-4 font-semibold text-[#00f2ff]">Probar</button>
        </form>
      </div>
    </Caja>}

    {children}

    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
      <p className="max-w-2xl">Es una simulación con IA: sirve para encontrar objeciones y comparar ideas, no garantiza ventas.</p>
      <button type="button" onClick={onNueva} className="mi-press min-h-11 rounded-lg border border-white/20 px-4 text-sm font-semibold text-[#f6f3ec] hover:border-[#c4a882]">Simular otra idea</button>
    </div>
  </div>;
}

const ESTILO = `
.sim-sube{animation:sim-sube .5s cubic-bezier(.16,1,.3,1) both}
.sim-globo{transform:translate(-50%,-100%);animation:sim-globo .28s cubic-bezier(.2,1.3,.4,1) both}
.sim-barra{transform-origin:left;animation:sim-barra .9s cubic-bezier(.16,1,.3,1) both}
.sim-marco{background:linear-gradient(110deg,#c4a882,#00f2ff,#c4a882);background-size:220% 100%;animation:sim-marco 7s linear infinite}
@keyframes sim-sube{from{opacity:0;transform:translateY(14px)}}
@keyframes sim-globo{from{opacity:0;transform:translate(-50%,-82%) scale(.9)}}
@keyframes sim-barra{from{transform:scaleX(0)}}
@keyframes sim-marco{to{background-position:220% 0}}
@media (prefers-reduced-motion:reduce){.sim-sube,.sim-globo,.sim-barra,.sim-marco{animation:none}}
`;
