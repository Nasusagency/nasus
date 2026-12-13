import { leerFacturacion } from "@/lib/facturacion/store";
import { facturamaConfigurado, facturamaEsSandbox } from "@/lib/facturacion/facturama";
import { FacturacionClient } from "./FacturacionClient";

export const dynamic = "force-dynamic";

export default async function FacturacionPage() {
  const datos = await leerFacturacion();
  const llaves = facturamaConfigurado(), sandbox = facturamaEsSandbox();
  return <div className="p-4 lg:p-8 max-w-6xl mx-auto font-mono">
    <div className="mb-6">
      <p className="text-[10px] tracking-widest text-[#c4a882]">FACTURACIÓN</p>
      <h1 className="text-2xl font-bold mt-1">Facturas (CFDI 4.0)</h1>
      <p className="text-xs text-zinc-500 mt-1 max-w-2xl">Timbra con Facturama. Entorno: <span className={sandbox ? "text-amber-300" : "text-emerald-300"}>{sandbox ? "SANDBOX (pruebas, sin valor fiscal)" : "PRODUCCIÓN (facturas reales)"}</span> · Llaves en Vercel: <span className="text-zinc-300">{llaves ? "sí" : "faltan FACTURAMA_USER y FACTURAMA_PASSWORD"}</span>. Los impuestos y claves del SAT los confirma tu contador antes de facturar de verdad.</p>
    </div>
    {datos
      ? <FacturacionClient {...datos} llaves={llaves} sandbox={sandbox} />
      : <p className="text-sm text-amber-300">No se pudo leer la base. Falta aplicar la migración <code>0076_facturacion_base.sql</code> en Supabase.</p>}
  </div>;
}
