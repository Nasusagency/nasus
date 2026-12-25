import Link from "next/link";
import { getConsumo, type Grupo } from "@/lib/admin/consumo-data";
import { PRECIOS_REVISADOS, USD_MINUTO_VOZ } from "@/lib/consumo/precios";
import { chipClassName } from "../_ui/Chip";
import { EmptyState } from "../_ui/EmptyState";

const DIAS = [7, 30, 90];
const FUNCIONES: Record<string, string> = {
  whatsapp_agente: "WhatsApp · agente (Groq)", whatsapp_claude: "WhatsApp · respuesta Claude", whatsapp_master: "WhatsApp · agente maestro",
  whatsapp_observador: "WhatsApp · observador", whatsapp_ticket: "WhatsApp · detección de solicitud", asistente_texto: "Asistente de texto (sitio)",
  asistente_inventario: "Nasus Assistant · inventario", voz_gpt_live: "Voz en vivo del sitio", llamada_ia: "Llamada con IA (teléfono)", llamada_ia_resultado: "Llamada con IA · resumen", asistente_voz_sitio: "Nasus Assistant · voz en su sitio", propuestas_generar: "Propuestas (admin)", cotizaciones: "Cotizaciones", facturas: "Extractor de facturas",
  noticiero: "Noticiero por WhatsApp", admin_ia: "Nasus IA (panel)", documentos: "Validador de documentos", fotos: "Validador de fotos", llm: "Otras llamadas",
};
const n = (v: number) => v.toLocaleString("es-MX");
const usd = (v: number | null, sinPrecio = false) => v === null ? "—" : `${sinPrecio ? "≥ " : ""}US$ ${v.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 4 : 2 })}`;

