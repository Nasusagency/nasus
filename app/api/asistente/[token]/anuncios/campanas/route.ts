import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { moduloActivo } from "@/lib/asistente/modulos";
import { anunciosConfigurado } from "@/lib/asistente/anuncios-cuentas";
import { esConfirmacionAnunciar, limpiarCuentaAds } from "@/lib/asistente/anuncios-crear";
import { buscarZonas, crearEnPausa, creadasHoy, descartar, encender, normalizarImagen, pausar } from "@/lib/asistente/anuncios-campanas";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CREADAS_DIA = 10;
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const no = (error: string, status = 400) => NextResponse.json({ error }, { status });
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v);

/**
 * Común: token, espacio y persona (nunca el soporte). `habilitado` = módulo encendido, espacio vigente y función
 * encendida; pausar no lo exige (el botón de pánico siempre funciona).
 */
async function abrir(req: NextRequest, token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return { res: new NextResponse(null, { status: 404 }) };
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return { res: new NextResponse(null, { status: 404 }) };
  const quien = await accesoApi(token, espacio);
  if (!quien) return { res: new NextResponse(null, { status: 401 }) };
  if (quien.via === "soporte" || !puede(quien.rol, "modulos")) return { res: no("sin_permiso", 403) };
  const habilitado = !moduloActivo(espacio.plan, espacio.modulos, "anuncios") || espacio.estado === "vencido" ? "no_incluido" : !anunciosConfigurado() ? "no_disponible" : null;
  return { espacio, quien, habilitado };
}

/** Buscar ciudades o estados para la segmentación: ?zonas=<texto>. Dueño o encargado. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const a = await abrir(req, token);
  if ("res" in a) return a.res;
  if (a.habilitado) return no(a.habilitado, 403);
  const q = (req.nextUrl.searchParams.get("zonas") ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json({ zonas: [] });
  try {
    return NextResponse.json({ zonas: await buscarZonas(a.espacio.id, q) }, { headers: { "cache-control": "private, no-store" } });
  } catch (err) {
    console.error("[asistente/anuncios/campanas]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ zonas: [] });
  }
}

/**
 * Crear en pausa (multipart: cuenta, datos JSON, imagen) — solo el dueño.
 * JSON: encender (solo el dueño + confirmacion «ANUNCIAR»), pausar / pausar_todo (dueño o encargado), descartar (dueño).
 * Exige mismo origen.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== sitio())) return new NextResponse(null, { status: 403 });
  const a = await abrir(req, token);
  if ("res" in a) return a.res;
  const { espacio, quien, habilitado } = a;
  const e = { id: espacio.id, plan: espacio.plan };
  const dueno = quien.rol === "dueno";

  try {
    if ((req.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
      if (habilitado) return no(habilitado, 403);
      if (!dueno) return no("solo_dueno", 403);
      if (Number(req.headers.get("content-length") ?? 0) > 5 * 1024 * 1024) return no("imagen", 413);
      const form = await req.formData().catch(() => null);
      const cuenta = limpiarCuentaAds(form?.get("cuenta"));
      const archivo = form?.get("imagen");
      let datos: unknown = null;
      try { datos = JSON.parse(String(form?.get("datos") ?? "")); } catch { return no("datos_invalidos"); }
      if (!cuenta) return no("sin_token");
      if (!(archivo instanceof File)) return no("imagen");
      if (archivo.size > 4 * 1024 * 1024) return no("imagen", 413);
      if (await creadasHoy(espacio.id) >= CREADAS_DIA) return no("limite_dia", 429);
      const imagen = await normalizarImagen(Buffer.from(await archivo.arrayBuffer()), archivo.type);
      if (!imagen) return no("imagen");
      const r = await crearEnPausa(e, quien.miembroId, cuenta, datos, imagen);
      return r.ok ? NextResponse.json(r) : no(r.error, r.error === "fallo" ? 502 : 400);
    }

    const b = await req.json().catch(() => null) as { accion?: unknown; id?: unknown; confirmacion?: unknown } | null;
    if (habilitado && b?.accion !== "pausar" && b?.accion !== "pausar_todo") return no(habilitado, 403);
    switch (b?.accion) {
      case "encender": {
        if (!dueno) return no("solo_dueno", 403);
        if (!uuid(b.id)) return no("datos_invalidos");
        if (!esConfirmacionAnunciar(b.confirmacion)) return no("confirmacion");
        const r = await encender(e, b.id, quien.miembroId);
        return r.ok ? NextResponse.json(r) : no(r.error, r.error === "fallo" ? 502 : 400);
      }
      case "pausar": case "pausar_todo": {
        if (b.accion === "pausar" && !uuid(b.id)) return no("datos_invalidos");
        const r = await pausar(espacio.id, b.accion === "pausar" ? b.id as string : null);
        return NextResponse.json({ ok: r.fallidas === 0, ...r }, { status: r.fallidas ? 502 : 200 });
      }
      case "descartar": {
        if (!dueno) return no("solo_dueno", 403);
        if (!uuid(b.id)) return no("datos_invalidos");
        return await descartar(espacio.id, b.id) ? NextResponse.json({ ok: true }) : no("no_existe", 404);
      }
      default: return no("datos_invalidos");
    }
  } catch (err) {
    console.error("[asistente/anuncios/campanas]", err instanceof Error ? err.message : "error");
    return no("fallo", 500);
  }
}
