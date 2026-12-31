import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ACADEMY } from "@/lib/academia/niveles";
import { esCodigo } from "@/lib/academia/semana-store";
import Semana from "./Semana";

type Props = { params: Promise<{ codigo: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { codigo } = await params;
  return {
    title: ACADEMY, robots: { index: false, follow: false }, referrer: "same-origin", manifest: `/academia/semana/${encodeURIComponent(codigo)}/manifest.webmanifest`,
    icons: { icon: "/academia/icono-192.png", apple: "/academia/apple-touch-icon.png" }, appleWebApp: { capable: true, title: ACADEMY, statusBarStyle: "black" },
  };
}

/** Entrada desde el celular de cada quien. Lo que ve cada puesto lo decide la API. */
export default async function Page({ params }: Props) {
  const { codigo } = await params;
  if (!esCodigo(codigo)) notFound();
  return <Semana codigo={codigo} />;
}
