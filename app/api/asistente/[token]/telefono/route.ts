import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { numeroDeIdentidad } from "@/lib/asistente/chat-web";
import { moduloActivo } from "@/lib/asistente/modulos";
import { evaluarPrueba } from "@/lib/asistente/core";
import { aE164 } from "@/lib/telefono/twilio-core";
import { limpiarSid, limpiarToken, mensajeTelefono } from "@/lib/asistente/telefono";
import { anotarLlamada, cambiarDesvio, colgarLlamada, conectarTelefono, desconectarTelefono, llamadaDe, llamarCliente, telefonoDisponible } from "@/lib/asistente/telefono-store";
import { permitirUso } from "@/lib/seguridad/limites";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Llamadas por teléfono con el Twilio del negocio. Sesión de la persona (el soporte de Nasus no llama ni conecta por el
 * negocio), mismo origen, módulo «directorio» y espacio vigente. Conectar, desvío y desconectar: solo el dueño.
 */
async function abrir(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return { r: new NextResponse(null, { status: 404 }) } as const;
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return { r: new NextResponse(null, { status: 404 }) } as const;
  const quien = await accesoApi(token, espacio);
  if (!quien || quien.via === "soporte") return { r: new NextResponse(null, { status: 401 }) } as const;
  return { espacio, quien } as const;
}
const mal = (codigo: string, status = 400, extra: object = {}) => NextResponse.json({ error: codigo, message: mensajeTelefono(codigo), ...extra }, { status });

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const a = await abrir((await params).token);
  if ("r" in a) return a.r;
  const l = await llamadaDe(a.espacio.id, req.nextUrl.searchParams.get("id") ?? "").catch(() => null);
  return l ? NextResponse.json({ estado: l.estado, duracion: l.duracion_seg }, { headers: { "cache-control": "no-store" } }) : new NextResponse(null, { status: 404 });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  const a = await abrir((await params).token);
  if ("r" in a) return a.r;
  const { espacio, quien } = a;
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const id = typeof b?.id === "string" ? b.id : "";
  try {
    // Desconectar y colgar siempre se puede, aunque el plan haya vencido.
    if (b?.accion === "desconectar") {
      if (quien.rol !== "dueno") return mal("sin_permiso", 403);
      await desconectarTelefono(espacio.id);
      return NextResponse.json({ ok: true });
    }
    if (b?.accion === "colgar") return NextResponse.json({ ok: await colgarLlamada(espacio.id, id) });
    if (!telefonoDisponible() || !moduloActivo(espacio.plan, espacio.modulos, "directorio") || !evaluarPrueba(espacio, 0).permitido) return mal("no_disponible", 403);
    if (b?.accion === "conectar" || b?.accion === "desvio") {
      if (quien.rol !== "dueno") return mal("sin_permiso", 403);
      if (b.accion === "desvio") {
        const celular = b.celular === null ? null : aE164(typeof b.celular === "string" ? b.celular : null);
        if (b.celular !== null && !celular) return mal("desvio_invalido");
        const r = await cambiarDesvio(espacio.id, celular);
        return r.ok ? NextResponse.json({ ok: true }) : mal(r.codigo, 409);
      }
      if (!(await permitirUso("asistente-telefono-conectar", espacio.id, 10, 3_600_000))) return mal("limite", 429);
      const sid = limpiarSid(b.sid), token = limpiarToken(b.token);
      if (!sid || !token) return mal("datos_twilio");
      const r = await conectarTelefono(espacio.id, quien.miembroId, { sid, token }, aE164(typeof b.numero === "string" ? b.numero : null));
      return r.ok ? NextResponse.json({ ok: true, numero: r.numero }) : mal(r.codigo, 409, "numeros" in r ? { numeros: r.numeros } : {});
    }
    if (b?.accion === "nota") return NextResponse.json({ ok: /^[0-9a-f-]{36}$/i.test(id) && await anotarLlamada(espacio.id, id, typeof b.nota === "string" ? b.nota : "") });
    if (b?.accion === "llamar") {
      const r = await llamarCliente(espacio.id, quien.miembroId, await numeroDeIdentidad(espacio.id, quien), b.numero, typeof b.nombre === "string" ? b.nombre : null);
      return r.ok ? NextResponse.json({ ok: true, id: r.id }) : mal(r.codigo, 409);
    }
    return mal("accion");
  } catch (err) {
    console.error("[asistente/telefono]", err instanceof Error ? err.message : "error");
    return mal("fallo", 500);
  }
}
