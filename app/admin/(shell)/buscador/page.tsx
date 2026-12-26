import Link from "next/link";
import { leerSearchConsole, REVISAR_MAX } from "@/lib/google/search-console";
import { DIAS_SC, diasSc, type Fila } from "@/lib/google/search-console-core";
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

function Tabla({ titulo, filas, limpiar }: { titulo: string; filas: Fila[]; limpiar?: (s: string) => string }) {
  return <section className="rounded-2xl border border-zinc-200 bg-white p-4">
    <h2 className="text-sm font-semibold text-zinc-900">{titulo}</h2>
    {filas.length ? <div className="mt-2 overflow-x-auto"><table className="w-full text-left text-xs">
      <thead className="text-zinc-500"><tr><th scope="col" className="py-2 font-medium">&nbsp;</th><th scope="col" className="px-2 text-right font-medium">Clics</th><th scope="col" className="px-2 text-right font-medium">Vistas</th><th scope="col" className="text-right font-medium">Posición</th></tr></thead>
      <tbody className="divide-y divide-zinc-100">{filas.map((f) => <tr key={f.clave}><td className="max-w-0 break-words py-2 pr-2 text-zinc-800 [width:100%]">{limpiar ? limpiar(f.clave) : f.clave}</td><td className="px-2 text-right font-semibold text-zinc-900">{n(f.clics)}</td><td className="px-2 text-right text-zinc-600">{n(f.impresiones)}</td><td className="text-right text-zinc-600">{f.posicion}</td></tr>)}</tbody>
    </table></div> : <p className="mt-2 text-xs text-zinc-500">Google todavía no muestra datos en este periodo.</p>}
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
      <p className="mb-3 text-xs text-zinc-500">Del {r.datos.desde} al {r.datos.hasta}. Google tarda un par de días en publicar.</p>
      <dl className="mb-6 grid grid-cols-3 gap-3">
        {([["Clics", r.datos.actual.clics, r.datos.anterior.clics], ["Veces que apareciste", r.datos.actual.impresiones, r.datos.anterior.impresiones], ["Posición promedio", r.datos.actual.posicion, r.datos.anterior.posicion]] as const).map(([k, v, antes]) => <div key={k} className="rounded-2xl border border-zinc-200 bg-white p-4">
          <dt className="text-xs text-zinc-500">{k}</dt><dd className="mt-1 text-2xl font-semibold text-zinc-950">{n(v)}</dd><dd className="text-[11px] text-zinc-500">antes: {n(antes)}</dd>
        </div>)}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <Tabla titulo="Con qué te buscan" filas={r.datos.busquedas} />
        <Tabla titulo="Qué páginas traen gente" filas={r.datos.paginas} limpiar={(u) => u.replace(/^https?:\/\/(www\.)?nasus\.mx/, "") || "/"} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-zinc-900">¿Están en Google?</h2>
          <p className="mt-1 text-xs text-zinc-500">Revisa la portada, el Assistant y los artículos más nuevos ({REVISAR_MAX} páginas). Para pedir que indexe una, se hace en Search Console.</p>
          <Indexacion sitio="https://nasus.mx" />
        </section>
        <section className="rounded-2xl border border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-zinc-900">Sitemap</h2>
          {r.datos.sitemaps.length ? <ul className="mt-2 text-xs text-zinc-600">{r.datos.sitemaps.map((m) => <li key={m.ruta} className="break-all py-1">{m.ruta}<br />Leído: {m.leido?.slice(0, 10) ?? "todavía no"} · {m.errores} errores · {m.avisos} avisos</li>)}</ul> : <p className="mt-2 text-xs text-zinc-500">Google no tiene ninguno.</p>}
          <Sitemap />
        </section>
      </div>
      <div className="mt-6"><Conectar otra /></div>
    </>}
  </div>;
}
