import { notFound } from "next/navigation";
import { obtenerCotizacion } from "@/lib/cotizaciones/store";
import { destinoDe, enlacePublico, mensajesIniciales } from "@/lib/cotizaciones/envio";
import { EditorCotizacion } from "./EditorCotizacion";

export const dynamic = "force-dynamic";

export default async function CotizacionPage({ params }: { params: Promise<{ id: string }> }) {
  const cot = await obtenerCotizacion((await params).id);
  if (!cot) notFound();
  // El número completo se queda en el servidor; al navegador solo va enmascarado.
  const { numero: _numero, ...destino } = await destinoDe(cot);
  void _numero;
  return <EditorCotizacion
    inicial={cot}
    enlace={enlacePublico(cot)}
    destino={{ ...destino, correoPorGmail: Boolean(process.env.GMAIL_REFRESH_TOKEN && process.env.GMAIL_SENDER_EMAIL) }}
    mensajes={mensajesIniciales(cot, destino)}
  />;
}
