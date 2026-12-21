import { after, NextRequest, NextResponse } from "next/server";
import { contactoDePagoPagado } from "@/lib/crm/payments";
import { mensaje } from "@/lib/facturacion/armar";
import { contactoYaFacturado, guardarDatosFiscales } from "@/lib/facturacion/datos-cliente";
import { alGuardarDatos } from "@/lib/facturacion/motor";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Datos de factura desde el enlace de un pago ya confirmado (el token aleatorio de 64 hex es la llave). Solo escribe:
 * nunca devuelve los datos guardados, porque el enlace se puede reenviar.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const limite = () => NextResponse.json({ error: "limite", message: "Demasiados intentos. Prueba más tarde." }, { status: 429 });
  if (!(await permitirUso("pagar-factura-ip", ipDe(req.headers), 20, 3_600_000))) return limite();
  const contactId = await contactoDePagoPagado(token);
  if (!contactId) return new NextResponse(null, { status: 404 });
  if (!(await permitirUso("pagar-factura", contactId, 10, 3_600_000))) return limite();
  if (await contactoYaFacturado(contactId)) return NextResponse.json({ error: "ya_facturado", message: "Ya te facturamos con los datos que nos diste. Para cambiarlos, escríbenos a contacto@nasus.mx." }, { status: 409 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return NextResponse.json({ error: "json_invalido", message: "No se pudo leer." }, { status: 400 });
  const r = await guardarDatosFiscales({ contactId }, b);
  if (!r.ok) return NextResponse.json({ error: r.codigo, message: mensaje(r.codigo) }, { status: 400 });
  after(() => alGuardarDatos({ contactId }));
  return NextResponse.json({ ok: true });
}
