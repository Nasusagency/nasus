/* eslint-disable @next/next/no-html-link-for-pages -- enlaces <a> normales, igual que el resto de las páginas públicas de contenido (ver GuiaFrame). */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import GuiaFrame from "@/app/guia/GuiaFrame";
import { Meta } from "../_ui/Lista";
import { fechaLarga, relacionados, SITIO, TEMAS } from "@/lib/articulos/core";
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
      url: `/articulos/${a.slug}`, locale: "es_MX", siteName: "NASUS® Agency", images: ["/og-image.png"],
    },
    twitter: { card: "summary_large_image", title: a.titulo, description: a.descripcion, images: ["/og-image.png"] },
  };
}

const COMPONENTES: Components = {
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
      image: `${SITIO}/og-image.png`,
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

  return <GuiaFrame>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    <nav aria-label="Ruta" className="flex flex-wrap gap-x-2 text-sm text-zinc-500">
      <a href="/articulos" className="hover:text-[#c4a882] hover:underline">Blog</a>
      {seccionHref && <><span aria-hidden="true">/</span><a href={seccionHref} className="hover:text-[#c4a882] hover:underline">{seccionNombre}</a></>}
    </nav>
    <h1 className="mt-4 mb-4 font-display text-3xl font-bold leading-tight text-balance sm:text-4xl">{a.titulo}</h1>
    <Meta a={a} />
    {a.actualizado && a.actualizado !== a.fecha && <p className="mt-2 font-mono text-xs text-zinc-500">Actualizado el {fechaLarga(a.actualizado)}</p>}
    <article className="mt-8 space-y-4 text-base leading-7 text-zinc-300 [&_a]:text-[#c4a882] [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-zinc-100 [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-zinc-100 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_strong]:text-zinc-100 [&_td]:min-w-24 [&_td]:border-t [&_td]:border-zinc-800 [&_td]:px-3 [&_td]:py-3 [&_td]:align-top [&_td:first-child]:text-zinc-400 [&_th]:px-3 [&_th]:py-3 [&_th]:font-semibold [&_th]:text-zinc-100 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTES} disallowedElements={["img"]}>{a.cuerpo}</ReactMarkdown>
    </article>
    {a.fuentes.length > 0 && <section aria-labelledby="fuentes" className="mt-12 rounded-2xl border border-zinc-800 p-5">
      <h2 id="fuentes" className="font-semibold text-zinc-100">Fuentes</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {a.fuentes.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer" className="text-[#c4a882] underline underline-offset-4">{f.titulo}</a> <span className="text-zinc-500">({new URL(f.url).hostname.replace(/^www\./, "")})</span></li>)}
      </ul>
      {noticia && <p className="mt-4 text-xs text-zinc-500">Consultadas el {fechaLarga(a.actualizado || a.fecha)}. Precios y condiciones pueden cambiar: confírmalos en la fuente.</p>}
    </section>}
    <aside className="mt-12 rounded-2xl border border-zinc-800 p-5 text-zinc-300">
      ¿Quieres aplicar esto en tu empresa? <a href="/contacto" className="text-[#c4a882] underline underline-offset-4">Cuéntanos tu caso</a>.
    </aside>
    <section aria-labelledby="sigue" className="mt-12">
      <h2 id="sigue" className="font-display text-xl font-bold">Sigue leyendo</h2>
      <ul className="mt-4 divide-y divide-zinc-900">
        {relacionados(a, listarArticulos()).map((r) => <li key={r.slug} className="py-4">
          <a href={`/articulos/${r.slug}`} className="text-zinc-100 underline-offset-4 hover:text-[#c4a882] hover:underline">{r.titulo}</a>
          <div className="mt-1"><Meta a={r} /></div>
        </li>)}
      </ul>
    </section>
  </GuiaFrame>;
}
