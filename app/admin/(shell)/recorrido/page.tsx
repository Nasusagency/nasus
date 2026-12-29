import { mayorFuga, recorridoEnPalabras, SE_MIDE_DESDE } from "@/lib/audiencia/asistente";
import { COLUMNAS_RECORRIDO, leerRecorrido } from "@/lib/audiencia/asistente-store";
import { periodoDe } from "@/lib/audiencia/periodo";
import EncabezadoContenido from "../_ui/Contenido";
import { EmptyState } from "../_ui/EmptyState";
import { Historial, Periodos } from "../_ui/Periodos";

export const dynamic = "force-dynamic";
const caja = "min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5";
const pct = (n: number, de: number) => (de ? `${n && n / de < 0.01 ? "<1" : Math.round((n / de) * 100)}%` : "—");

function Tabla({ titulo, nota, columnas, filas }: { titulo: string; nota?: string; columnas: string[]; filas: Array<{ clave: string; nombre: React.ReactNode; valores: Array<number> }> }) {
  return <section className={caja}>
    <h2 className="text-sm font-semibold text-zinc-900">{titulo}</h2>
    {nota && <p className="mt-1 text-xs text-zinc-600">{nota}</p>}
    <div className="mt-3 overflow-x-auto"><table className="w-full text-xs">
      <thead><tr className="border-b border-zinc-200 text-zinc-600">{columnas.map((c, i) => <th key={c} scope="col" className={`py-2 font-medium ${i ? "pl-2 text-right sm:pl-3" : "text-left"}`}>{c}</th>)}</tr></thead>
      <tbody>{filas.map((f) => <tr key={f.clave} className="border-b border-zinc-100 last:border-0">
        <th scope="row" className="py-2.5 text-left font-normal text-zinc-800">{f.nombre}</th>
        {f.valores.map((v, i) => <td key={i} className={`py-2.5 pl-2 text-right sm:pl-3 tabular-nums ${v ? "font-semibold text-zinc-900" : "text-zinc-400"}`}>{v}</td>)}
      </tr>)}</tbody>
    </table></div>
  </section>;
}

/** Contenido → Asistente: qué pasa dentro de /asistente y sus páginas, paso por paso. */
export default async function RecorridoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = periodoDe((await searchParams).ver), viejo = p.desde < SE_MIDE_DESDE;
  const r = await leerRecorrido(p).catch(() => null);
  const fuga = r && !viejo ? mayorFuga(r.pasos) : null, abrio = r?.pasos[0].n ?? 0;

  return <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
    <EncabezadoContenido actual="/admin/recorrido">Desde que abren nasus.mx/asistente hasta que empiezan la prueba. Tus propias visitas no cuentan si entras desde un navegador donde ya abriste este panel.</EncabezadoContenido>
    <Periodos ruta="/admin/recorrido" p={p} />
    {!r ? <EmptyState title="No se pudo leer el recorrido" description="La base no respondió. Vuelve a intentar en un momento." /> : !abrio && !r.paginas.some((p) => p.abrieron) ? <EmptyState title="Sin visitas en este periodo" description="Cuando alguien abra /asistente o sus páginas, aquí verás hasta dónde llegó." /> : <>
      <p className="mb-6 max-w-3xl text-lg font-semibold leading-7 text-zinc-950 sm:text-xl sm:leading-8">{recorridoEnPalabras(r, p.etiqueta)}</p>

      <section className={`mb-5 ${caja}`}>
        <h2 className="text-sm font-semibold text-zinc-900">Hasta dónde llegan en /asistente</h2>
        <ol className="mt-4 space-y-4">{r.pasos.map((p, i) => {
          const peor = fuga?.a.id === p.id;
          return <li key={p.id}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="min-w-0 text-zinc-800">{p.nombre}</span>
              <span className="shrink-0 tabular-nums"><b className="text-zinc-950">{p.n}</b>{i > 0 && p.id !== "prueba" && <span className="ml-2 inline-block w-10 text-right text-xs text-zinc-600">{pct(p.n, abrio)}</span>}{(i === 0 || p.id === "prueba") && <span className="ml-2 inline-block w-10" />}</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-zinc-100" aria-hidden="true"><div className={`h-full rounded-full ${peor ? "bg-[#b4532a]" : "bg-[#c4a882]"}`} style={{ width: p.n ? `${Math.min(100, Math.max(1.5, (p.n / Math.max(1, abrio)) * 100))}%` : 0 }} /></div>
            <p className="mt-1 text-xs text-zinc-600">{peor ? <b className="text-[#8f3d1c]">Aquí se va más gente: {fuga.seVan}% no llega a este paso. </b> : null}{p.ayuda}.</p>
          </li>;
        })}</ol>
        <p className="mt-4 border-t border-zinc-100 pt-3 text-xs text-zinc-600">El % es sobre quienes abrieron la página. {viejo && "Antes del 23 de diciembre de 2026 la página era otra y no se medía quién se quedaba: en esas fechas solo cuenta quien tocó algo. "}«Vieron su asistente o los planes» empezó a medirse el 29 de diciembre de 2026. Membresías activadas en el periodo: <b className="text-zinc-900">{r.pagaron}</b>.</p>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Tabla titulo="De dónde llegaron a /asistente" nota="Sirve para ver qué red trae gente que sí prueba, no solo visitas." columnas={["Origen", "Abrió", "Se quedó", "Simuló", "WhatsApp"]}
          filas={r.fuentes.slice(0, 10).map((f) => ({ clave: f.nombre, nombre: f.nombre, valores: [f.abrieron, f.interactuaron, f.simularon, f.whatsapp] }))} />
        <Tabla titulo="Cada página de Nasus Assistant" columnas={["Página", "Abrió", "Se quedó", "WhatsApp"]}
          filas={r.paginas.map((p) => ({ clave: p.ruta, nombre: <a href={p.ruta} target="_blank" rel="noopener" className="underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900">{p.nombre}</a>, valores: [p.abrieron, p.personas, p.whatsapp] }))} />
        <section className={`${caja} lg:col-span-2`}>
          <h2 className="text-sm font-semibold text-zinc-900">Otras cosas que hicieron adentro</h2>
          {r.otros.length ? <dl className="mt-3 grid gap-x-8 text-xs sm:grid-cols-2">{r.otros.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-zinc-100 py-2"><dt className="text-zinc-700">{k}</dt><dd className="font-semibold text-zinc-900">{v}</dd></div>)}</dl> : <p className="mt-3 text-xs text-zinc-600">Nada más en este periodo.</p>}
        </section>
      </div>
    </>}
    {r && <Historial ruta="/admin/recorrido" columnas={COLUMNAS_RECORRIDO} filas={r.historial} elegido={p.clave} />}
  </div>;
}
