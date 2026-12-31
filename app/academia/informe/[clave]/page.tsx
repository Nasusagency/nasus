import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { deEnlace } from "@/lib/academia/resultado-store";
import Avance from "../../_ui/Avance";
import Imprimir from "../../_ui/Imprimir";
import Resultado from "../../_ui/Resultado";

const titulo = "Cómo va el juego", texto = "Una decisión de cada semana para platicarla y, al terminar, el resultado completo.";
/** Al mandar el enlace por WhatsApp solo se ve esto: nunca de quién es. */
export const metadata: Metadata = { title: titulo, description: texto, robots: { index: false, follow: false }, referrer: "no-referrer", openGraph: { title: titulo, description: texto, images: [] }, twitter: { card: "summary", title: titulo, description: texto, images: [] } };
export const dynamic = "force-dynamic";

/**
 * Para su mamá, su papá o su tutor o, si ya es mayor de edad, para esa misma persona. Mientras juegan enseña una decisión de cada semana
 * y, al terminar, el resultado completo. Entra quien tenga el enlace; quien guía lo puede apagar y se borra con la partida.
 */
export default async function Page({ params }: { params: Promise<{ clave: string }> }) {
  const x = await deEnlace((await params).clave); if (!x) notFound(); const { club } = "hoja" in x ? x.hoja : x.avance;
  return <main className="mx-auto min-h-dvh w-full max-w-5xl px-5 py-10 text-[#f6f3ec] sm:py-14" style={{ "--club": club.color } as CSSProperties}>{"hoja" in x ? <Resultado h={x.hoja} pie={<div className="mt-5"><Imprimir tono="noche" /></div>} /> : <Avance h={x.avance} />}</main>;
}
