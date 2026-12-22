import { listarArticulos } from "@/lib/articulos/store";
import { enlacePublicacion, PLANTILLA_DIARIA } from "@/lib/noticiero/core";
import { leerAjustes, resumen } from "@/lib/noticiero/store";
import { listarPlantillas } from "@/lib/whatsapp/templates";
import { EmptyState } from "../_ui/EmptyState";
import Controles, { Copiar } from "./Controles";

export const dynamic = "force-dynamic";
const fecha = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", { dateStyle: "medium" });

export default async function NoticieroPage() {
  const notas = listarArticulos();
  const [ajustes, r, plantilla] = await Promise.all([
    leerAjustes().catch(() => null), resumen().catch(() => null),
    listarPlantillas().then((l) => l.find((p) => p.name === PLANTILLA_DIARIA.nombre && p.language === PLANTILLA_DIARIA.idioma)?.status ?? null, () => "?"),
  ]);
  const titulo = (slug: string) => notas.find((n) => n.slug === slug)?.titulo ?? slug;

  return <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
    <div className="mb-6">
      <p className="text-[10px] tracking-[.18em] text-[#8c6a3b]">WHATSAPP</p>
      <h1 className="text-2xl font-semibold text-zinc-950">Noticiero</h1>
      <p className="text-sm text-zinc-600">Quien pide por WhatsApp la noticia que vio en tus redes recibe la nota, tres pasos para aplicarla y queda en la lista. Sale cuando escribe SALIR. Si pide precios o cotizar, lo atiende ventas en el mismo chat.</p>
    </div>

    {!ajustes || !r ? <EmptyState title="No se pudo leer el noticiero" description="Falta aplicar la migración 0098 o la base no respondió." /> : <>
      <dl className="mb-6 grid grid-cols-3 gap-3">
        {[["En la lista", r.activos], ["Nuevos en 7 días", r.altas7], ["Se dieron de baja", r.bajas]].map(([k, v]) => <div key={k} className="rounded-2xl border border-zinc-200 bg-white p-4">
          <dt className="text-xs text-zinc-500">{k}</dt><dd className="mt-1 text-2xl font-semibold text-zinc-950">{v}</dd>
        </div>)}
      </dl>

      <section className="mb-8"><Controles ajustes={ajustes} plantilla={plantilla} /></section>

      <section className="mb-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-zinc-900">Qué nota los trajo</h2>
          {r.porNota.length ? <ul className="mt-3 divide-y divide-zinc-100 text-xs">{r.porNota.slice(0, 10).map(([slug, n]) => <li key={slug} className="flex justify-between gap-3 py-2"><span className="text-zinc-700">{titulo(slug)}</span><b className="text-zinc-900">{n}</b></li>)}</ul> : <p className="mt-3 text-xs text-zinc-500">Todavía nadie se registra.</p>}
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-zinc-900">Resúmenes de los últimos 7 días</h2>
          {r.envios.length ? <ul className="mt-3 divide-y divide-zinc-100 text-xs">{r.envios.map((e) => <li key={e.dia} className="flex justify-between gap-3 py-2"><span className="text-zinc-700">{fecha(e.dia)}</span><span><b className="text-zinc-900">{e.enviados}</b> enviados{e.fallidos ? ` · ${e.fallidos} con error` : ""}</span></li>)}</ul> : <p className="mt-3 text-xs text-zinc-500">Todavía no sale ninguno.</p>}
        </div>
      </section>
    </>}

    <section>
      <h2 className="mb-1 text-sm font-semibold text-zinc-900">Enlaces para tus publicaciones</h2>
      <p className="mb-3 text-xs text-zinc-500">Abren WhatsApp con el pedido ya escrito, así se sabe qué nota quieren. Úsalos en historias, bio o anuncios.</p>
      <ul className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">{notas.slice(0, 12).map((a) => <li key={a.slug} className="flex items-center justify-between gap-4 p-4">
        <div className="min-w-0"><p className="text-sm text-zinc-900">{a.titulo}</p><p className="mt-1 text-[11px] text-zinc-500">{fecha(a.fecha)} · {a.tipo === "noticia" ? "Noticia" : "Artículo"} · {a.pasos.length ? "con pasos escritos" : "los pasos los arma la IA"}</p></div>
        <Copiar texto={enlacePublicacion(a)} />
      </li>)}</ul>
    </section>
  </div>;
}
