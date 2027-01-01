import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { esCodigo } from "@/lib/academia/llaves";
import { CRITERIO } from "@/lib/academia/niveles";
import Sesion from "./Sesion";

type Props = { params: Promise<{ codigo: string }> };
export const metadata: Metadata = { title: CRITERIO, robots: { index: false, follow: false }, referrer: "same-origin" };

/** La sesión desde el aparato de quien participa. Lo que ve cada quien lo decide la API. */
export default async function Page({ params }: Props) {
  const { codigo } = await params;
  if (!esCodigo(codigo)) notFound();
  return <Sesion codigo={codigo} />;
}
