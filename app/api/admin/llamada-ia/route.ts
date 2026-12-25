import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { permitirUso } from "@/lib/seguridad/limites";
import { flujo, mismoOrigen } from "@/lib/simulador/flujo";
import { colgarIa, configLlamadaIa, llamarConIa } from "@/lib/telefono/llamada-ia";
import { esVoz, limpiarSaludo } from "@/lib/telefono/llamada-ia-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Timbre (45 s) + plática (180 s) + resumen.
export const maxDuration = 300;

const no = (mensaje: string, status: number) => NextResponse.json({ mensaje }, { status });

/**
 * Llamada de prueba con IA. POST {accion: llamar | colgar}. Solo admin (404) y mismo origen. El destino sale siempre de
 * TWILIO_MI_TELEFONO: nada de lo que llega en la petición decide a quién se marca.
 */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  if (!mismoOrigen(req)) return no("Origen no permitido.", 403);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (b?.accion === "colgar") return NextResponse.json({ ok: typeof b.id === "string" && await colgarIa(b.id) });
  if (b?.accion !== "llamar") return no("Acción inválida.", 400);
  const saludo = limpiarSaludo(b.saludo), { cfg } = configLlamadaIa();
  if (!saludo || !esVoz(b.voz)) return no("Revisa el saludo: entre 10 y 600 caracteres.", 400);
  if (!cfg) return no("Faltan llaves en Vercel.", 503);
  if (b.voz === "colombiana" && !cfg.vozColombiana) return no("Falta crear la voz colombiana y poner su id en Vercel.", 400);
  if (!(await permitirUso("llamada-ia", "admin", 15, 86_400_000))) return no("Ya van 15 llamadas de prueba hoy. Mañana se reinicia.", 429);
  const voz = b.voz;
  return flujo(req.signal, (emitir, cortar) => llamarConIa(cfg, { saludo, voz, emitir, cortar }));
}
