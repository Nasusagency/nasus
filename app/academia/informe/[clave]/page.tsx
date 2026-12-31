import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { deEnlace } from "@/lib/academia/resultado-store";
import Imprimir from "../../_ui/Imprimir";
import Resultado from "../../_ui/Resultado";

const titulo = "Cómo fue el juego", texto = "Lo que pasó, con qué se demuestra y qué sigue.";
/** Al mandar el enlace por WhatsApp solo se ve esto: nunca de quién es. */
export const metadata: Metadata = { title: titulo, description: texto, robots: { index: false, follow: false }, referrer: "no-referrer", openGraph: { title: titulo, description: texto, images: [] }, twitter: { card: "summary", title: titulo, description: texto, images: [] } };
export const dynamic = "force-dynamic";

/**
 * El resultado completo de una persona, para su mamá, su papá o su tutor o, si ya es mayor de edad, para ella. Entra quien tenga el
 * enlace; quien guía lo puede apagar y se borra con la partida.
 */
export default async function Page({ params }: { params: Promise<{ clave: string }> }) {
  const h = await deEnlace((await params).clave); if (!h) notFound();
  return <main className="mx-auto min-h-dvh w-full max-w-5xl px-5 py-10 text-[#f6f3ec] sm:py-14" style={{ "--club": h.club.color } as CSSProperties}><Resultado h={h} pie={<div className="mt-5"><Imprimir tono="noche" /></div>} /></main>;
}
