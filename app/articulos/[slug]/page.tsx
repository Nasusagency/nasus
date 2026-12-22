/* eslint-disable @next/next/no-html-link-for-pages -- enlaces <a> normales, igual que el resto de las páginas públicas de contenido (ver GuiaFrame). */
import type { Metadata } from "next";
import { isValidElement } from "react";
import { notFound } from "next/navigation";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import GuiaFrame from "@/app/guia/GuiaFrame";
import { EstilosBlog, Meta, Tarjeta } from "../_ui/Lista";
import { Portada } from "../_ui/Portada";
import Compartir from "../_ui/Compartir";
import PorWhatsapp from "../_ui/PorWhatsapp";
import { enlacePublicacion } from "@/lib/noticiero/core";
import { ancla, fechaLarga, indice, relacionados, SITIO, TEMAS } from "@/lib/articulos/core";
import { listarArticulos, obtenerArticulo } from "@/lib/articulos/store";

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return listarArticulos().map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const a = obtenerArticulo(slug);
  if (!a) return { title: "Artículo no encontrado", robots: { index: false } };
  return {
    title: a.titulo,
    description: a.descripcion,
    alternates: { canonical: `/articulos/${a.slug}`, types: { "application/rss+xml": "/articulos/feed.xml" } },
    openGraph: {
      title: a.titulo, description: a.descripcion, type: "article", publishedTime: a.fecha, modifiedTime: a.actualizado || a.fecha,
      url: `/articulos/${a.slug}`, locale: "es_MX", siteName: "NASUS® Agency",
    },
    // La imagen sale de opengraph-image.tsx (la portada del artículo con su título).
    twitter: { card: "summary_large_image", title: a.titulo, description: a.descripcion },
  };
}

const textoDe = (n: React.ReactNode): string => typeof n === "string" || typeof n === "number" ? String(n)
  : Array.isArray(n) ? n.map(textoDe).join("")
  : isValidElement<{ children?: React.ReactNode }>(n) ? textoDe(n.props.children) : "";

const COMPONENTES: Components = {
  h2: ({ children }) => <h2 id={ancla(textoDe(children))}>{children}</h2>,
  // Los enlaces externos abren aparte y sin pasar referencia; los internos, normales.
  a: ({ href, children }) => /^https?:/i.test(href ?? "") && !href!.startsWith(`${SITIO}/`)
    ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
    : <a href={href}>{children}</a>,
  // En celular la tabla se desliza dentro de su caja, no mueve la página.
  table: ({ children }) => <div className="overflow-x-auto rounded-xl border border-zinc-800" role="region" aria-label="Tabla" tabIndex={0}><table className="w-full border-collapse text-left text-sm">{children}</table></div>,
};

