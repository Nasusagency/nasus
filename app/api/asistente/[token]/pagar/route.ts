import { permitirUso } from "@/lib/seguridad/limites";
import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { cancelarSuscripcion, confirmarCambio, crearSuscripcion, esProveedor } from "@/lib/asistente/suscripcion";
import { opcionesMembresia } from "@/lib/asistente/membresia-store";
import { administrado } from "@/lib/asistente/membresia";
import { esPlanId } from "@/lib/asistente/planes";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const POR_ESPACIO_HORA = 10;

/**
 * Pagar o cambiar de plan desde el tablero (Ajustes → Membresía): solo el DUEÑO con su sesión o su contraseña (nunca el
 * soporte de Nasus), mismo origen. Precio y días antes del primer cobro los calcula el servidor. La suscripción que ya
 * tiene sigue igual hasta que la nueva se confirme. `accion: probar` cambia el plan de una prueba sin pagar.
 * El correo viaja solo a Mercado Pago, sin guardarse.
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
  // «activo» sin suscripción: lo cobra el equipo de otra forma.
  if (administrado(espacio)) return NextResponse.json({ error: "administrada" }, { status: 409 });

  const body = (await req.json().catch(() => null)) as { accion?: unknown; plan?: unknown; proveedor?: unknown; correo?: unknown } | null;
  const plan = body?.plan === undefined ? espacio.plan : body.plan;
  if (!body || !esPlanId(plan)) return NextResponse.json({ error: "plan_invalido" }, { status: 400 });
  if (body.accion === "probar") {
    if (espacio.estado !== "prueba" || Date.parse(espacio.prueba_vence_at) <= Date.now() || espacio.mp_estado === "authorized") return NextResponse.json({ error: "sin_prueba" }, { status: 409 });
    if (!(await permitirUso("asistente-probar", espacio.id, POR_ESPACIO_HORA, 3_600_000))) return NextResponse.json({ error: "limite" }, { status: 429 });
    try { await store.cambiarPlan(espacio.id, plan); return NextResponse.json({ ok: true }); } catch { return NextResponse.json({ error: "fallo" }, { status: 502 }); }
  }
  const opcion = opcionesMembresia(espacio).find((o) => o.id === plan);
  if (opcion && !opcion.metodos.length) return NextResponse.json({ error: "ya_activa" }, { status: 409 });
  if (!opcion || !esProveedor(body.proveedor) || !opcion.metodos.includes(body.proveedor)) return NextResponse.json({ error: "metodo_no_disponible" }, { status: 400 });
  const correo = typeof body.correo === "string" ? body.correo.trim().slice(0, 120) : "";
  if (body.proveedor === "mercadopago" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return NextResponse.json({ error: "correo_invalido" }, { status: 400 });
  if (!(await permitirUso("asistente-pagar", espacio.id, POR_ESPACIO_HORA, 3_600_000))) return NextResponse.json({ error: "limite" }, { status: 429 });
  try {
    // Si había otro pago abierto sin terminar, se cierra antes (nunca quedan dos enlaces cobrables).
    if (espacio.cambio_id && espacio.cambio_ref) {
      if (await confirmarCambio(espacio)) return NextResponse.json({ error: "ya_pagada" }, { status: 409 }); // lo acababa de pagar
      if (!(await cancelarSuscripcion(espacio.cambio_id, espacio.cambio_proveedor))) throw new Error("asistente_cambio_sin_cerrar");
      await store.olvidarCambio(espacio.id, espacio.cambio_ref);
    }
    const volver = `${(process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")}/asistente/${token}/ajustes`;
    const url = await crearSuscripcion("", correo, espacio.id, { plan, proveedor: body.proveedor, dias: opcion.dias, volver });
    return NextResponse.json({ ok: true, url });
  } catch (err) {
    console.error("[asistente/pagar]", err instanceof Error ? err.message.split(" ")[0] : "error");
    return NextResponse.json({ error: "fallo" }, { status: 502 });
  }
}
