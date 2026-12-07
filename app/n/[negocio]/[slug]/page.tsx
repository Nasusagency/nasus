import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { articuloPublicado, negocioPublico } from "@/lib/asistente/articulos-store";
import Marco, { ESTILO_ARTICULO, SIN_ENLACES } from "../../Marco";

export const dynamic = "force-dynamic";
type Params = { negocio: string; slug: string };

async function cargar(p: Params) {
  const n = await negocioPublico(p.negocio);
  const a = n ? await articuloPublicado(n.id, p.slug) : null;
  return n && a ? { n, a } : null;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const r = await cargar(await params);
  if (!r) return { title: "No encontrado", robots: { index: false } };
  const url = `/n/${r.n.slug_publico}/${r.a.slug}`;
  return {
    title: `${r.a.titulo} · ${r.n.nombre}`, description: r.a.descripcion ?? undefined, alternates: { canonical: url },
    openGraph: { title: r.a.titulo ?? undefined, description: r.a.descripcion ?? undefined, type: "article", publishedTime: r.a.publicado_at ?? undefined, url },
  };
}

export default async function ArticuloNegocio({ params }: { params: Promise<Params> }) {
  const r = await cargar(await params);
  if (!r) notFound();
  const { n, a } = r;
  const fecha = (a.publicado_at ?? a.created_at).slice(0, 10);
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Article", headline: a.titulo, description: a.descripcion, datePublished: fecha, inLanguage: "es-MX",
    mainEntityOfPage: `https://nasus.mx/n/${n.slug_publico}/${a.slug}`, author: { "@type": "Organization", name: n.nombre }, publisher: { "@type": "Organization", name: n.nombre },
  };
  return <Marco negocio={n.nombre} href={`/n/${n.slug_publico}`}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">{a.titulo}</h1>
    <time dateTime={fecha} className="mt-3 block font-mono text-xs text-zinc-600">{fecha}</time>
    <article className={ESTILO_ARTICULO}><ReactMarkdown disallowedElements={SIN_ENLACES} unwrapDisallowed>{a.cuerpo ?? ""}</ReactMarkdown></article>
  </Marco>;
}
