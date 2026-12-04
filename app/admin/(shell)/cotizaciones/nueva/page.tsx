import { getCrmContactOptions } from "@/lib/admin/crm-data";
import { NuevaCotizacion } from "./NuevaCotizacion";

export const dynamic = "force-dynamic";

export default async function NuevaCotizacionPage({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  const [contactos, { lead }] = await Promise.all([getCrmContactOptions(), searchParams]);
  return <NuevaCotizacion
    contactos={contactos.map(c => ({ id: c.id, nombre: String(c.nombre ?? ""), detalle: [c.sector, c.stage].filter(Boolean).join(" · ") }))}
    leadInicial={typeof lead === "string" ? lead : ""}
  />;
}
