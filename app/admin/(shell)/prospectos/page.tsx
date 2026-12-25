import Form from "next/form";
import Link from "next/link";
import { ESTATUS, POR_PAGINA, datosDe, leerFiltros, type Filtros } from "@/lib/prospectos/core";
import { conteosProspectos, listarProspectos } from "@/lib/prospectos/store";
import { botonClase } from "../_ui/boton";
import { chipClassName } from "../_ui/Chip";
import { EmptyState } from "../_ui/EmptyState";
import Acciones from "./Acciones";
import Importar from "./Importar";

export const dynamic = "force-dynamic";
const campo = "h-10 min-w-0 rounded-lg border border-zinc-300 bg-white px-3 text-zinc-800";
const num = (n: number) => n.toLocaleString("es-MX");

const liga = (f: Filtros, cambio: Partial<Filtros>) => {
  const x = { ...f, pagina: 1, ...cambio }, s = new URLSearchParams();
  for (const k of ["q", "sector", "estado", "estatus", "prioridad"] as const) if (x[k]) s.set(k, x[k]);
  if (x.tel) s.set("tel", "1");
  if (x.pagina > 1) s.set("p", String(x.pagina));
  return `/admin/prospectos${s.size ? `?${s}` : ""}`;
};

export default async function ProspectosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = leerFiltros(await searchParams);
  const [{ filas, total }, conteos] = await Promise.all([listarProspectos(f), conteosProspectos()]);
  const de = (c: "sector" | "estado") => conteos.filter((x) => x.campo === c).sort((a, b) => a.valor.localeCompare(b.valor, "es"));
  const nEstatus = new Map(conteos.filter((x) => x.campo === "estatus").map((x) => [x.valor, x.n])), todos = [...nEstatus.values()].reduce((s, n) => s + n, 0);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA)), filtrado = !!(f.q || f.sector || f.estado || f.estatus || f.prioridad || f.tel);
  return <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div><p className="text-[10px] tracking-[.18em] text-[#8c6a3b]">CONTACTOS</p><h1 className="text-2xl font-semibold text-zinc-950">Prospectos</h1>
        <p className="max-w-2xl text-sm text-zinc-600">Empresas de directorios públicos que todavía no han hablado contigo. Cuando una se interese, pásala a lead. No han dado permiso, así que no reciben correos ni WhatsApp masivos.</p></div>
      <div className="flex flex-wrap items-start gap-3"><Link href="/admin/prospectos/llamada" className={botonClase()}>Probar llamada con IA</Link><Importar /></div>
    </div>
    <nav aria-label="Estatus" className="mb-3 flex flex-wrap gap-2"><Link href={liga(f, { estatus: "" })} className={chipClassName(!f.estatus)}>Todos {num(todos)}</Link>{(Object.keys(ESTATUS) as Array<keyof typeof ESTATUS>).map((e) => <Link key={e} href={liga(f, { estatus: e })} className={chipClassName(f.estatus === e)}>{ESTATUS[e]} {num(nEstatus.get(e) ?? 0)}</Link>)}</nav>
    <Form action="/admin/prospectos" className="mb-4 grid grid-cols-2 gap-2 text-xs sm:flex sm:flex-wrap">
      {f.estatus && <input type="hidden" name="estatus" value={f.estatus} />}
      <input key={f.q} name="q" defaultValue={f.q} maxLength={80} aria-label="Buscar" placeholder="Empresa, correo, municipio o giro" className={`${campo} col-span-2 sm:w-72`} />
      <select key={`s${f.sector}`} name="sector" aria-label="Sector" defaultValue={f.sector} className={campo}><option value="">Sector: todos</option>{de("sector").map((x) => <option key={x.valor} value={x.valor}>{x.valor} ({num(x.n)})</option>)}</select>
      <select key={`e${f.estado}`} name="estado" aria-label="Estado" defaultValue={f.estado} className={campo}><option value="">Estado: todos</option>{de("estado").map((x) => <option key={x.valor} value={x.valor}>{x.valor} ({num(x.n)})</option>)}</select>
      <select key={`p${f.prioridad}`} name="prioridad" aria-label="Prioridad" defaultValue={f.prioridad} className={campo}><option value="">Prioridad: todas</option>{["A", "B", "C"].map((x) => <option key={x}>{x}</option>)}</select>
      <label className="flex h-10 items-center gap-2 px-1 text-zinc-800"><input key={`t${f.tel}`} type="checkbox" name="tel" value="1" defaultChecked={f.tel} /> Con teléfono</label>
      <button className={botonClase("primary")}>Filtrar</button>{filtrado && <Link href="/admin/prospectos" className={botonClase("ghost")}>Quitar filtros</Link>}
    </Form>
    <p className="mb-2 text-xs text-zinc-500">{num(total)} {total === 1 ? "empresa" : "empresas"}, primero las de mayor puntaje.</p>
    {filas.length ? <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">{filas.map((p) => <li key={p.id}><details className="group">
      <summary className="grid cursor-pointer list-none gap-x-4 gap-y-1 px-4 py-3 hover:bg-zinc-50 sm:grid-cols-[minmax(0,1fr)_14rem_9rem]">
        <span className="min-w-0"><b className="block truncate text-sm text-zinc-950">{p.empresa}</b><span className="block truncate text-xs text-zinc-600">{p.giro ?? p.sector}</span></span>
        <span className="truncate text-xs text-zinc-600">{[p.municipio, p.estado].filter(Boolean).join(", ")}</span>
        <span className="text-xs text-zinc-600">{p.lead_id ? <b className="text-emerald-700">Ya es lead</b> : ESTATUS[p.estatus]}{p.puntaje !== null && ` · ${p.puntaje} pts`}</span>
      </summary>
      <div className="space-y-3 border-t border-zinc-100 bg-zinc-50/60 px-4 py-4 text-sm">
        <dl className="grid gap-x-6 gap-y-1.5 text-zinc-800 sm:grid-cols-2">{datosDe(p).map(([t, v]) => <div key={t} className="flex min-w-0 gap-2"><dt className="shrink-0 text-zinc-500">{t}</dt><dd className="min-w-0 break-words">{t === "Teléfono" ? <a href={`tel:+${v.length === 10 ? `52${v}` : v}`} className="underline">{v}</a> : v}</dd></div>)}</dl>
        {p.telefono && !p.lead_id && p.estatus !== "descartado" && <Link href={`/admin/prospectos/llamada?id=${p.id}`} className={botonClase()}>Que le llame la IA</Link>}
        <Acciones p={{ id: p.id, estatus: p.estatus, nota: p.nota, telefono: p.telefono, lead_id: p.lead_id }} />
      </div>
    </details></li>)}</ul> : <EmptyState title={filtrado ? "Ninguna empresa con esos filtros" : "Todavía no hay prospectos"} description={filtrado ? "Quita alguno para ver más." : "Toca «Subir CSV» y elige tu archivo. Debe traer al menos las columnas Empresa y Correo."} />}
    {paginas > 1 && <nav aria-label="Páginas" className="mt-4 flex items-center justify-between text-sm text-zinc-600">
      {f.pagina > 1 ? <Link href={liga(f, { pagina: f.pagina - 1 })} className={botonClase()}>Anterior</Link> : <span />}
      <span>Página {num(f.pagina)} de {num(paginas)}</span>
      {f.pagina < paginas ? <Link href={liga(f, { pagina: f.pagina + 1 })} className={botonClase()}>Siguiente</Link> : <span />}
    </nav>}
  </div>;
}
