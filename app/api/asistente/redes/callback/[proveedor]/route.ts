import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { moduloActivo } from "@/lib/asistente/modulos";
import { esProveedorId, redIncluida } from "@/lib/asistente/redes";
import { COOKIE_OAUTH, leerEstado } from "@/lib/asistente/redes-estado";
import { canjear, configurado } from "@/lib/asistente/redes-oauth";
import { guardarCuentas, miembroPuedeConectar } from "@/lib/asistente/redes-store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const secreto = () => process.env.ASISTENTE_TABLERO_SECRET || process.env.ADMIN_JWT_SECRET || "";

/**
 * Regreso del inicio de sesión de cada red (URL fija registrada en cada app). El `state` y la cookie
 * firmada atan el regreso al navegador que empezó: sin ellos no se guarda nada (evita que alguien
 * conecte su cuenta en el tablero de otro). Los tokens van directo a Vault.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ proveedor: string }> }) {
  const { proveedor } = await params;
  if (!esProveedorId(proveedor)) return new NextResponse(null, { status: 404 });
  const q = req.nextUrl.searchParams;
  const estado = leerEstado(secreto(), q.get("state"), req.cookies.get(COOKIE_OAUTH)?.value, proveedor);
  if (!estado) return new NextResponse("El enlace venció. Vuelve a tu tablero e inténtalo de nuevo.", { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });

  const espacio = await store.getEspacio(estado.e).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const volver = (extra: string) => {
    const res = NextResponse.redirect(new URL(`/asistente/${espacio.token}/conexiones?${extra}#redes`, req.url), 303);
    res.cookies.set(COOKIE_OAUTH, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/api/asistente/redes/callback", maxAge: 0 });
    res.headers.set("referrer-policy", "no-referrer");
    return res;
  };
  const code = q.get("code");
  if (q.get("error") || !code) return volver("redes_error=cancelado");
  if (!configurado(proveedor) || !moduloActivo(espacio.plan, espacio.modulos, "redes") || espacio.estado === "vencido") return volver("redes_error=no_incluido");
  // La persona pudo perder el permiso en estos 10 min (quitada del equipo o cambio de rol).
  if (estado.m && !await miembroPuedeConectar(espacio.id, estado.m).catch(() => false)) return volver("redes_error=sin_permiso");

  try {
    const cuentas = (await canjear(proveedor, code, estado.v)).filter((c) => redIncluida(espacio.plan, c.red));
    if (!cuentas.length) return volver("redes_error=sin_cuentas");
    const n = await guardarCuentas(espacio.id, estado.m, cuentas);
    const aviso = proveedor === "meta" && !cuentas.some((c) => c.red === "instagram") ? "&redes_error=sin_instagram" : "";
    return volver(`redes=${proveedor}&n=${n}${aviso}`);
  } catch (err) {
    console.error("[asistente/redes/callback]", err instanceof Error ? err.message : "error");
    return volver("redes_error=fallo");
  }
}
