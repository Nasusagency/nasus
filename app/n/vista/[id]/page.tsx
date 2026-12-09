import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { verificarTokenArticulo } from "@/lib/asistente/articulos-token";
import { articuloParaVista } from "@/lib/asistente/articulos-store";
import Marco, { ESTILO_ARTICULO, SIN_ENLACES } from "../../Marco";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vista previa", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Vista previa de un borrador: solo con el token HMAC que recibe el dueño por WhatsApp. */
export default async function VistaArticulo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t } = await searchParams;
  if (!verificarTokenArticulo("vista", id, typeof t === "string" ? t : "")) notFound();
  const a = await articuloParaVista(id);
  if (!a) notFound();
  return <Marco negocio={a.negocio}>
    <p className="mt-4 rounded-lg border border-[#c4a882]/40 bg-[#c4a882]/10 px-3 py-2 text-sm text-[#e5d3b8]">{a.estado === "publicado" ? "Este artículo ya está publicado." : "Vista previa: nadie más lo ve. Responde PUBLICAR o DESCARTAR en WhatsApp."}</p>
    <h1 className="mt-6 font-display text-3xl font-bold leading-tight sm:text-4xl">{a.titulo}</h1>
    <p className="mt-3 text-sm text-zinc-500">{a.descripcion}</p>
    <article className={ESTILO_ARTICULO}><ReactMarkdown disallowedElements={SIN_ENLACES} unwrapDisallowed>{a.cuerpo ?? ""}</ReactMarkdown></article>
  </Marco>;
}
