import { listarArticulos, leerCola } from "@/lib/articulos/store";
import { TEMAS } from "@/lib/articulos/core";
import EncabezadoContenido from "../_ui/Contenido";
import { periodoDe } from "@/lib/audiencia/periodo";
import { leerAudiencia } from "@/lib/audiencia/store";
import type { NotaAudiencia } from "@/lib/audiencia/core";
import { EmptyState } from "../_ui/EmptyState";
import { DIAS_VISITAS, visitasArticulos, type ResumenArticulo } from "@/lib/articulos/visitas";

const PRS_ABIERTOS = "https://github.com/Nasusagency/nasus/pulls";

/** Muse deja aquí un Doc por noticia. Solo abre con la cuenta de Google que tiene acceso. */
const CARPETA_MUSE = "https://drive.google.com/drive/folders/1kxXlz0CAQPMcMJMH-kUcYA-mXzmK6r5o";

// Se lee el disco en cada visita: un artículo recién fusionado aparece sin reconstruir nada a mano.
export const dynamic = "force-dynamic";

const fecha = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", { dateStyle: "medium" });

function Visitas({ v, p }: { v: ResumenArticulo | undefined; p: NotaAudiencia | undefined }) {
  const ia = v ? v.agentesUsuario + v.rastreadoresIa : 0, aperturas = v?.personas ?? 0;
  return <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-600">
    <span>{p?.personas ? <><b className="text-zinc-900">{p.personas}</b> {p.personas === 1 ? "persona la leyó" : "personas la leyeron"}{p.terminaron ? ` (${p.terminaron} hasta el final)` : ""}</> : "Sin lecturas de personas todavía"}</span>
    {!!p?.pidieron && <span><b className="text-zinc-900">{p.pidieron}</b> la {p.pidieron === 1 ? "pidió" : "pidieron"} por WhatsApp</span>}
    {!!p?.fuentes.length && <span>Llegan de: {p.fuentes.slice(0, 4).map(([f, n]) => `${f} ${n}`).join(" · ")}</span>}
    {ia > 0 && <span className="text-zinc-500">{ia} de IA{v!.agentesUsuario ? ` (${v!.agentesUsuario} pedidas por una persona)` : ""}</span>}
    {!!v?.buscadores && <span className="text-zinc-500">{v.buscadores} de buscadores</span>}
    {aperturas > 0 && <span className="text-zinc-500">{aperturas} aperturas (incluye robots que parecen navegador)</span>}
  </div>;
}

export default async function ArticulosAdminPage() {
  const publicados = listarArticulos();
  const [visitas, audiencia] = await Promise.all([visitasArticulos(), leerAudiencia(periodoDe(String(DIAS_VISITAS))).catch(() => null)]);
  const pendientes = leerCola().filter((e) => !e.hecho);

  return <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto">
    <EncabezadoContenido actual="/admin/articulos">Cada madrugada (2 a. m., hora de CDMX) Claude revisa las noticias que Muse dejó en Drive y la cola de artículos, y abre un pull request por cada texto. Al aprobarlo en GitHub se publica. Las noticias caducan: apruébalas el mismo día. Con 5 o más artículos por aprobar, deja de escribir de la cola hasta que los revises.</EncabezadoContenido>

    <div className="mb-8 flex flex-wrap gap-2 text-xs">
      <a href={PRS_ABIERTOS} target="_blank" rel="noopener noreferrer" className="ad-btn ad-btn-primary ad-btn-md">Revisar y aprobar en GitHub ↗</a>
      <a href={CARPETA_MUSE} target="_blank" rel="noopener noreferrer" className="ad-btn ad-btn-secondary ad-btn-md">Carpeta de Muse en Drive ↗</a>
      <a href="/articulos" target="_blank" rel="noopener noreferrer" className="ad-btn ad-btn-secondary ad-btn-md">Ver el blog público ↗</a>
    </div>

    <section className="mb-8">
      <h2 className="mb-1 text-sm font-semibold text-zinc-900">Publicados ({publicados.length})</h2>
      <p className="mb-3 text-xs text-zinc-500">{audiencia ? `En ${DIAS_VISITAS} días, ${audiencia.leyeronBlog} ${audiencia.leyeronBlog === 1 ? "persona leyó" : "personas leyeron"} el blog. No cuentan robots ni tus visitas.` : "Las lecturas no se pudieron leer (revisa la migración 0099)."} Las impresiones en Google (cuántas veces sale en resultados) se ven en Search Console.</p>
      {publicados.length === 0
        ? <EmptyState title="Todavía no hay artículos publicados" description="El primero llega como pull request en GitHub; al hacer merge aparece aquí y en /articulos." />
        : <ul className="space-y-3">{publicados.map((a) => <li key={a.slug} className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
          <a href={`/articulos/${a.slug}`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-zinc-900 underline-offset-4 hover:underline">{a.titulo}</a>
          <p className="mt-1 text-xs text-zinc-500">{a.descripcion}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
            <span>{fecha(a.fecha)}</span>
            <span className={`rounded-md px-2 py-0.5 ${a.tipo === "noticia" ? "bg-cyan-50 text-cyan-800" : "bg-zinc-100 text-zinc-600"}`}>{a.tipo === "noticia" ? `Noticia · ${a.fuentes.length} ${a.fuentes.length === 1 ? "fuente" : "fuentes"}` : a.tema ? TEMAS[a.tema] : "Artículo"}</span>
            {a.modelo && <span className="rounded-md bg-[#f7f5f0] px-2 py-0.5 uppercase tracking-wider text-[#76582f]">{a.modelo}</span>}
            {a.palabraClave && <span>«{a.palabraClave}»</span>}
          </p>
          {(visitas || audiencia) && <Visitas v={visitas?.get(a.slug)} p={audiencia?.notas.get(a.slug)} />}
        </li>)}</ul>}
    </section>

    <section>
      <h2 className="mb-1 text-sm font-semibold text-zinc-900">Siguientes en la cola ({pendientes.length})</h2>
      <p className="mb-3 text-xs text-zinc-500">Se escriben en este orden, máximo uno por noche; se salta los que ya tienen un pull request abierto. Para cambiarlo, edita content/articulos/cola.json.</p>
      {pendientes.length === 0
        ? <EmptyState title="La cola está vacía" description="Agrega palabras clave nuevas en content/articulos/cola.json o la tarea nocturna no tendrá qué escribir." compact />
        : <ol className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">{pendientes.map((e, i) => <li key={e.palabraClave} className="flex gap-3 px-4 py-3 text-xs text-zinc-700"><span className="w-5 shrink-0 font-mono text-zinc-400">{i + 1}</span><span>{e.palabraClave}</span></li>)}</ol>}
    </section>
  </div>;
}
