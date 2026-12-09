import { notFound } from "next/navigation";
import { obtenerCotizacion } from "@/lib/cotizaciones/store";
import { CotizacionDoc } from "@/app/_components/cotizacion/CotizacionDoc";
import { ImprimirBoton } from "@/app/_components/cotizacion/ImprimirBoton";

export const dynamic = "force-dynamic";

/** Vista previa para el admin: muestra la cotización en cualquier estado, igual que la verá el cliente. */
export default async function VistaCotizacion({ params }: { params: Promise<{ id: string }> }) {
  const cot = await obtenerCotizacion((await params).id);
  if (!cot) notFound();
  return <div className="cot-wrap" style={{ background: "#e7e2d8", minHeight: "100%", padding: "24px 0 48px" }}>
    <div className="no-print" style={{ maxWidth: 900, margin: "0 auto 16px", padding: "0 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, fontSize: 12 }}>
      <a href={`/admin/cotizaciones/${cot.id}`} style={{ color: "#0d0d14" }}>← Volver al editor</a>
      <ImprimirBoton />
    </div>
    <CotizacionDoc cot={cot} />
  </div>;
}
