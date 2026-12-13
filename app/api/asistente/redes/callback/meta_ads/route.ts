import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { moduloActivo } from "@/lib/asistente/modulos";
import { COOKIE_OAUTH, leerEstado } from "@/lib/asistente/redes-estado";
import { miembroPuedeConectar } from "@/lib/asistente/redes-store";
import { anunciosConfigurado, canjearAnuncios, cuentasAnunciosMetaDe, guardarCuentasAnuncios } from "@/lib/asistente/anuncios-cuentas";
import { MAX_CUENTAS_ANUNCIOS } from "@/lib/asistente/anuncios-crear";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const secreto = () => process.env.ASISTENTE_TABLERO_SECRET || process.env.ADMIN_JWT_SECRET || "";

/**
 * Regreso del inicio de sesión de Meta para la cuenta publicitaria (URL fija registrada en la app). El `state` y la
 * cookie firmada atan el regreso al navegador que empezó: sin ellos no se guarda nada. Token directo a Vault.
 * Esta fase no crea campañas.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const estado = leerEstado(secreto(), q.get("state"), req.cookies.get(COOKIE_OAUTH)?.value, "meta_ads");
  if (!estado) return new NextResponse("El enlace venció. Vuelve a tu tablero e inténtalo de nuevo.", { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });

  const espacio = await store.getEspacio(estado.e).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const volver = (extra: string) => {
    const res = NextResponse.redirect(new URL(`/asistente/${espacio.token}/conexiones?${extra}#anuncios`, req.url), 303);
    res.cookies.set(COOKIE_OAUTH, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/api/asistente/redes/callback", maxAge: 0 });
    res.headers.set("referrer-policy", "no-referrer");
    return res;
  };
  const code = q.get("code");
  if (q.get("error") || !code) return volver("anuncios_error=cancelado");
  if (!anunciosConfigurado() || !moduloActivo(espacio.plan, espacio.modulos, "anuncios") || espacio.estado === "vencido") return volver("anuncios_error=no_incluido");
  if (estado.m && !await miembroPuedeConectar(espacio.id, estado.m).catch(() => false)) return volver("anuncios_error=sin_permiso");

  try {
    const { token, cuentas } = await canjearAnuncios(code);
    // Tope por espacio: las que ya estaban se actualizan; las nuevas entran hasta completar el máximo.
    const ya = new Set((await cuentasAnunciosMetaDe(espacio.id)).map((c) => c.cuenta_id));
    let libres = MAX_CUENTAS_ANUNCIOS - ya.size;
    const aGuardar = cuentas.filter((c) => ya.has(c.cuentaId) || libres-- > 0);
    if (!aGuardar.length) return volver("anuncios_error=sin_cuentas");
    const n = await guardarCuentasAnuncios(espacio.id, estado.m, token, aGuardar, ya);
    return volver(`anuncios=meta&n=${n}`);
  } catch (err) {
    console.error("[asistente/anuncios/callback]", err instanceof Error ? err.message : "error");
    return volver("anuncios_error=fallo");
  }
}