function Tabla({ titulo, hint, filas, etiqueta }: { titulo: string; hint?: string; filas: Grupo[]; etiqueta: (k: string) => string }) {
  return <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
    <h2 className="text-sm font-semibold text-zinc-900">{titulo}</h2>{hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    {filas.length ? <ul className="mt-4 divide-y divide-zinc-100">{filas.map((g) => <li key={g.key} className="flex items-start justify-between gap-3 py-2.5 text-xs">
      <div className="min-w-0"><p className="font-medium text-zinc-800">{etiqueta(g.key)}</p><p className="mt-1 text-[11px] text-zinc-500">{n(g.llamadas)} llamadas · {n(g.input)} entrada · {n(g.output)} salida{g.cache ? ` · ${n(g.cache)} caché` : ""}</p></div>
      <div className="shrink-0 text-right"><p className="font-semibold text-zinc-900">{g.sinPrecio && g.costo === 0 ? "sin precio" : usd(g.costo, g.sinPrecio)}</p></div>
    </li>)}</ul> : <p className="mt-4 text-xs text-zinc-400">Sin llamadas en este rango.</p>}
  </section>;
}

export default async function ConsumoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const days = DIAS.includes(Number(q.dias)) ? Number(q.dias) : 30;
  const data = await getConsumo(days);
  return <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
    <div className="mb-6"><p className="text-[10px] tracking-[.18em] text-[#8c6a3b]">CONSUMO</p><h1 className="text-2xl font-semibold text-zinc-950">Consumo de IA y WhatsApp</h1><p className="text-sm text-zinc-600">Tokens y gasto <b>estimado</b> por función, y volumen de mensajes de WhatsApp. Solo conteos: nunca el contenido de los mensajes.</p></div>
    <div className="mb-6 flex gap-2">{DIAS.map((d) => <Link key={d} href={{ pathname: "/admin/consumo", query: { dias: d } }} className={chipClassName(days === d, "brand")}>{d} días</Link>)}</div>
    {!data ? <EmptyState title="Supabase no configurado" description="Faltan credenciales del servidor." /> : data.error ? <EmptyState title="No se pudo leer el consumo" description="Revisa que la migración 0027_ai_usage_log esté aplicada." /> : <>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{[
        ["Gasto estimado", usd(data.totales.costo, data.totales.sinPrecio), "Con precios aproximados; no es una factura."],
        ["Tokens", n(data.totales.tokens), "Entrada + salida + caché."],
        ["Llamadas a IA", n(data.totales.llamadas), "Claude y Groq."],
        ["Mensajes WhatsApp", `${n(data.whatsapp.entrantes)} ↓ · ${n(data.whatsapp.salientesIa + data.whatsapp.salientesHumano)} ↑`, `${n(data.whatsapp.salientesIa)} por IA · ${n(data.whatsapp.salientesHumano)} por una persona`],
      ].map(([label, value, hint]) => <div key={label} className="rounded-2xl border border-zinc-200 bg-white p-4"><p className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</p><p className="mt-1 text-2xl font-semibold text-zinc-950">{value}</p><p className="mt-2 text-[10px] text-zinc-500">{hint}</p></div>)}</div>
      {!data.totales.llamadas && <p className="mb-5 rounded-xl border border-dashed border-zinc-300 bg-white p-4 text-xs text-zinc-500">Todavía no hay llamadas registradas: el registro empieza cuando se publica este cambio. Los mensajes de WhatsApp sí vienen del historial completo.</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        <Tabla titulo="Por función" hint="Qué parte del producto gasta más." filas={data.porFuncion} etiqueta={(k) => FUNCIONES[k] ?? k} />
        <Tabla titulo="Por modelo" filas={data.porModelo} etiqueta={(k) => k} />
        {data.porCliente.length > 0 && <Tabla titulo="Por cliente (Nasus Assistant)" hint="Qué negocio gasta más en IA." filas={data.porCliente} etiqueta={(k) => k} />}
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5"><h2 className="text-sm font-semibold text-zinc-900">Por día (IA)</h2>
          {data.porDia.length ? <ul className="mt-4 divide-y divide-zinc-100">{data.porDia.slice(0, 31).map((d) => <li key={d.dia} className="flex justify-between gap-3 py-2 text-xs"><span className="font-mono text-zinc-700">{d.dia}</span><span className="text-zinc-500">{n(d.llamadas)} llamadas · {n(d.tokens)} tokens</span><b className="text-zinc-900">{usd(d.costo)}</b></li>)}</ul> : <p className="mt-4 text-xs text-zinc-400">Sin datos.</p>}</section>
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5"><h2 className="text-sm font-semibold text-zinc-900">WhatsApp por día</h2><p className="mt-1 text-xs text-zinc-500">Mensajes entrantes y salientes (volumen). El costo real por conversación lo cobra Meta: ver Fase 2.</p>
          {data.whatsapp.porDia.length ? <ul className="mt-4 divide-y divide-zinc-100">{data.whatsapp.porDia.slice(0, 31).map((d) => <li key={d.dia} className="flex justify-between gap-3 py-2 text-xs"><span className="font-mono text-zinc-700">{d.dia}</span><span className="text-zinc-500">{n(d.entrantes)} ↓ · {n(d.salientesIa)} IA · {n(d.salientesHumano)} persona</span></li>)}</ul> : <p className="mt-4 text-xs text-zinc-400">Sin mensajes.</p>}</section>
      </div>
      <section className="mt-5 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5"><h2 className="text-sm font-semibold text-zinc-900">Voz (GPT-Live)</h2>
        {data.voz.length ? <ul className="mt-3 divide-y divide-zinc-100">{data.voz.map((v) => <li key={v.feature} className="flex flex-wrap justify-between gap-2 py-2 text-xs"><span className="text-zinc-700">{FUNCIONES[v.feature] ?? v.feature}</span><span className="text-zinc-500">{n(v.sesiones)} {v.sesiones === 1 ? "sesión" : "sesiones"} · {(v.segundos / 60).toLocaleString("es-MX", { maximumFractionDigits: 1 })} min {v.feature === "llamada_ia" ? "medidos" : "apartados (máximo)"}</span><b className="text-zinc-900">≈ {usd((v.segundos / 60) * USD_MINUTO_VOZ)}</b></li>)}</ul> : <p className="mt-2 text-xs text-zinc-500">Sin sesiones de voz en este periodo.</p>}
        <p className="mt-2 text-[11px] text-zinc-500">A US$0.05 por minuto. No entra en los totales de arriba ni incluye lo que cobra Twilio por la llamada telefónica. En las llamadas con IA el tiempo es el real; en el sitio es el máximo apartado.</p></section>
      <p className="mt-5 text-[11px] text-zinc-500">Precios aproximados (revisados {PRECIOS_REVISADOS}) en <code>lib/consumo/precios.ts</code>: verifícalos con cada proveedor. Una función con &ldquo;sin precio&rdquo; usa un modelo que no está en esa lista: sus tokens se cuentan, su costo no.</p>
    </>}
  </div>;
}
