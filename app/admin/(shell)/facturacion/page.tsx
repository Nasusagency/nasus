import { leerFacturacion } from "@/lib/facturacion/store";
import { leerCobros } from "@/lib/facturacion/motor";
import { mesDe } from "@/lib/facturacion/reglas";
import { facturamaConfigurado, facturamaEsSandbox } from "@/lib/facturacion/facturama";
import { Automatico } from "./Automatico";
import { Cobros } from "./Cobros";
import { Conexion } from "./Conexion";
import { Guia } from "./Guia";
import { FacturacionClient } from "./FacturacionClient";

export const dynamic = "force-dynamic";

export default async function FacturacionPage() {
  const [datos, cobros] = await Promise.all([leerFacturacion(), leerCobros().catch(() => null)]);
  const llaves = facturamaConfigurado(), sandbox = facturamaEsSandbox();
  return <div className="p-4 lg:p-8 max-w-6xl mx-auto font-mono">
    <div className="mb-6">
      <p className="text-[10px] tracking-widest text-[#c4a882]">FACTURACIÓN</p>
      <h1 className="text-2xl font-bold mt-1">Facturas (CFDI 4.0)</h1>
      <p className="text-xs text-zinc-500 mt-1 max-w-2xl">Timbra con Facturama. Entorno: <span className={sandbox ? "text-amber-700" : "text-emerald-700"}>{sandbox ? "SANDBOX (pruebas, sin valor fiscal)" : "PRODUCCIÓN (facturas reales)"}</span> · Llaves en Vercel: <span className="text-zinc-300">{llaves ? "sí" : "faltan FACTURAMA_USER y FACTURAMA_PASSWORD"}</span>. Los impuestos y claves del SAT los confirma tu contador antes de facturar de verdad.</p>
      {llaves && <Conexion />}
    </div>
    {cobros
      ? <div className="mb-6 space-y-6">
        <Automatico ajustes={cobros.ajustes} faltan={cobros.faltan} pendientes={cobros.pendientes} mesActual={mesDe(new Date())} />
        <Guia abierta={!cobros.ajustes.auto} />
        <Cobros cobros={cobros.cobros} clientes={(datos?.clientes ?? []).map((c) => ({ id: c.id, nombre: c.razon_social, rfc: c.rfc }))} llaves={llaves} sandbox={sandbox} />
      </div>
      : datos && <p className="mb-6 text-sm text-amber-700">La facturación automática necesita la migración <code>0091_facturacion_automatica.sql</code>.</p>}
    {datos
      ? <FacturacionClient {...datos} llaves={llaves} sandbox={sandbox} />
      : <p className="text-sm text-amber-700">No se pudo leer la base. Falta aplicar la migración <code>0076_facturacion_base.sql</code> en Supabase.</p>}
  </div>;
}
