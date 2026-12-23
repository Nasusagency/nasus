import { NOMBRE_CONFIANZA, NOMBRE_METODO, type Acierto, type Confianza, type Metodo } from "@/lib/simulador/prueba";
import { PARES, ultimaPrueba } from "@/lib/simulador/prueba-store";
import { EmptyState } from "../_ui/EmptyState";
import Correr from "./Correr";
import Revision from "./Revision";
import { ultimaRevision } from "@/lib/simulador/revision-store";

export const dynamic = "force-dynamic";

const pct = (x: number) => `${Math.round(x * 100)} %`;
const VEREDICTO = {
  predictor: ["Pasa la prueba", "Acierta 65 % o más y le gana a la IA simple en experimentos que nunca había visto. Falta repetirlo con resultados de México antes de llamarle predictor."],
  prometedor: ["Le gana al azar, pero no alcanza", "Hay señal, pero todavía no se puede vender como predictor. Sirve como simulador para encontrar objeciones."],
  no_supera: ["No le gana al azar", "No se debe vender como predictor. Hay que cambiar el método y repetir la prueba."],
} as const;

function Renglon({ nombre, a, fuerte }: { nombre: string; a: Acierto; fuerte?: boolean }) {
  return <li className="py-3">
    <div className="flex items-baseline justify-between gap-3 text-sm"><span className={fuerte ? "font-semibold text-zinc-900" : "text-zinc-700"}>{nombre}</span><span className="tabular-nums"><b className="text-zinc-900">{a.n ? pct(a.acierto) : "—"}</b> <span className="text-xs text-zinc-500">{a.n ? `entre ${pct(a.min)} y ${pct(a.max)} · ${a.n} ${a.n === 1 ? "caso" : "casos"}` : "sin casos"}</span></span></div>
    <div className="relative mt-2 h-2 rounded bg-zinc-100"><div className={`h-full rounded ${fuerte ? "bg-[#8c6a3b]" : "bg-zinc-300"}`} style={{ width: `${Math.round(a.acierto * 100)}%` }} /><span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-px bg-zinc-500" /></div>
  </li>;
}

export default async function PruebaSimulador() {
  const [ultima, revision] = await Promise.all([ultimaPrueba().catch(() => undefined), ultimaRevision().catch(() => ({ corridos: [], cuando: null }))]);
  if (ultima === undefined) return <EmptyState title="No se pudo leer la prueba" description="Revisa que la migración 0100_simulador esté aplicada." />;
  const p = ultima?.prueba, r = p?.resultado;
  return <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
    <header>
      <h1 className="text-xl font-semibold text-zinc-100">Simulador</h1>
      <p className="mt-1 text-sm text-zinc-400">Revisión rápida: ofertas de las que ya sabemos qué debe salir. Córrela cada vez que cambie el motor.</p>
    </header>
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5"><Revision inicial={revision.corridos} cuando={revision.cuando} /></section>
    <header className="pt-4">
      <h2 className="text-lg font-semibold text-zinc-100">Prueba de acierto</h2>
      <p className="mt-1 text-sm text-zinc-400">400 experimentos reales de titulares con un ganador conocido. El motor dice quién gana sin ver la respuesta: 200 sirven para ajustarlo y los otros 200 son el examen. Más 40 pares idénticos, donde lo correcto es decir «no sé».</p>
    </header>
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
      <Correr id={p?.estado === "corriendo" ? p.id : null} hechos={p?.estado === "corriendo" ? ultima!.hechos : 0} total={PARES.length} repetir={p?.estado === "terminada"} />
      {p && <p className="mt-3 text-xs text-zinc-500">Gasto de esta prueba: unos US${Number(p.usd).toFixed(2)}.</p>}
    </section>
    {r && <>
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
        <h2 className="text-base font-semibold text-zinc-900">{VEREDICTO[r.veredicto][0]}</h2>
        <p className="mt-1 text-sm text-zinc-600">{VEREDICTO[r.veredicto][1]}</p>
        <ul className="mt-3 divide-y divide-zinc-100">{(["mezcla", "panel", "fuerte", "simple"] as Metodo[]).map((m) => <Renglon key={m} nombre={NOMBRE_METODO[m]} a={r.metodos[m]} fuerte={m === "mezcla"} />)}</ul>
        <p className="mt-2 text-xs text-zinc-500">La raya marca 50 %: lo mismo que echar un volado.</p>
      </section>
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
        <h2 className="text-base font-semibold text-zinc-900">¿Sabe cuándo confiar en sí mismo?</h2>
        <p className="mt-1 text-sm text-zinc-600">Con confianza alta debe acertar más que con media.</p>
        <ul className="mt-3 divide-y divide-zinc-100">{(["alta", "media", "sin_senal"] as Confianza[]).map((c) => <Renglon key={c} nombre={`Confianza: ${NOMBRE_CONFIANZA[c].toLowerCase()}`} a={r.bandas[c]} />)}</ul>
        <p className="mt-3 text-sm text-zinc-700">Con pares idénticos inventó un ganador en <b>{r.iguales.inventados} de {r.iguales.n}</b>.</p>
      </section>
    </>}
    <p className="text-xs text-zinc-500">Datos: Upworthy Research Archive (Matias, Munger, Le Quere y Ebersole, 2021), CC BY 4.0. Son titulares de Estados Unidos de 2013 a 2015 y miden clics, no ventas; la IA pudo haber visto algunos al entrenarse.</p>
  </div>;
}
