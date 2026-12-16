import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { cancelarSuscripcion, crearSuscripcion, esProveedor, metodosPago } from "@/lib/asistente/suscripcion";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const intentos = new Map<string, { n: number; hasta: number }>();
function permitir(clave: string): boolean {
  const ahora = Date.now();
  const e = intentos.get(clave);
  if (!e || ahora >= e.hasta) intentos.set(clave, { n: 1, hasta: ahora + 3_600_000 });
  else if (e.n >= 10) return false;
  else e.n++;
  if (intentos.size > 2000) for (const [k, v] of intentos) if (ahora >= v.hasta) intentos.delete(k);
  return true;
}

/**
 * Enlace de pago de la membresía desde el tablero (Ajustes → Membresía): solo el DUEÑO con su sesión o su contraseña
 * (nunca el soporte de Nasus), mismo origen. Crea la suscripción de su plan en Mercado Pago, PayPal o Stripe (con lo que
 * quede de la prueba como periodo gratis) y devuelve el enlace. El correo viaja solo a Mercado Pago, sin guardarse.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return new NextResponse(null, { status: 401 });
  if (quien.via === "soporte" || quien.rol !== "dueno") return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
  if (espacio.mp_estado === "authorized") return NextResponse.json({ error: "ya_activa" }, { status: 409 });
  // Solo en prueba o ya vencido: un espacio «activo» sin suscripción lo cobra el equipo de otra forma.
  if (espacio.estado === "activo") return NextResponse.json({ error: "ya_activa" }, { status: 409 });

  const body = (await req.json().catch(() => null)) as { proveedor?: unknown; correo?: unknown } | null;
  const metodos = metodosPago(espacio.plan);
  if (!body || !esProveedor(body.proveedor) || !metodos.includes(body.proveedor)) return NextResponse.json({ error: "metodo_no_disponible" }, { status: 400 });
  const correo = typeof body.correo === "string" ? body.correo.trim().slice(0, 120) : "";
  if (body.proveedor === "mercadopago" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return NextResponse.json({ error: "correo_invalido" }, { status: 400 });
  if (!permitir(espacio.id)) return NextResponse.json({ error: "limite" }, { status: 429 });
  try {
    // Si había un enlace de pago sin aprobar, se cancela antes de crear otro (no quedan suscripciones huérfanas).
    if (espacio.mp_preapproval_id && espacio.mp_estado === "pending") await cancelarSuscripcion(espacio.mp_preapproval_id, espacio.pago_proveedor).catch(() => false);
    const url = await crearSuscripcion("", correo, espacio.id, { plan: espacio.plan, proveedor: body.proveedor });
    return NextResponse.json({ ok: true, url });
  } catch (err) {
    console.error("[asistente/pagar]", err instanceof Error ? err.message.split(" ")[0] : "error");
    return NextResponse.json({ error: "fallo" }, { status: 502 });
  }
}
