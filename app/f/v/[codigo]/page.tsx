import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { folioTexto } from "@/lib/asistente/caja";
import { ventaPublica } from "@/lib/asistente/factura-enlace";
import { mensajeFactura } from "@/lib/asistente/factura-venta";
import Formulario from "./Formulario";

export const metadata: Metadata = { title: "Pide tu factura", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const display = "font-[family-name:var(--font-display)]";

/** «¿Necesitas factura?»: enlace del ticket de un negocio con Nasus Assistant. */
export default async function PedirFactura({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const v = await ventaPublica(codigo);
  if (!v) notFound();
  const fecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone: "America/Mexico_City" }).format(new Date(v.fecha));
  const folio = folioTexto(v.folio);
  return <main className="min-h-dvh bg-[#f6f3ec] px-4 py-10 text-[#0d0d14]">
    <div className="mx-auto w-full max-w-md">
      <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#94702f]">Tu factura</p>
      <h1 className={`${display} mt-1 text-3xl font-bold tracking-tight`}>{v.negocio}</h1>
      <dl className="mt-4 flex items-end justify-between gap-3 rounded-2xl border border-[#0d0d14]/15 bg-white p-4">
        <div><dt className="text-xs text-zinc-500">{folio ? `Ticket ${folio}` : "Tu compra"}</dt><dd className="text-sm">{fecha}</dd></div>
        <div className="text-right"><dt className="text-xs text-zinc-500">Total</dt><dd className={`${display} text-2xl font-bold`}>{pesos(v.total)}</dd></div>
      </dl>
      {v.prueba && <p className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-900">Modo de prueba: esta factura no vale ante el SAT.</p>}
      {v.estado === "lista" ? <Formulario codigo={codigo} negocio={v.negocio} tarjeta={v.tarjeta} conCliente={v.conCliente} />
        : <p className="mt-6 rounded-2xl border border-[#0d0d14]/15 bg-white p-4 text-sm leading-relaxed">
          {v.estado === "facturada" ? <><b>Esta compra ya tiene factura.</b> Se mandó al correo que se escribió al pedirla; revisa también tu correo no deseado. Si no la encuentras, pídesela a {v.negocio}.</>
            : v.estado === "fuera_de_mes" ? <><b>Ya pasó el plazo.</b> La factura se pide el mismo mes de la compra. Si la necesitas, habla con {v.negocio}.</>
            : <><b>Todavía no se puede facturar en línea.</b> {v.motivo ? mensajeFactura(v.motivo) : ""} Pídesela a {v.negocio}.</>}
        </p>}
      <p className="mt-8 text-xs leading-relaxed text-zinc-500">Tus datos los usa {v.negocio} solo para facturarte, a través de Nasus Assistant y Facturama (autorizado por el SAT). <Link href="/privacidad#facturas-negocio" className="underline">Aviso de privacidad</Link></p>
    </div>
  </main>;
}
