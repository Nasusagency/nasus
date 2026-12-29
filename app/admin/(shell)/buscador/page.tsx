import Link from "next/link";
import { leerSearchConsole } from "@/lib/google/search-console";
import { DIAS_SC, diasSc, enPalabras, llevaTuNombre, lugar, type Fila } from "@/lib/google/search-console-core";
import { chipClassName } from "../_ui/Chip";
import EncabezadoContenido from "../_ui/Contenido";
import { EmptyState } from "../_ui/EmptyState";
import { Conectar, Indexacion, Sitemap } from "./Controles";

export const dynamic = "force-dynamic";

const MOTIVOS: Record<string, [string, string]> = {
  sin_conectar: ["Falta conectar Search Console", "Entra con la cuenta de Google que tiene la propiedad de nasus.mx."],
  permiso_vencido: ["El permiso de Google venció", "Vuelve a conectarlo."],
  sin_propiedad: ["Esa cuenta no tiene nasus.mx", "Vuelve a conectar con la cuenta que ve nasus.mx en Search Console."],
  api_o_permiso: ["Google no dio acceso", "Activa «Google Search Console API» en Google Cloud y vuelve a intentar."],
  sin_credenciales: ["Faltan las llaves de Google", "Se usan GOOGLE_OAUTH_CLIENT_ID y GOOGLE_OAUTH_CLIENT_SECRET."],
};
const REGRESO: Record<string, string> = { ok: "Search Console conectado.", fallo: "Google no dio el permiso. Intenta otra vez y deja marcada la casilla.", cancelado: "Se canceló la conexión.", estado_invalido: "El enlace venció. Intenta otra vez.", sin_codigo: "Google no contestó completo. Intenta otra vez." };
const n = (x: number) => x.toLocaleString("es-MX");

const fecha = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
const pagina = (p: number) => { const l = lugar(p); return l ? `Página ${l.pagina}` : "—"; };
const A_LA_VISTA = 10;
const TONO = { primera: "bg-emerald-50 text-emerald-800", cerca: "bg-amber-50 text-amber-800", lejos: "bg-zinc-100 text-zinc-600" };

