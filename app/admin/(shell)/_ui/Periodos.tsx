import Link from "next/link";
import { diaCorto, diaSemana, mesLargo, porMes, RECIENTES, type Fila, type Periodo } from "@/lib/audiencia/periodo";
import { chipClassName } from "./Chip";

type Extra = Record<string, string | undefined>;
/** Filtros de fechas: recientes, todo, o el mes o día que se tocó en el historial. `hoy` agrega «Hoy»; `extra` conserva otros filtros. */
export function Periodos({ ruta, p, hoy, extra }: { ruta: string; p: Periodo; hoy?: string; extra?: Extra }) {
  const fijo = p.clave !== hoy && p.clave !== "todo" && !RECIENTES.some((n) => String(n) === p.clave);
  return <nav aria-label="Fechas" className="mb-5 flex flex-wrap gap-2">
    {hoy && <Link href={{ pathname: ruta, query: { ...extra, ver: hoy } }} aria-current={p.clave === hoy ? "page" : undefined} className={chipClassName(p.clave === hoy)}>Hoy</Link>}
    {RECIENTES.map((n) => <Link key={n} href={{ pathname: ruta, query: { ...extra, ver: n } }} aria-current={p.clave === String(n) ? "page" : undefined} className={chipClassName(p.clave === String(n))}>{n} días</Link>)}
    <Link href={{ pathname: ruta, query: { ...extra, ver: "todo" } }} aria-current={p.clave === "todo" ? "page" : undefined} className={chipClassName(p.clave === "todo")}>Todo</Link>
    {fijo && <Link href={{ pathname: ruta, query: extra }} aria-label={`Quitar ${p.etiqueta}`} className={chipClassName(true)}>{p.clave.length === 7 ? mesLargo(p.clave) : diaCorto(p.clave)} <span aria-hidden="true">✕</span></Link>}
  </nav>;
}

const celda = "py-2.5 pl-1.5 text-right tabular-nums sm:pl-3";
const Valor = ({ v }: { v: number | null }) => v === null ? <span title="Todavía no se medía" className="text-zinc-500">—</span> : <span className={v ? "font-semibold text-zinc-900" : "text-zinc-500"}>{v.toLocaleString("es-MX", { maximumFractionDigits: 0 })}</span>;

/** Historial completo, día por día. Un día cerrado ya no cambia, aunque los filtros de arriba se recorran. */
export function Historial({ ruta, columnas, filas, elegido, extra, nota }: { ruta: string; columnas: string[]; filas: Fila[]; elegido: string; extra?: Extra; nota?: string }) {
  const meses = porMes(filas);
  return <section id="historial" className="mt-5 min-w-0 scroll-mt-20 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
    <h2 className="text-sm font-semibold text-zinc-900">Historial día por día</h2>
    <p className="mt-1 text-xs text-zinc-600">Cada día queda fijo al terminar. Toca un mes o un día para ver solo esas fechas.{nota && ` ${nota}`}</p>
    {!meses.length && <p className="mt-3 text-xs text-zinc-600">Todavía no hay días con datos.</p>}
    {meses.map((m, i) => <details key={m.mes} open={i === 0 || elegido.startsWith(m.mes)} className="mt-3 border-t border-zinc-100 pt-3">
      <summary className="min-h-9 cursor-pointer text-sm font-semibold text-zinc-900">{mesLargo(m.mes).replace(/^./, (c) => c.toUpperCase())}</summary>
      <div className="overflow-x-auto"><table className="w-full text-xs">
        <thead><tr className="border-b border-zinc-200 text-zinc-600"><th scope="col" className="py-2 text-left font-medium">Día</th>{columnas.map((c) => <th key={c} scope="col" className={`${celda} font-medium`}>{c}</th>)}</tr></thead>
        <tbody>
          <tr className="border-b border-zinc-200 bg-zinc-50"><th scope="row" className="py-2.5 text-left font-semibold"><Link href={{ pathname: ruta, query: { ...extra, ver: m.mes } }} className="underline decoration-zinc-400 underline-offset-4">Total</Link></th>{m.total.map((v, j) => <td key={j} className={celda}><Valor v={v} /></td>)}</tr>
          {m.dias.map((f) => <tr key={f.dia} className={`border-b border-zinc-100 last:border-0 ${f.dia === elegido ? "bg-[#c4a882]/15" : ""}`}>
            <th scope="row" className="py-2.5 text-left font-normal"><Link href={{ pathname: ruta, query: { ...extra, ver: f.dia } }} className="whitespace-nowrap text-zinc-800 underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900">{diaSemana(f.dia)}</Link></th>
            {f.valores.map((v, j) => <td key={j} className={celda}><Valor v={v} /></td>)}
          </tr>)}
        </tbody>
      </table></div>
    </details>)}
  </section>;
}
