import Link from "next/link";
import { listarCotizaciones } from "@/lib/cotizaciones/store";
import { mxn, totalOpcion } from "@/lib/cotizaciones/core";
import { ESTADOS } from "./estados";
import { fechaHoraMx } from "@/lib/format/fecha";
import { Badge } from "../_ui/Badge";
import { EmptyState } from "../_ui/EmptyState";

export const dynamic = "force-dynamic";


export default async function CotizacionesPage() {
  const cots = await listarCotizaciones();
  return <div className="p-6 lg:p-8 max-w-6xl mx-auto">
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div><p className="text-[10px] tracking-[.18em] text-[#8c6a3b]">COMERCIAL</p><h1 className="text-2xl font-semibold text-zinc-950">Cotizaciones</h1>
        <p className="text-sm text-zinc-600 max-w-2xl">Claude arma el borrador con el contexto del lead; tú pones precios, agregas la demo y apruebas. Al aprobar queda publicada en su enlace y la envías por correo y/o WhatsApp; aquí ves si la abrió y si respondió.</p></div>
      <div className="flex gap-2"><Link href="/admin/cotizaciones/anteriores" className="rounded-lg border border-zinc-300 px-4 py-2 text-xs text-zinc-700">Anteriores</Link><Link href="/admin/cotizaciones/nueva" className="rounded-lg bg-[#8c6a3b] px-4 py-2 text-xs text-white">Nueva cotización</Link></div>
    </div>
    {!cots.length ? <EmptyState title="Sin cotizaciones" description="Crea la primera desde un lead o con una descripción." /> :
      <div className="rounded-xl border border-zinc-200 overflow-hidden">{cots.map(c => {
        const totales = c.contenido.opciones.map(totalOpcion).filter(Boolean);
        const e = ESTADOS[c.estado];
        return <Link key={c.id} href={`/admin/cotizaciones/${c.id}`} className="flex flex-wrap items-center justify-between gap-3 border-t first:border-t-0 border-zinc-200 px-4 py-3 text-sm hover:bg-amber-50/40">
          <div className="min-w-0"><p className="font-medium text-zinc-900 break-words">{c.cliente} · <span className="text-zinc-600 font-normal">{c.contenido.titulo}</span></p>
            <p className="text-xs text-zinc-500">{totales.length ? totales.map(mxn).join(" / ") + " + IVA" : "—"} · v{c.version} · {c.origen === "whatsapp" ? "desde WhatsApp" : "manual"}{c.estado === "enviada" ? (c.respondio_at ? " · 💬 respondió" : c.vista_at ? " · 👀 la abrió" : " · sin abrir") : ""}</p></div>
          <div className="text-right"><Badge tone={e.tone}>{e.label}</Badge><time className="block text-[10px] text-zinc-500 mt-1">{fechaHoraMx(c.updated_at, true)}</time></div>
        </Link>;
      })}</div>}
  </div>;
}
