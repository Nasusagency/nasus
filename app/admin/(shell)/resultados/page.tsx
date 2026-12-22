import Link from "next/link";
import { esMes, mesAnterior, mesDe, nombreMes } from "@/lib/facturacion/reglas";
import { CATEGORIAS } from "@/lib/resultados/categorias";
import { dinero, estadoDe, explicar, ivaDelMes, mesesDelAnio, partidasDe, posibleDoble, type Estado, type Partida } from "@/lib/resultados/calculo";
import { leerResultados, listo } from "@/lib/resultados/store";
import { Agregar, Fijos, Movimientos, PorConfirmar, TipoCambio } from "./Capturar";

export const dynamic = "force-dynamic";

const boton = "inline-flex h-9 items-center rounded-lg border border-zinc-700 px-3 text-xs";
const siguiente = (m: string) => { const [a, b] = m.split("-").map(Number); return b === 12 ? `${a + 1}-01` : `${a}-${String(b + 1).padStart(2, "0")}`; };

export default async function ResultadosPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const q = (await searchParams).mes, actual = mesDe(new Date()), mes = esMes(q) && q <= actual ? q : actual;
  const l = await leerResultados(mes).catch(() => null);
  const cabeza = <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      <p className="text-[10px] tracking-widest text-[#8a6a2f]">RESULTADOS</p>
      <h1 className="mt-1 text-2xl font-bold first-letter:uppercase">{nombreMes(mes)}</h1>
      <p className="mt-1 text-xs text-zinc-500">Estado de resultados: lo que ya cobraste menos lo que ya pagaste, sin IVA.</p>
    </div>
    <nav className="flex flex-wrap gap-2" aria-label="Cambiar de mes">
      <Link href={`?mes=${mesAnterior(mes)}`} className={boton} aria-label="Mes anterior">←</Link>
      {mes < actual && <Link href={`?mes=${siguiente(mes)}`} className={boton} aria-label="Mes siguiente">→</Link>}
      <a href={`/api/admin/resultados/excel?mes=${mes}`} className={boton}>Descargar Excel</a>
    </nav>
  </div>;
  if (!l) return <div className="mx-auto max-w-6xl p-4 font-mono lg:p-8">{cabeza}<p className="text-sm text-amber-700">No se pudieron leer los datos. Si es la primera vez, falta aplicar la migración <code>0092_estado_resultados.sql</code>.</p></div>;

  const { partidas, avisos } = partidasDe(l.datos), ant = mesAnterior(mes), enCurso = mes === actual;
  const e = estadoDe(partidas, [mes]), previo = estadoDe(partidas, [ant]), anio = estadoDe(partidas, mesesDelAnio(mes));
  const frases = explicar(mes, e, previo, enCurso), delMes = partidas.filter((p) => p.mes === mes), iva = ivaDelMes(l.datos, mes), movs = l.datos.movimientos;
  const porConfirmar = movs.filter((m) => m.estado === "por_confirmar").map((m) => ({ m, doble: posibleDoble(m, movs, l.datos.cobros), listo: listo(m, movs, l.datos.cobros) }));
  return <div className="mx-auto max-w-6xl p-4 font-mono lg:p-8">
    {cabeza}
    <section className="mb-6 max-w-3xl">
      <p className={`text-xl font-bold ${e.utilidad < 0 ? "text-red-700" : e.utilidad > 0 ? "text-emerald-700" : "text-zinc-200"}`}>{frases[0]}</p>
      {frases.slice(1).map((f) => <p key={f} className="mt-1 text-sm text-zinc-400">{f}</p>)}
      {avisos.filter((a) => a.mes === mes).map((a) => <p key={a.texto} className="mt-2 text-xs text-amber-700">{a.texto}</p>)}
    </section>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        <Tabla e={e} previo={previo} anio={anio} delMes={delMes} titulos={[enCurso ? "Va del mes" : "Este mes", nombreMes(ant).split(" ")[0], `Año ${mes.slice(0, 4)}`]} />
        <Movimientos lista={movs.filter((m) => m.estado === "confirmado" && m.fecha.startsWith(mes))} />
      </div>
      <div className="space-y-6">
        {porConfirmar.length > 0 && <PorConfirmar lista={porConfirmar} />}
        <Fijos fijos={l.fijos.filter((f) => !f.hasta || f.hasta >= actual)} mesActual={actual} />
        <Agregar rfcListo={l.rfcListo} />
        <details className="rounded-xl border border-zinc-800 p-4 text-xs">
          <summary className="cursor-pointer font-bold text-zinc-200">Cómo se calcula</summary>
          <ul className="mt-3 list-disc space-y-2 pl-4 leading-relaxed text-zinc-500">
            <li>Los ingresos salen de los cobros y facturas del panel, sin el IVA: ese dinero es del SAT, no tuyo.</li>
            <li>Un gasto con factura cuenta sin su IVA. Sin factura cuenta completo.</li>
            <li>La publicidad, el consumo de IA y las comisiones se estiman solos (≈). Cuando subes el recibo real de ese proveedor, manda el recibo.</li>
            <li>La voz del asistente en vivo no se estima: anótala con el recibo de OpenAI.</li>
            <li>Los pagos de impuestos y lo que sacas para ti no van aquí: la utilidad es antes de impuestos.</li>
          </ul>
          <p className="mt-3 text-zinc-500">Para tu contador, IVA de este mes: cobrado {dinero(iva.cobrado)}, pagado con factura {dinero(iva.pagado)}.</p>
          <TipoCambio tc={l.tcUsd} />
        </details>
      </div>
    </div>
  </div>;
}

