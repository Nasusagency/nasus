"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { palabrasDe, repartirPegado, type Persona } from "@/lib/simulador/core";
import Multitud, { type MandoMultitud } from "./Multitud";
import { Caja, Cambio, Cual, Cuentas, ESTILO, Frenos, Grupo, OtroPrecio, bordeDe, frasesDe, titularDe, titulo } from "./piezas";
import { VACIO, cuerpoDe, precioDe, useSimulacion, type Campos, type Corrida } from "./useSimulacion";

const N = 200;
const display = "font-[family-name:var(--font-display)]";
const campo = "w-full rounded-lg border border-white/15 bg-white/[.04] px-3 py-3 text-base text-[#f6f3ec] placeholder:text-zinc-500 focus:border-[#00f2ff] focus:outline-none";
const soloPrecio = (v: string) => v.replace(/[^\d.,]/g, "");

export interface ProductoOpcion { nombre: string; precio: number | null }
export interface ModoTablero { token: string; productos: ProductoOpcion[]; restantes: number }

/** El simulador del tablero: la idea (o A contra B), la multitud decidiendo y el resultado. La entrada pública es `app/asistente/Recorrido.tsx`. */
export default function Simulador({ gente, tablero }: { gente: Persona[]; tablero: ModoTablero }) {
  const [campos, setCampos] = useState<Campos>(VACIO);
  const [conB, setConB] = useState(false);
  const [b, setB] = useState<Campos>(VACIO);
  const [mas, setMas] = useState(false);
  const [restantes, setRestantes] = useState(tablero.restantes);
  const router = useRouter();
  const mando = useRef<MandoMultitud>(null);
  const escena = useRef<HTMLDivElement>(null);
  const final = useRef<HTMLDivElement>(null);
  const { estado, accion, mezcla, setMezcla, paso, cuenta, error, setError, corrida, anterior, correr, reiniciar } = useSimulacion({
    ruta: `/api/asistente/${tablero.token}/simulador`, n: N, mando, cuerpo: (c, otra) => ({ a: cuerpoDe(c), b: otra ? cuerpoDe(otra) : null }),
    alEmpezar: () => escena.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
    alTerminar: () => { setRestantes((x) => Math.max(0, x - 1)); router.refresh(); setTimeout(() => final.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 900); },
  });
  const comparando = estado === "inicio" ? conB : !!corrida?.b || (estado === "corriendo" && conB);
  const enviar = (e: FormEvent) => { e.preventDefault(); setMezcla(null); if (campos.producto.trim().length < 3) return setError("Escribe qué vendes o quieres vender."); void correr(campos, conB ? b : null, null); };
  const otroPrecio = (precio: number) => { if (!corrida) return; const c = { ...corrida.campos, precio: String(precio) }; setCampos(c); void correr(c, null, corrida); };
  const nueva = () => { reiniciar(); setCampos(VACIO); setB(VACIO); mando.current?.poner(gente); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const total = cuenta[0] + cuenta[1] + cuenta[2], vista = corrida && estado === "fin" ? corrida : null;

  return <div>
    <style>{ESTILO}</style>
    {estado === "inicio" ? (
      <form onSubmit={enviar} className="sim-sube relative z-10 w-full">
        <div className="sim-marco rounded-2xl p-[1px]"><div className="space-y-2 rounded-2xl bg-[#0b0b12] p-3 sm:p-4">
          {conB && <p className="font-pixel text-xs text-[#00f2ff]">A</p>}
          <div className="grid gap-2 sm:grid-cols-[1fr_9rem_auto]">
            <label className="block"><span className="sr-only">¿Qué vendes o quieres vender?</span>
              <input value={campos.producto} onChange={(e) => {
                const v = e.target.value, p = tablero.productos.find((x) => x.nombre === v);
                setCampos((c) => ({ ...c, producto: v, ...(p?.precio ? { precio: String(p.precio) } : {}) }));
              }} onPaste={(e) => { const t = e.clipboardData.getData("text"), r = repartirPegado(t); if (!r.detalle && r.producto === t.trim()) return; e.preventDefault(); setCampos((c) => ({ ...c, ...(r.detalle ? r : { producto: r.producto }) })); if (r.detalle) setMas(true); }} list="sim-productos" maxLength={160} required autoComplete="off" enterKeyHint="go" placeholder="¿Qué vendes o quieres vender?" className={campo} /></label>
            <label className="relative block"><span className="sr-only">Precio en pesos (opcional)</span><span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
              <input value={campos.precio} onChange={(e) => setCampos((c) => ({ ...c, precio: soloPrecio(e.target.value) }))} inputMode="decimal" maxLength={12} placeholder="Precio" className={`${campo} pl-7`} /></label>
            {!conB && <button className="mi-cta mi-press flex items-center justify-center gap-2 rounded-lg bg-[#00f2ff] px-6 py-3 text-base font-bold text-[#050508] [--mi-brillo:rgba(255,255,255,.55)]">Simular <span aria-hidden="true" className="mi-flecha">→</span></button>}
          </div>
          <datalist id="sim-productos">{tablero.productos.map((p) => <option key={p.nombre} value={p.nombre} />)}</datalist>
          {conB && <>
            <p className="font-pixel pt-1 text-xs text-[#c4a882]">B</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
              <input aria-label="Versión B: qué vendes" value={b.producto} onChange={(e) => setB((c) => ({ ...c, producto: e.target.value }))} maxLength={160} required placeholder="La otra versión: otro texto u otro producto" className={campo} />
              <label className="relative block"><span className="sr-only">Precio de B</span><span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
                <input value={b.precio} onChange={(e) => setB((c) => ({ ...c, precio: soloPrecio(e.target.value) }))} inputMode="decimal" maxLength={12} placeholder="Precio" className={`${campo} pl-7`} /></label>
            </div>
          </>}
          {mas && <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="¿Para quién es?" value={campos.para} onChange={(e) => setCampos((c) => ({ ...c, para: e.target.value }))} maxLength={160} placeholder="¿Para quién? Ej. mamás jóvenes en ciudad" className={campo} />
            <input aria-label="Detalles" value={campos.detalle} onChange={(e) => setCampos((c) => ({ ...c, detalle: e.target.value }))} maxLength={600} placeholder="Detalles: qué incluye, envío, garantía…" className={campo} />
          </div>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
            <button type="button" onClick={() => setMas((x) => !x)} aria-expanded={mas} className="min-h-9 underline underline-offset-4 hover:text-white">{mas ? "Menos detalles" : "+ Para quién y detalles"}</button>
            <button type="button" onClick={() => { setConB((x) => !x); if (!b.producto) setB({ ...VACIO, producto: campos.producto }); }} aria-pressed={conB} className="min-h-9 underline underline-offset-4 hover:text-white">{conB ? "Quitar versión B" : "+ Comparar con otra versión"}</button>
            <span className="ml-auto">Te quedan {restantes} este mes</span>
          </div>
          {conB && <button className="mi-cta mi-press flex w-full items-center justify-center gap-2 rounded-lg bg-[#00f2ff] px-6 py-3 text-base font-bold text-[#050508]">Comparar A y B <span aria-hidden="true" className="mi-flecha">→</span></button>}
        </div></div>
        {mezcla && <Cual m={mezcla} onProbar={(c, junto) => { setCampos(c); void correr(c, null, null, junto); }} onCorregir={() => setMezcla(null)} />}
        {error && <p role="alert" className="mt-3 text-sm text-[#ffb4a8]">{error}</p>}
      </form>
    ) : (
      <div className="sim-sube w-full space-y-2">
        {comparando ? <p className="text-center text-sm text-zinc-400"><b className="text-[#00f2ff]">A</b> {titulo(vista?.campos ?? campos)} <span className="px-1">contra</span> <b className="text-[#c4a882]">B</b> {titulo(vista?.b ?? b)}</p> : <p className="flex justify-center gap-2 text-sm text-zinc-400"><span className="truncate text-[#f6f3ec]">{(vista?.campos ?? campos).producto}</span>{campos.precio && <span className="shrink-0">${campos.precio}</span>}</p>}
        <Cuentas cuenta={cuenta} dos={comparando} accion={accion} />
      </div>
    )}

    <div ref={escena} className="relative mt-4">
      <Multitud inicial={gente} mando={mando} className="h-[300px] sm:h-[340px]" />
      <div aria-hidden="true" className="h-px w-full bg-gradient-to-r from-transparent via-[#c4a882]/60 to-transparent" />
      {estado === "corriendo" && <div className="mx-auto mt-3 max-w-md px-5" role="status" aria-live="polite">
        <div className="h-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-[#00f2ff] transition-[width] duration-300" style={{ width: `${Math.max(4, (total / N) * 100)}%` }} /></div>
        <p className="mt-2 text-center text-xs text-zinc-400">{paso}</p>
      </div>}
    </div>

    {estado === "fin" && corrida && <div ref={final} className="mt-6 scroll-mt-4">
      {error && <p role="alert" className="mb-4 text-sm text-[#ffb4a8]">{error}</p>}
      <Final c={corrida} anterior={anterior} onPrecio={otroPrecio} onNueva={nueva} />
    </div>}
  </div>;
}

function Final({ c, anterior, onPrecio, onNueva }: { c: Corrida; anterior: Corrida | null; onPrecio: (p: number) => void; onNueva: () => void }) {
  const r = c.resultado, k = r.conteos, precio = precioDe(c.campos);
  return <div className="sim-sube space-y-5">
    <div>
      <p className="text-xs text-zinc-500">{r.personas} personas simuladas · {r.publicoTexto}</p>
      <h2 className={`${display} mt-2 text-2xl font-bold leading-tight sm:text-4xl`}>{titularDe(r)}</h2>
      {r.gana && r.resumen && <p className="mt-2 text-sm text-zinc-300">{r.resumen.titular}</p>}
      <p className="sr-only">{c.b ? `Eligieron A ${k.a ?? 0}, eligieron B ${k.b ?? 0}, ninguna ${k.ninguna ?? 0}.` : `${k.compra ?? 0} ${palabrasDe(r).harian}, tal vez ${k.tal_vez ?? 0}, no ${k.no ?? 0}.`}</p>
    </div>
    <Cambio c={c} anterior={anterior} />
    <div className="grid gap-4 md:grid-cols-2">
      <Caja titulo="Qué los frena"><Frenos r={r} /></Caja>
      <Caja titulo="Qué cambiar">
        {r.resumen?.cambiar.length ? <ol className="space-y-3">{r.resumen.cambiar.map((t, i) => <li key={t} className="flex gap-3"><span className="font-pixel text-[#00f2ff]">{i + 1}</span><span className="text-[#f6f3ec]">{t}</span></li>)}</ol> : <p>No alcanzó para sacar recomendaciones. Vuelve a simular.</p>}
      </Caja>
      <Caja titulo="Quién se interesa más">
        <Grupo r={r} />
        {r.resumen?.gusta.length ? <p className="mt-3 text-zinc-400">Lo que gustó: {r.resumen.gusta.join(" · ")}</p> : null}
        {r.interes !== null && <p className="mt-3 text-zinc-400">Interés promedio por lo que dijeron: <b className="text-[#f6f3ec]">{r.interes} de 5</b></p>}
      </Caja>
      <Caja titulo="Lo que dijeron">
        <ul className="space-y-2">{frasesDe(r).map((f) => <li key={f.d + f.pienso} className={`border-l-2 pl-3 ${bordeDe(f.d)}`}>«{f.pienso}»</li>)}</ul>
      </Caja>
    </div>
    {!c.b && precio !== null && <Caja titulo="La misma gente, otro precio"><OtroPrecio precio={precio} onPrecio={onPrecio} /></Caja>}
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
      <p className="max-w-2xl">Es una simulación con IA: sirve para encontrar objeciones y comparar ideas, no garantiza ventas.</p>
      <button type="button" onClick={onNueva} className="mi-press min-h-11 rounded-lg border border-white/20 px-4 text-sm font-semibold text-[#f6f3ec] hover:border-[#c4a882]">Simular otra idea</button>
    </div>
  </div>;
}
