/* Piezas compartidas del blog. Enlaces <a> normales, igual que GuiaFrame. */
import GuiaFrame from "@/app/guia/GuiaFrame";
import { fechaLarga, minutosLectura, seccionesActivas, TEMAS, type Articulo } from "@/lib/articulos/core";

export function Etiqueta({ a }: { a: Articulo }) {
  const texto = a.tipo === "noticia" ? "Noticia" : a.tema ? TEMAS[a.tema] : "Artículo";
  return <span className={a.tipo === "noticia" ? "text-[#00f2ff]" : "text-[#c4a882]"}>{texto}</span>;
}

export function Meta({ a }: { a: Articulo }) {
  return <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-zinc-500">
    <Etiqueta a={a} />
    <time dateTime={a.fecha}>{fechaLarga(a.fecha)}</time>
    <span>{minutosLectura(a.cuerpo)} min de lectura</span>
  </p>;
}

/** Tarjeta: el título lleva el enlace y su área cubre toda la tarjeta. */
export function Tarjeta({ a, grande = false }: { a: Articulo; grande?: boolean }) {
  return <article className={`group relative rounded-2xl border border-zinc-800 transition-colors hover:border-[#c4a882] ${grande ? "p-6 sm:p-8 sm:col-span-2" : "p-5"}`}>
    <Meta a={a} />
    <h2 className={`mt-3 font-display font-bold leading-snug text-zinc-100 text-balance group-hover:text-[#c4a882] ${grande ? "text-2xl sm:text-3xl" : "text-lg"}`}>
      <a href={`/articulos/${a.slug}`} className="after:absolute after:inset-0 after:rounded-2xl">{a.titulo}</a>
    </h2>
    <p className={`mt-2 text-zinc-400 ${grande ? "text-base" : "text-sm"}`}>{a.descripcion}</p>
  </article>;
}

export function ListaBlog({ titulo, intro, articulos, todos, activa }: { titulo: string; intro: string; articulos: Articulo[]; todos: Articulo[]; activa: string }) {
  const chip = (id: string, nombre: string, href: string) => <a key={id} href={href} aria-current={activa === id ? "page" : undefined}
    className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm transition-colors ${activa === id ? "border-[#c4a882] text-[#c4a882]" : "border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-100"}`}>{nombre}</a>;
  return <GuiaFrame>
    <h1 className="font-display text-3xl font-bold sm:text-4xl">{titulo}</h1>
    <p className="mt-3 text-zinc-400">{intro}</p>
    <nav aria-label="Secciones del blog" className="mt-7 flex flex-wrap gap-2">
      {chip("todo", "Todo", "/articulos")}
      {seccionesActivas(todos).map((s) => chip(s.id, s.nombre, `/articulos/tema/${s.id}`))}
    </nav>
    <div className="mt-8 grid gap-4 sm:grid-cols-2">
      {articulos.map((a, i) => <Tarjeta key={a.slug} a={a} grande={i === 0} />)}
    </div>
    <p className="mt-10 text-sm text-zinc-500">¿Usas un lector de noticias? <a href="/articulos/feed.xml" className="text-[#c4a882] underline-offset-4 hover:underline">Suscríbete por RSS</a>.</p>
  </GuiaFrame>;
}
