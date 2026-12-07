import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { articulosPublicados, negocioPublico } from "@/lib/asistente/articulos-store";
import Marco from "../Marco";

export const dynamic = "force-dynamic";
type Params = { negocio: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const n = await negocioPublico((await params).negocio);
  if (!n) return { title: "No encontrado", robots: { index: false } };
  return { title: `Artículos de ${n.nombre}`, alternates: { canonical: `/n/${n.slug_publico}` } };
}

export default async function NegocioPage({ params }: { params: Promise<Params> }) {
  const n = await negocioPublico((await params).negocio);
  if (!n) notFound();
  const arts = await articulosPublicados(n.id);
  if (!arts.length) notFound();
  return <Marco negocio={n.nombre}>
    <h1 className="mt-3 font-display text-3xl font-bold">Artículos</h1>
    <ul className="mt-8 space-y-6">{arts.map((a) => <li key={a.id}>
      <a href={`/n/${n.slug_publico}/${a.slug}`} className="text-lg font-semibold text-zinc-100 hover:underline">{a.titulo}</a>
      <p className="mt-1 text-sm text-zinc-400">{a.descripcion}</p>
    </li>)}</ul>
  </Marco>;
}
