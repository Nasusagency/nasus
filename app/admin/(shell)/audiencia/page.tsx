import Link from "next/link";
import { listarArticulos } from "@/lib/articulos/store";
import { enPalabras } from "@/lib/audiencia/core";
import { leerAudiencia } from "@/lib/audiencia/store";
import { chipClassName } from "../_ui/Chip";
import EncabezadoContenido from "../_ui/Contenido";
import { EmptyState } from "../_ui/EmptyState";

export const dynamic = "force-dynamic";
const DIAS = [7, 30, 90];
const corta = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" });

function Lista({ titulo, nota, filas, vacio }: { titulo: string; nota?: string; filas: Array<[string, number]>; vacio: string }) {
  const max = filas[0]?.[1] ?? 1;
  return <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
    <h2 className="text-sm font-semibold text-zinc-900">{titulo}</h2>
    {nota && <p className="mt-1 text-xs text-zinc-500">{nota}</p>}
    {filas.length ? <ul className="mt-3 space-y-2.5">{filas.slice(0, 10).map(([k, v]) => <li key={k} className="text-xs">
      <div className="flex justify-between gap-3"><span className="min-w-0 break-words text-zinc-700">{k}</span><b className="text-zinc-900">{v}</b></div>
      <div className="mt-1 h-1.5 rounded-full bg-zinc-100" aria-hidden="true"><div className="h-full rounded-full bg-[#c4a882]" style={{ width: `${Math.max(3, (v / max) * 100)}%` }} /></div>
    </li>)}</ul> : <p className="mt-3 text-xs text-zinc-500">{vacio}</p>}
  </section>;
}

function PorDia({ dias }: { dias: Array<[string, number]> }) {
  const max = Math.max(1, ...dias.map(([, v]) => v));
  return <section className="mb-5 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
    <div className="flex items-baseline justify-between gap-3"><h2 className="text-sm font-semibold text-zinc-900">Personas por día</h2><p className="text-xs text-zinc-500">Día más alto: {Math.max(0, ...dias.map(([, v]) => v))}</p></div>
    <ol className="mt-4 flex h-32 items-end gap-px sm:gap-1">{dias.map(([d, v]) => <li key={d} title={`${corta(d)}: ${v}`} className="flex h-full min-w-0 flex-1 flex-col justify-end">
      <span className="sr-only">{corta(d)}: {v}</span>
      {dias.length <= 7 && <span aria-hidden="true" className="mb-1 text-center text-[11px] text-zinc-600">{v}</span>}
      <div aria-hidden="true" className={`rounded-t ${v ? "bg-[#c4a882]" : "bg-zinc-200"}`} style={{ height: v ? `${Math.max(4, (v / max) * 80)}%` : "2px" }} />
    </li>)}</ol>
    <div aria-hidden="true" className="mt-2 flex justify-between text-[11px] text-zinc-500"><span>{corta(dias[0][0])}</span><span>{corta(dias[dias.length - 1][0])}</span></div>
  </section>;
}

export default async function AudienciaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const dias = DIAS.includes(Number(q.dias)) ? Number(q.dias) : 7;
  const a = await leerAudiencia(dias).catch(() => null);
  const titulo = new Map(listarArticulos().map((x) => [x.slug, x.titulo]));

  return <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
    <EncabezadoContenido actual="/admin/audiencia">Solo cuenta personas: alguien que estuvo unos segundos con la página abierta y la movió o la tocó. Quedan fuera los robots y tus propias visitas.</EncabezadoContenido>
    <div className="mb-5 flex gap-2">{DIAS.map((d) => <Link key={d} href={{ pathname: "/admin/audiencia", query: { dias: d } }} className={chipClassName(d === dias)}>{d} días</Link>)}</div>
    {!a ? <EmptyState title="No se pudo leer la audiencia" description="Falta aplicar la migración 0099 o la base no respondió." /> : <>
      <p className="mb-2 max-w-3xl text-lg font-semibold leading-7 text-zinc-950 sm:text-xl sm:leading-8">{enPalabras(a, dias, a.altas, a.prospectos)}</p>
      <p className="mb-6 text-xs leading-5 text-zinc-500">{a.desde ? `Las personas se cuentan desde el ${corta(a.desde)}. Lo anterior solo eran cargas de página, que incluyen robots.` : "La medición de personas empieza al publicar este cambio; todavía no llega ninguna."}</p>

      <ol className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">{([
        ["Entraron al sitio", a.personas, "Personas distintas por día"],
        ["Leyeron el blog", a.leyeronBlog, `${a.terminaron} ${a.terminaron === 1 ? "llegó" : "llegaron"} al final`],
        ["Pidieron la nota", a.pidieron, "Tocaron «Recibirla por WhatsApp»"],
        ["Altas al noticiero", a.altas, "También las que llegan de tus redes"],
        ["Prospectos nuevos", a.prospectos, "Entraron al CRM"],
      ] as const).map(([k, v, h]) => <li key={k} className="rounded-2xl border border-zinc-200 bg-white p-4 last:col-span-2 lg:last:col-span-1"><p className="text-xs text-zinc-600">{k}</p><p className="mt-1 text-2xl font-semibold text-zinc-950">{v}</p><p className="mt-1 text-[11px] leading-4 text-zinc-500">{h}</p></li>)}</ol>

      <PorDia dias={a.porDia} />
      <div className="grid gap-5 md:grid-cols-2">
        <Lista titulo="Por dónde llegaron" nota="«Directo»: escribieron la dirección o la app no dijo de dónde venían." filas={a.origenes} vacio="Todavía sin datos en este periodo." />
        <Lista titulo="Qué parte del sitio vieron" filas={a.secciones} vacio="Todavía sin datos en este periodo." />
        <Lista titulo="Notas más leídas" filas={[...a.notas].filter(([, n]) => n.personas).map(([s, n]) => [titulo.get(s) ?? s, n.personas] as [string, number]).sort((x, y) => y[1] - x[1])} vacio="Nadie ha leído una nota en este periodo." />
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-zinc-900">Lo que no cuenta como persona</h2>
          <dl className="mt-3 divide-y divide-zinc-100 text-xs">{([
            ["Páginas cargadas sin señal de persona", a.sinConfirmar],
            ["Una IA entró porque alguien se lo pidió", a.robots.pedidos],
            ["Robots de IA que indexan o entrenan", a.robots.rastreadores],
            ["Buscadores (Google, Bing…)", a.robots.buscadores],
          ] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2"><dt className="text-zinc-700">{k}</dt><dd className="font-semibold text-zinc-900">{v}</dd></div>)}</dl>
          <Link href="/admin/laberinto" className="mt-3 inline-block text-xs font-semibold text-[#76582f] underline underline-offset-4">Ver los robots en el Laberinto</Link>
        </section>
      </div>
    </>}
  </div>;
}
