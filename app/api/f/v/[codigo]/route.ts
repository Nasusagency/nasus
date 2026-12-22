import { NextRequest, NextResponse } from "next/server";
import { archivoPublico, pedirFacturaPublica, ventaDeCodigo } from "@/lib/asistente/factura-enlace";
import { mensajeFactura, validarReceptor } from "@/lib/asistente/factura-venta";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * El cliente final pide la factura de su ticket (`/f/v/<código firmado>`). Sin firma válida, 404. Mismo origen y topes por
 * red y por venta. Solo se puede pedir una vez: con factura viva responde «ya facturada» sin mostrar de quién es.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  if (!ventaDeCodigo(codigo)) return new NextResponse(null, { status: 404 });
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  const mal = (c: string, status = 400) => NextResponse.json({ error: c, message: mensajeFactura(c) }, { status });
  if (!(await permitirUso("factura-ticket-ip", ipDe(req.headers), 15, 3_600_000)) || !(await permitirUso("factura-ticket", codigo, 8, 3_600_000))) return mal("limite", 429);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const rec = validarReceptor(b?.receptor);
  if (!rec.ok) return mal(rec.codigo);
  try {
    const r = await pedirFacturaPublica(codigo, rec.receptor, b?.tarjeta === "credito" ? "credito" : "debito", b?.recordar === true);
    return r.ok ? NextResponse.json(r) : mal(r.codigo, 409);
  } catch (err) {
    console.error("[factura-ticket]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo", message: "No se pudo. Intenta de nuevo en un rato." }, { status: 500 });
  }
}

/** Descarga del PDF o XML durante la hora siguiente a pedirla (`d` = pase firmado que solo recibe quien la pidió). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const formato = req.nextUrl.searchParams.get("formato") === "xml" ? "xml" : "pdf";
  const r = ventaDeCodigo(codigo) ? await archivoPublico(codigo, req.nextUrl.searchParams.get("d") ?? "", formato).catch(() => null) : null;
  if (!r) return new NextResponse(null, { status: 404 });
  return new NextResponse(Buffer.from(r.base64, "base64"), {
    headers: {
      "content-type": formato === "pdf" ? "application/pdf" : "application/xml; charset=utf-8",
      "content-disposition": `attachment; filename="factura-${(r.uuid ?? "").slice(0, 8)}.${formato}"`, "cache-control": "private, no-store",
      "x-content-type-options": "nosniff", "content-security-policy": "sandbox", "referrer-policy": "no-referrer",
    },
  });
}