function Lugar({ posicion }: { posicion: number }) {
  const l = lugar(posicion);
  return l ? <span title={`Lugar ${posicion} en promedio`} className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] ${TONO[l.nivel]}`}><span className="sm:hidden">Pág.</span><span className="hidden sm:inline">Página</span> {l.pagina}</span> : <>—</>;
}

function Filas({ filas, que }: { filas: Fila[]; que: string }) {
  return <table className="w-full text-left text-xs">
    <thead className="text-zinc-500"><tr><th scope="col" className="py-2 font-medium">{que}</th><th scope="col" className="px-2 text-right font-medium">Saliste</th><th scope="col" className="px-2 text-right font-medium">Clics</th><th scope="col" className="text-right font-medium">Dónde</th></tr></thead>
    <tbody className="divide-y divide-zinc-100">{filas.map((f) => <tr key={f.clave}><td className="max-w-0 break-words py-2 pr-2 text-zinc-800 [width:100%]">{f.clave}</td><td className="px-2 text-right text-zinc-600">{n(f.impresiones)}</td><td className={`px-2 text-right ${f.clics ? "font-semibold text-zinc-900" : "text-zinc-400"}`}>{n(f.clics)}</td><td className="text-right"><Lugar posicion={f.posicion} /></td></tr>)}</tbody>
  </table>;
}

function Tabla({ titulo, nota, filas, que }: { titulo: string; nota: string; filas: Fila[]; que: string }) {
  const resto = filas.slice(A_LA_VISTA);
  return <section className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4">
    <h2 className="text-sm font-semibold text-zinc-900">{titulo}</h2>
    <p className="mt-1 text-xs text-zinc-500">{nota}</p>
    {filas.length ? <div className="mt-2"><Filas filas={filas.slice(0, A_LA_VISTA)} que={que} />
      {resto.length > 0 && <details className="mt-2"><summary className="cursor-pointer py-2 text-xs font-medium text-zinc-700">Ver las otras {n(resto.length)}</summary><Filas filas={resto} que={que} /></details>}
    </div> : <p className="mt-3 text-xs text-zinc-500">Todavía no hay ninguna en estos días.</p>}
  </section>;
}

export default async function BuscadorPage({ searchParams }: { searchParams: Promise<{ dias?: string; google?: string }> }) {
  const q = await searchParams;
  const dias = diasSc(q.dias);
  const r = await leerSearchConsole(dias);
  const [titulo, detalle] = (!r.ok && MOTIVOS[r.motivo]) || ["Google no respondió", "Intenta otra vez en unos minutos."];

  return <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
    <EncabezadoContenido actual="/admin/buscador">Lo que Google sabe de nasus.mx: con qué búsquedas apareces, cuántos entran y qué páginas faltan por indexar.</EncabezadoContenido>
    {q.google && REGRESO[q.google] && <p role="status" className="mb-4 rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-800">{REGRESO[q.google]}</p>}

    {!r.ok ? <><EmptyState title={titulo} description={detalle} /><div className="mt-4 text-center"><Conectar /></div></> : <>
      <div className="mb-5 flex gap-2">{DIAS_SC.map((d) => <Link key={d} href={{ pathname: "/admin/buscador", query: { dias: d } }} className={chipClassName(d === dias)}>{d} días</Link>)}</div>
      <section className="mb-4 rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-zinc-900">En pocas palabras</h2>
        {enPalabras(r.datos.actual, r.datos.anterior, r.datos.busquedas).map((t) => <p key={t} className="mt-2 text-sm text-zinc-700">{t}</p>)}
        <p className="mt-2 text-xs text-zinc-500">Del {fecha(r.datos.desde)} al {fecha(r.datos.hasta)}. Google publica con un par de días de retraso.</p>
      </section>
      <dl className="mb-4 grid grid-cols-3 gap-3">
        {([["Saliste en Google", n(r.datos.actual.impresiones), n(r.datos.anterior.impresiones)], ["Clics", n(r.datos.actual.clics), n(r.datos.anterior.clics)], ["Dónde sales en promedio", pagina(r.datos.actual.posicion), pagina(r.datos.anterior.posicion)]] as const).map(([k, v, antes]) => <div key={k} className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-3 sm:p-4">
          <dt className="text-xs text-zinc-500">{k}</dt><dd className="mt-1 text-lg font-semibold text-zinc-950 sm:text-2xl">{v}</dd><dd className="text-[11px] text-zinc-500">antes: {r.datos.anterior.impresiones ? antes : "sin datos"}</dd>
        </div>)}
      </dl>
      <p className="mb-4 text-xs text-zinc-500">Cada página de Google trae unos 10 resultados. <span className={`rounded-full px-2 py-0.5 ${TONO.primera}`}>Página 1</span> te ven. <span className={`rounded-full px-2 py-0.5 ${TONO.cerca}`}>Página 2</span> estás cerca. <span className={`rounded-full px-2 py-0.5 ${TONO.lejos}`}>Página 3 o más</span> casi nadie llega ahí.</p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Tabla titulo="Gente que todavía no te conoce" nota="Saliste en su búsqueda sin que escribieran tu nombre. De aquí salen los clientes nuevos." que="Buscaron" filas={r.datos.busquedas.filter((b) => !llevaTuNombre(b.clave))} />
        <div className="grid min-w-0 gap-4">
          <Tabla titulo="Escribieron «nasus»" nota="Ya te conocen, o buscaban al personaje de League of Legends." que="Buscaron" filas={r.datos.busquedas.filter((b) => llevaTuNombre(b.clave))} />
          <Tabla titulo="Qué páginas tuyas salen" nota="Incluye búsquedas que Google no enseña por privacidad, por eso no cuadra con las otras listas." que="Página" filas={r.datos.paginas} />
        </div>
      </div>
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-zinc-900">¿Están en Google?</h2>
          <p className="mt-1 text-xs text-zinc-500">Le pregunta a Google por cada página del sitio, empezando por las más importantes. Tarda un par de minutos.</p>
          <Indexacion sitio="https://nasus.mx" />
        </section>
        <section className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-zinc-900">Sitemap</h2>
          {r.datos.sitemaps.length ? <ul className="mt-2 text-xs text-zinc-600">{r.datos.sitemaps.map((m) => <li key={m.ruta} className="break-all py-1">{m.ruta}<br />Leído: {m.leido?.slice(0, 10) ?? "todavía no"} · {m.errores} errores · {m.avisos} avisos</li>)}</ul> : <p className="mt-2 text-xs text-zinc-500">Google no tiene ninguno.</p>}
          <Sitemap />
        </section>
      </div>
      <div className="mt-6"><Conectar otra /></div>
    </>}
  </div>;
}
