import { getAsistenteAdmin } from "@/lib/admin/asistente-data";
import { EmptyState } from "../_ui/EmptyState";
import Acciones from "./Acciones";
import AnunciosArticulos from "./Anuncios";
import Solicitudes from "./Solicitudes";

const fecha = (iso: string) => new Date(iso).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const n = (v: number) => v.toLocaleString("es-MX");
const PLAN: Record<string, string> = { basica: "Básica", pro: "Pro", promax: "Pro Max" };
const ESTADO: Record<string, string> = { prueba: "En prueba", activo: "Activo", vencido: "Vencido" };
const TARJETA: Record<string, string> = { authorized: "tarjeta ✓", pending: "tarjeta pendiente", paused: "pago pausado", cancelled: "cancelada" };
const origen = (a: Record<string, string> | null) => a ? [a.canal, a.campaign, a.referrer && !a.campaign ? a.referrer : null].filter(Boolean).join(" · ") || "directo" : "sin dato";

export default async function AsistentePage() {
  const data = await getAsistenteAdmin();
  const activos = data?.espacios.filter((e) => e.estado === "activo").length ?? 0;
  const prueba = data?.espacios.filter((e) => e.estado === "prueba").length ?? 0;
  return <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
    <div className="mb-6"><p className="text-[10px] tracking-[.18em] text-[#8c6a3b]">NASUS ASSISTANT</p><h1 className="text-2xl font-semibold text-zinc-950">Pruebas y clientes</h1>
      <p className="text-sm text-zinc-600">Quién se registró, de dónde llegó, cuánto usa y cuánto cuesta en IA (30 días). Activar plan no cobra: úsalo para pagos manuales.</p></div>
    {!data ? <EmptyState title="No se pudo leer" description="Revisa que las migraciones 0039–0041 estén aplicadas." /> : <>
      <div className="mb-5 grid grid-cols-3 gap-3">{[["En prueba", prueba], ["Activos", activos], ["Registrados sin empezar", data.altas.length]].map(([l, v]) =>
        <div key={String(l)} className="rounded-2xl border border-zinc-200 bg-white p-4"><p className="text-[10px] uppercase tracking-wider text-zinc-500">{l}</p><p className="mt-1 text-2xl font-semibold text-zinc-950">{v}</p></div>)}</div>
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-zinc-900">Espacios</h2>
        {data.espacios.length ? <ul className="mt-3 divide-y divide-zinc-100">{data.espacios.map((e) => <li key={e.id} className="py-3 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-900">{e.nombre} <span className="ml-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-normal text-zinc-600">{ESTADO[e.estado] ?? e.estado} · {PLAN[e.plan] ?? e.plan}{e.mp_estado ? ` · ${TARJETA[e.mp_estado] ?? e.mp_estado}` : ""}</span></p>
              <p className="mt-1 text-zinc-500">{e.dueno ? `+${e.dueno}` : "sin dueño"} · registro {e.registro_origen === "web" ? "web" : "WhatsApp"} · {fecha(e.created_at)} · llegó de: <b className="text-zinc-700">{origen(e.atribucion)}</b></p>
              <p className="mt-1 text-zinc-500">{e.sector ? `${e.sector.slice(0, 90)} · ` : ""}{n(e.movimientos)} movimientos · {e.miembros} persona(s) · {n(e.llamadasIa)} llamadas IA · {n(e.tokens)} tokens · {e.estado === "prueba" ? `vence ${fecha(e.prueba_vence_at)}` : ""}</p>
              {e.cancelado_at && <p className="mt-1 text-amber-700">Canceló {fecha(e.cancelado_at)} · seguimiento +2 días: {e.seguimiento_2d_at ? "enviado/omitido" : "pendiente"} · +15 días: {e.reactivado_at ? "reactivó" : e.seguimiento_15d_at ? "enviado/omitido" : "pendiente"}</p>}
            </div>
            <div className="flex flex-col items-end gap-2">
              <a href={`/asistente/${e.token}`} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-700">Abrir tablero ↗</a>
              <Acciones id={e.id} plan={e.plan} estado={e.estado} />
            </div>
          </div>
          {e.solicitudes.length > 0 && <Solicitudes id={e.id} solicitudes={e.solicitudes.map((x) => ({ servicio: x.servicio, dato: x.dato, nota: x.nota, fecha: fecha(x.updated_at) }))} />}
          {(e.plan === "promax" || e.meta_ad_account_id || e.google_ads_customer_id || e.articulos.length > 0 || e.solicitudes.length > 0) && <AnunciosArticulos id={e.id} meta={e.meta_ad_account_id ?? e.solicitudes.find((x) => x.servicio === "meta_ads")?.dato ?? null} google={e.google_ads_customer_id ?? e.solicitudes.find((x) => x.servicio === "google_ads")?.dato ?? null} syncAt={e.anuncios_sync_at} error={e.anuncios_error}
            articulos={e.articulos.map((a) => ({ id: a.id, titulo: a.titulo, tema: a.tema, estado: a.estado, url: a.estado === "publicado" && a.slug && e.slug_publico ? `/n/${e.slug_publico}/${a.slug}` : null }))} />}
          </li>)}</ul> : <p className="mt-3 text-xs text-zinc-400">Todavía nadie ha empezado una prueba.</p>}
      </section>
      <section className="mt-5 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-zinc-900">Registrados que aún no escriben al WhatsApp</h2>
        {data.altas.length ? <ul className="mt-3 divide-y divide-zinc-100">{data.altas.map((a) => <li key={a.numero} className="flex flex-wrap justify-between gap-2 py-2 text-xs"><span className="font-mono text-zinc-800">+{a.numero}</span><span className="text-zinc-500">{a.origen === "web" ? "web" : "WhatsApp"} · {origen(a.atribucion)}{a.tarjeta ? ` · ${TARJETA[a.tarjeta] ?? a.tarjeta}` : ""} · {fecha(a.updated_at)}</span></li>)}</ul> : <p className="mt-3 text-xs text-zinc-400">Nadie pendiente.</p>}
      </section>
    </>}
  </div>;
}
