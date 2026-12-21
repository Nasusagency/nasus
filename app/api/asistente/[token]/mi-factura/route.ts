import { after, NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { mensaje } from "@/lib/facturacion/armar";
import { archivoDeMiPago, guardarDatosFiscales, quitarDatosFiscales } from "@/lib/facturacion/datos-cliente";
import { alGuardarDatos } from "@/lib/facturacion/motor";
import { permitirUso } from "@/lib/seguridad/limites";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Factura de la membresía (la que Nasus le hace al negocio). Solo el DUEÑO con su sesión o su contraseña: ni equipo, ni
 * encargado, ni el soporte. Funciona aunque el espacio esté vencido: quien pagó tiene derecho a su factura.
 */
async function abrir(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return { error: new NextResponse(null, { status: 404 }) } as const;
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return { error: new NextResponse(null, { status: 404 }) } as const;
  const quien = await accesoApi(token, espacio);
  if (!quien) return { error: new NextResponse(null, { status: 401 }) } as const;
  if (quien.via === "soporte" || quien.rol !== "dueno") return { error: NextResponse.json({ error: "sin_permiso", message: "Solo el dueño ve y pide estas facturas." }, { status: 403 }) } as const;
  return { espacio } as const;
}

/** PDF o XML de uno de sus pagos (`?pago=<id>&formato=pdf|xml`). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const a = await abrir((await params).token);
  if ("error" in a) return a.error;
  const pago = req.nextUrl.searchParams.get("pago") ?? "", formato = req.nextUrl.searchParams.get("formato") === "xml" ? "xml" : "pdf";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pago)) return new NextResponse(null, { status: 404 });
  if (!(await permitirUso("mi-factura-archivo", a.espacio.id, 60, 3_600_000))) return new NextResponse("Demasiadas descargas. Prueba más tarde.", { status: 429 });
  const r = await archivoDeMiPago(a.espacio.id, pago, formato);
  if (!r.ok) return new NextResponse("No se pudo descargar la factura.", { status: r.codigo === "no_encontrado" ? 404 : 502 });
  return new NextResponse(new Uint8Array(r.data.bytes), {
    headers: {
      "content-type": formato === "pdf" ? "application/pdf" : "application/xml; charset=utf-8", "content-disposition": `attachment; filename="${r.data.nombre}"`, "cache-control": "private, no-store",
      "x-content-type-options": "nosniff", "content-security-policy": "sandbox", "referrer-policy": "no-referrer",
    },
  });
}

/** Guardar o quitar sus datos fiscales. Al guardar se factura lo que tenga pagado este mes. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  const a = await abrir((await params).token);
  if ("error" in a) return a.error;
  if (!(await permitirUso("mi-factura", a.espacio.id, 20, 3_600_000))) return NextResponse.json({ error: "limite", message: "Demasiados intentos. Prueba más tarde." }, { status: 429 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return NextResponse.json({ error: "json_invalido", message: "No se pudo leer." }, { status: 400 });
  const de = { espacioId: a.espacio.id };
  const r = b.accion === "quitar" ? await quitarDatosFiscales(de) : await guardarDatosFiscales(de, b);
  if (!r.ok) return NextResponse.json({ error: r.codigo, message: mensaje(r.codigo) }, { status: 400 });
  if (b.accion !== "quitar") after(() => alGuardarDatos(de));
  return NextResponse.json({ ok: true });
}
