/* Piezas compartidas del blog. Enlaces <a> normales, igual que GuiaFrame. */
import GuiaFrame from "@/app/guia/GuiaFrame";
import { fechaCorta, fechaLarga, minutosLectura, seccionesActivas, TEMAS, type Articulo } from "@/lib/articulos/core";
import { Portada } from "./Portada";

/**
 * Paso animado entre páginas del blog. La regla es por documento, así que va
 * aquí y no en globals.css: el resto del sitio y el admin no cambian. Los
 * navegadores que no la conocen simplemente cargan la página como siempre.
 */
export function EstilosBlog() {
  return <style>{`@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}::view-transition-group(*){animation-duration:.42s;animation-timing-function:cubic-bezier(.16,1,.3,1)}::view-transition-old(root),::view-transition-new(root){animation-duration:.22s}}`}</style>;
}

export function Etiqueta({ a }: { a: Articulo }) {
  const texto = a.tipo === "noticia" ? "Noticia" : a.tema ? TEMAS[a.tema] : "Artículo";
  return <span className={a.tipo === "noticia" ? "text-[#00f2ff]" : "text-[#c4a882]"}>{texto}</span>;
}

export function Meta({ a, corta = false }: { a: Articulo; corta?: boolean }) {
  return <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
    <Etiqueta a={a} />
    <time dateTime={a.fecha} className={corta ? "max-sm:hidden" : undefined}>{corta ? fechaCorta(a.fecha) : fechaLarga(a.fecha)}</time>
    <span>{minutosLectura(a.cuerpo)} min{corta ? "" : " de lectura"}</span>
  </p>;
}

/** El título lleva el enlace y su área cubre toda la tarjeta. En celular es una fila compacta. */
export function Tarjeta({ a, nivel: H = "h2" }: { a: Articulo; nivel?: "h2" | "h3" }) {
  return <article className="blog-entra group relative flex items-start gap-4 sm:block">
    <Portada a={a} className="aspect-square w-28 shrink-0 rounded-xl sm:aspect-video sm:w-full sm:rounded-2xl" />
    <div className="min-w-0 sm:mt-4">
      <Meta a={a} corta />
      <H className="mt-1.5 font-display text-lg font-bold leading-snug text-zinc-100 sm:mt-2 sm:text-xl">
        <a href={`/articulos/${a.slug}`} className="after:absolute after:inset-0 after:rounded-2xl"><span className="blog-titulo">{a.titulo}</span></a>
      </H>
      <p className="mt-2 text-sm leading-6 text-zinc-400 max-sm:hidden">{a.descripcion}</p>
    </div>
  </article>;
}

function Destacado({ a }: { a: Articulo }) {
  return <article className="group relative grid gap-5 lg:grid-cols-[1.45fr_1fr] lg:items-center lg:gap-10">
    <Portada a={a} prioridad className="aspect-video rounded-2xl sm:rounded-3xl" />
    <div>
      <Meta a={a} />
      <h2 className="mt-3 font-display text-2xl font-bold leading-tight text-zinc-100 text-balance sm:text-4xl">
        <a href={`/articulos/${a.slug}`} className="after:absolute after:inset-0 after:rounded-3xl"><span className="blog-titulo">{a.titulo}</span></a>
      </h2>
      <p className="mt-4 leading-7 text-zinc-400">{a.descripcion}</p>
    </div>
  </article>;
}

export function ListaBlog({ titulo, intro, articulos, todos, activa }: { titulo: string; intro: string; articulos: Articulo[]; todos: Articulo[]; activa: string }) {
  const chip = (id: string, nombre: string, href: string) => <a key={id} href={href} aria-current={activa === id ? "page" : undefined}
    className={`mi-press relative isolate inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm ${activa === id ? "font-bold text-[#0d0d14]" : "text-zinc-400 transition-colors hover:text-zinc-100"}`}>
    {/* La pastilla se desliza de una sección a otra al cambiar de página. */}
    {activa === id && <span aria-hidden="true" className="absolute inset-0 -z-10 rounded-full bg-[#c4a882]" style={{ viewTransitionName: "blog-pastilla" }} />}
    {nombre}
  </a>;
  const [primero, ...resto] = articulos;
  return <GuiaFrame ancho>
    <EstilosBlog />
    <header className="blog-sube">
      <h1 className="font-display text-4xl font-bold leading-none sm:text-6xl">{titulo}</h1>
      <p className="mt-4 max-w-2xl leading-7 text-zinc-400 sm:text-lg">{intro}</p>
    </header>
    <nav aria-label="Secciones del blog" className="blog-chips -mx-5 mt-8 flex gap-1 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
      {chip("todo", "Todo", "/articulos")}
      {seccionesActivas(todos).map((s) => chip(s.id, s.nombre, `/articulos/tema/${s.id}`))}
    </nav>
    {primero && <div className="mt-8 sm:mt-10"><Destacado a={primero} /></div>}
    <div className="mt-10 grid gap-x-6 gap-y-6 sm:mt-16 sm:grid-cols-2 sm:gap-y-12 lg:grid-cols-3">
      {resto.map((a) => <Tarjeta key={a.slug} a={a} />)}
    </div>
    <p className="mt-14 text-sm text-zinc-500">¿Usas un lector de noticias? <a href="/articulos/feed.xml" className="blog-enlace text-[#c4a882]">Suscríbete por RSS</a>.</p>
  </GuiaFrame>;
}
