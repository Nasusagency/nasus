import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { esCodigo } from "@/lib/academia/semana-store";
import Semana from "./Semana";

export const metadata: Metadata = { title: "El club", robots: { index: false, follow: false }, referrer: "same-origin" };

/** Entrada desde el celular de cada quien. Lo que ve cada puesto lo decide la API. */
export default async function Page({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  if (!esCodigo(codigo)) notFound();
  return <Semana codigo={codigo} />;
}
