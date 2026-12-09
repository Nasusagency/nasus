import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { esRol, puede, rolesAsignables } from "@/lib/asistente/roles";
import { cambiarRol, cerrarSesiones } from "@/lib/asistente/sesion";

export const dynamic = "force-dynamic";

const uuid = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : null;

/**
 * Equipo del tablero: cambiar el rol de alguien (solo el dueño; «encargado» desde Pro) y cerrar sesiones
 * (cada quien las suyas; el dueño, las de cualquiera o todas). Mismo origen y cookie SameSite=Lax.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien || quien.via === "soporte") return new NextResponse(null, { status: 401 });
  const body = await req.json().catch(() => null) as { accion?: unknown; miembro?: unknown; rol?: unknown } | null;
  try {
    if (body?.accion === "rol") {
      const miembro = uuid(body.miembro);
      if (!puede(quien.rol, "equipo")) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
      if (!miembro || !esRol(body.rol) || !rolesAsignables(espacio.plan).includes(body.rol)) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
      const r = await cambiarRol(espacio.id, miembro, body.rol);
      if (r !== "ok") return NextResponse.json({ error: r }, { status: 400 });
      await cerrarSesiones(espacio.id, miembro); // el rol nuevo aplica al volver a entrar
      return NextResponse.json({ ok: true });
    }
    if (body?.accion === "cerrar") {
      const miembro = body.miembro === "todos" ? "todos" : uuid(body.miembro);
      if (!miembro) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
      const propia = miembro !== "todos" && miembro === quien.miembroId;
      if (!propia && !puede(quien.rol, "equipo")) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
      await cerrarSesiones(espacio.id, miembro === "todos" ? undefined : miembro);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "accion_invalida" }, { status: 400 });
  } catch (err) {
    console.error("[asistente/equipo]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