export default async function ArticuloPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const a = obtenerArticulo(slug);
  if (!a) notFound();
  const noticia = a.tipo === "noticia";
  const url = `${SITIO}/articulos/${a.slug}`;
  const seccionHref = noticia ? "/articulos/tema/noticias" : a.tema ? `/articulos/tema/${a.tema}` : null;
  const seccionNombre = noticia ? "Noticias" : a.tema ? TEMAS[a.tema] : null;
  const nasus = { "@type": "Organization", name: "Nasus Agency", url: SITIO };

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": noticia ? "NewsArticle" : "Article",
      headline: a.titulo,
      description: a.descripcion,
      datePublished: a.fecha,
      dateModified: a.actualizado || a.fecha,
      image: a.imagen ? `${SITIO}${a.imagen}` : `${url}/opengraph-image`,
      inLanguage: "es-MX",
      mainEntityOfPage: url,
      author: nasus,
      publisher: nasus,
      ...(a.fuentes.length ? { citation: a.fuentes.map((f) => f.url) } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Blog", item: `${SITIO}/articulos` },
        ...(seccionHref ? [{ "@type": "ListItem", position: 2, name: seccionNombre, item: `${SITIO}${seccionHref}` }] : []),
        { "@type": "ListItem", position: seccionHref ? 3 : 2, name: a.titulo, item: url },
      ],
    },
  ];

  const secciones = indice(a.cuerpo);
  return <GuiaFrame ancho>
    <EstilosBlog />
    <div className="blog-progreso" aria-hidden="true" />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    <header className="blog-sube">
      <nav aria-label="Ruta" className="flex flex-wrap gap-x-2 text-sm text-zinc-500">
        <a href="/articulos" className="hover:text-[#c4a882] hover:underline">Blog</a>
        {seccionHref && <><span aria-hidden="true">/</span><a href={seccionHref} className="hover:text-[#c4a882] hover:underline">{seccionNombre}</a></>}
      </nav>
      <h1 className="mt-5 max-w-4xl font-display text-[2rem] font-bold leading-[1.12] text-balance sm:text-5xl">{a.titulo}</h1>
      <p className="mt-5 max-w-3xl leading-7 text-zinc-400 sm:text-lg sm:leading-8">{a.descripcion}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Meta a={a} />
        {a.actualizado && a.actualizado !== a.fecha && <p className="text-xs text-zinc-500">Actualizado el {fechaLarga(a.actualizado)}</p>}
      </div>
    </header>
    <Portada a={a} prioridad className="mt-8 aspect-video rounded-2xl sm:aspect-[21/9] sm:rounded-3xl" />
    <div className="mt-10 lg:mt-14 lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-16">
      <div className="min-w-0 max-w-3xl">
        <article className="blog-texto">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTES} disallowedElements={["img"]}>{a.cuerpo.replace(/(\d) %/g, "$1\u00a0%")}</ReactMarkdown>
        </article>
        <PorWhatsapp href={enlacePublicacion(a)} />
        {a.fuentes.length > 0 && <section aria-labelledby="fuentes" className="mt-14 rounded-2xl border border-zinc-800 p-5 sm:p-6">
          <h2 id="fuentes" className="font-display text-lg font-bold text-zinc-100">Fuentes</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {a.fuentes.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer" className="blog-enlace text-[#c4a882]">{f.titulo}</a> <span className="text-zinc-500">({new URL(f.url).hostname.replace(/^www\./, "")})</span></li>)}
          </ul>
          {noticia && <p className="mt-5 text-xs leading-5 text-zinc-500">Consultadas el {fechaLarga(a.actualizado || a.fecha)}. Precios y condiciones pueden cambiar: confírmalos en la fuente.</p>}
        </section>}
      </div>
      <aside className="mt-10 lg:mt-0">
        <div className="lg:sticky lg:top-10">
          {secciones.length > 1 && <nav aria-label="En este artículo" className="blog-indice mb-8 max-lg:hidden">
            <p className="mb-3 font-display text-sm font-bold text-zinc-100">En este artículo</p>
            <ul>{secciones.map((x) => <li key={x.id}><a href={`#${x.id}`}>{x.texto}</a></li>)}</ul>
          </nav>}
          <Compartir url={url} titulo={a.titulo} />
        </div>
      </aside>
    </div>
    <section className="blog-cta mt-16 overflow-hidden rounded-2xl bg-[#c4a882] p-6 text-[#0d0d14] sm:rounded-3xl sm:p-10 md:flex md:items-center md:justify-between md:gap-10">
      <p className="font-display text-2xl font-bold leading-tight text-balance sm:text-3xl">¿Quieres aplicar esto en tu empresa?</p>
      <a href="/contacto" className="mi-cta mi-press mt-5 inline-flex min-h-12 shrink-0 items-center gap-2 rounded-lg bg-[#0d0d14] px-6 text-sm font-bold text-[#fbf6ea] [--mi-brillo:rgba(196,168,130,.35)] md:mt-0">Cuéntanos tu caso <span className="mi-flecha" aria-hidden="true">→</span></a>
    </section>
    <section aria-labelledby="sigue" className="mt-16">
      <h2 id="sigue" className="font-display text-2xl font-bold">Sigue leyendo</h2>
      <div className="mt-6 grid gap-x-6 gap-y-7 sm:grid-cols-3">
        {relacionados(a, listarArticulos()).map((r) => <Tarjeta key={r.slug} a={r} nivel="h3" />)}
      </div>
    </section>
  </GuiaFrame>;
}
