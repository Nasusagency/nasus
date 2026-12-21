import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListaBlog } from "../../_ui/Lista";
import { seccion, seccionesActivas } from "@/lib/articulos/core";
import { listarArticulos } from "@/lib/articulos/store";

type Params = { tema: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return seccionesActivas(listarArticulos()).map((s) => ({ tema: s.id }));
}

const intro = (id: string, nombre: string) => id === "noticias"
  ? "Lanzamientos y cambios de IA, con sus fuentes y lo que significan para una empresa."
  : `Artículos de Nasus sobre ${nombre === "WhatsApp" ? nombre : nombre.toLowerCase()} para empresas.`;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { tema } = await params;
  const s = seccion(tema);
  if (!s) return { title: "Sección no encontrada", robots: { index: false } };
  const title = `${s.nombre}: blog`;
  const description = intro(tema, s.nombre);
  const url = `/articulos/tema/${tema}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title: `${s.nombre} | Blog de Nasus`, description, type: "website", url, locale: "es_MX", images: ["/og-image.png"] } };
}

export default async function TemaPage({ params }: { params: Promise<Params> }) {
  const { tema } = await params;
  const s = seccion(tema);
  if (!s) notFound();
  const todos = listarArticulos();
  return <ListaBlog titulo={s.nombre} intro={intro(tema, s.nombre)} articulos={todos.filter(s.incluye)} todos={todos} activa={tema} />;
}
