import type { Metadata } from "next";
import { ListaBlog } from "./_ui/Lista";
import { SITIO } from "@/lib/articulos/core";
import { listarArticulos } from "@/lib/articulos/store";

const TITULO = "Blog de Nasus: artículos y noticias de IA para empresas";
const DESCRIPCION = "Artículos y noticias sobre inteligencia artificial, WhatsApp, automatización y software a la medida, explicados para quien dirige una empresa.";

export const metadata: Metadata = {
  title: "Blog: artículos y noticias",
  description: DESCRIPCION,
  alternates: { canonical: "/articulos", types: { "application/rss+xml": "/articulos/feed.xml" } },
  openGraph: { title: TITULO, description: DESCRIPCION, type: "website", url: "/articulos", locale: "es_MX", siteName: "NASUS® Agency", images: ["/og-image.png"] },
};

export default function ArticulosPage() {
  const todos = listarArticulos();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Blog de Nasus",
    url: `${SITIO}/articulos`,
    inLanguage: "es-MX",
    publisher: { "@type": "Organization", name: "Nasus Agency", url: SITIO },
    blogPost: todos.slice(0, 20).map((a) => ({ "@type": a.tipo === "noticia" ? "NewsArticle" : "BlogPosting", headline: a.titulo, url: `${SITIO}/articulos/${a.slug}`, datePublished: a.fecha })),
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    <ListaBlog titulo="Artículos y noticias" intro="IA, automatización y software, explicados para quien dirige una empresa." articulos={todos} todos={todos} activa="todo" />
  </>;
}
