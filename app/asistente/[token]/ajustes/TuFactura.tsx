import DatosFactura from "@/app/_components/DatosFactura";
import type { MiPago, MisDatos } from "@/lib/facturacion/datos-cliente";

const pesos = (n: number, moneda: string) => new Intl.NumberFormat("es-MX", { style: "currency", currency: moneda }).format(n);
const dia = (f: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" }).format(new Date(f));
const TEXTO: Record<MiPago["estado"], string> = { facturado: "Facturado", en_proceso: "Sin factura todavía", en_global: "Entró a la factura global", devuelto: "Sin factura" };

/** Facturas de la membresía: datos fiscales del dueño y sus pagos con PDF y XML. */
export default function TuFactura({ token, datos, pagos, lista }: { token: string; datos: MisDatos | null; pagos: MiPago[]; lista: boolean }) {
  return <div className="space-y-5 rounded-xl border border-white/10 p-4 text-sm">
    <p className="text-zinc-300">{lista
      ? datos ? "Cada pago de tu membresía se factura solo con estos datos y te llega por correo." : "¿Necesitas factura de tu membresía? Pon los datos de tu constancia de situación fiscal una sola vez y te llega sola con cada pago."
      : "Puedes dejar tus datos fiscales listos. Por ahora el equipo de Nasus te manda la factura."}</p>
    <DatosFactura key={datos ? "con" : "sin"} url={`/api/asistente/${token}/mi-factura`} inicial={datos} tono="oscuro" listo={lista ? "Guardado. Si ya pagaste este mes, tu factura sale en unos minutos." : "Guardado."} />
    {pagos.length > 0 && <div>
      <h3 className="mb-1 font-semibold">Tus pagos</h3>
      <ul className="divide-y divide-white/5">
        {pagos.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
          <span className="min-w-0">{dia(p.pagado_at)} <span className="text-zinc-500">· {TEXTO[p.estado]}</span></span>
          <span className="flex items-center gap-3">{p.factura && <><a href={`/api/asistente/${token}/mi-factura?pago=${p.id}`} className="text-[#c4a882] underline">PDF</a><a href={`/api/asistente/${token}/mi-factura?pago=${p.id}&formato=xml`} className="text-[#c4a882] underline">XML</a></>}<span className="font-mono">{pesos(p.monto, p.moneda)}</span></span>
        </li>)}
      </ul>
    </div>}
    <p className="text-xs text-zinc-500">Se factura el mes en curso. Lo pagado en meses anteriores sin datos fiscales ya entró a nuestra factura global; si lo necesitas a tu nombre, escríbenos.</p>
  </div>;
}