const COLS = "grid grid-cols-[minmax(0,1fr)_5.75rem_5.75rem] sm:grid-cols-[minmax(0,1fr)_5.75rem_5.75rem_5.75rem] gap-2";
function Tabla({ e, previo, anio, delMes, titulos }: { e: Estado; previo: Estado; anio: Estado; delMes: Partida[]; titulos: string[] }) {
  const celdas = (f: (x: Estado) => number, aprox = false) => <>
    <span className="text-right tabular-nums">{aprox ? "≈ " : ""}{dinero(f(e))}</span><span className="hidden text-right tabular-nums text-zinc-500 sm:block">{dinero(f(previo))}</span><span className="text-right tabular-nums text-zinc-500">{dinero(f(anio))}</span>
  </>;
  const total = (t: string, f: (x: Estado) => number, fuerte = false) => <div className={`${COLS} border-t py-2.5 font-bold ${fuerte ? "border-zinc-500 text-sm text-zinc-100" : "border-zinc-800 text-zinc-200"}`}><span>{t}</span>{celdas(f)}</div>;
  const grupo = (g: string, vacio: string) => {
    const filas = CATEGORIAS.filter((c) => c.grupo === g && [e, previo, anio].some((x) => x.porCategoria[c.id]));
    if (!filas.length) return <p className="pb-2 pl-3 text-zinc-600">{vacio}</p>;
    return filas.map((c) => {
      const p = delMes.filter((x) => x.categoria === c.id);
      return <details key={c.id} className="group">
        <summary className={`${COLS} cursor-pointer list-none py-1.5 pl-3 text-zinc-400 [&::-webkit-details-marker]:hidden`}><span className="min-w-0"><span aria-hidden="true" className="mr-1 inline-block text-zinc-600 transition-transform group-open:rotate-90">›</span>{c.nombre}</span>{celdas((x) => x.porCategoria[c.id] ?? 0, p.some((x) => x.estimado))}</summary>
        <ul className="mb-2 ml-3 space-y-1 border-l border-zinc-800 pl-3 text-zinc-500">
          {p.map((x, i) => <li key={i} className="break-words"><span className="tabular-nums text-zinc-300">{dinero(x.monto)}</span> · {x.texto} · {x.estimado ? "estimado" : `${Number(x.fecha.slice(8))}/${Number(x.fecha.slice(5, 7))}`}</li>)}
          {!p.length && <li>Nada este mes.</li>}
        </ul>
      </details>;
    });
  };
  return <section className="rounded-xl border border-zinc-800 p-4 text-xs" aria-label="Estado de resultados">
    <div className={`${COLS} pb-2 text-[10px] text-zinc-500`}><span>Toca un renglón para abrirlo</span><span className="text-right">{titulos[0]}</span><span className="hidden text-right sm:block">{titulos[1]}</span><span className="text-right">{titulos[2]}</span></div>
    {total("Ingresos", (x) => x.ingresos)}{grupo("ingreso", "Aún no hay cobros.")}
    {total("Costo de dar el servicio", (x) => x.costos)}{grupo("costo", "Sin costos anotados.")}
    {total("Utilidad bruta", (x) => x.bruta)}
    {total("Gastos del negocio", (x) => x.gastos)}{grupo("gasto", "Sin gastos anotados.")}
    {total("Utilidad antes de impuestos", (x) => x.utilidad, true)}
  </section>;
}
