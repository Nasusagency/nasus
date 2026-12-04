import { notFound } from "next/navigation";
import { obtenerCotizacion } from "@/lib/cotizaciones/store";
import { EditorCotizacion } from "./EditorCotizacion";

export const dynamic = "force-dynamic";

export default async function CotizacionPage({ params }: { params: Promise<{ id: string }> }) {
  const cot = await obtenerCotizacion((await params).id);
  if (!cot) notFound();
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
  return <EditorCotizacion inicial={cot} enlace={`${base}/propuesta/${cot.slug}`} />;
}
