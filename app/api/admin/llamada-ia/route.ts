import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { permitirUso } from "@/lib/seguridad/limites";
import { flujo, mismoOrigen } from "@/lib/simulador/flujo";
import { colgarIa, configLlamadaIa, llamarConIa } from "@/lib/telefono/llamada-ia";
import { diceQueEsIa, esVoz, limpiarSaludo, type Evento } from "@/lib/telefono/llamada-ia-core";
import { cerrarLlamada, tomarLlamada } from "@/lib/prospectos/llamadas";
import { NO_SE_PUEDE } from "@/lib/prospectos/llamadas-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Timbre (45 s) + plática (180 s) + resumen.
export const maxDuration = 300;

const no = (mensaje: string, status: number) => NextResponse.json({ mensaje }, { status });

/**
 * Llamada con IA. POST {accion: llamar | colgar, prospecto?}. Solo admin (404) y mismo origen. Sin `prospecto` marca a
 * TWILIO_MI_TELEFONO; con él, al teléfono guardado de esa empresa. La petición nunca trae el número.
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
  if (b.prospecto !== undefined) {
    if (typeof b.prospecto !== "string" || !/^[0-9a-f-]{36}$/.test(b.prospecto)) return no("Empresa inválida.", 400);
    if (!diceQueEsIa(saludo)) return no("El saludo debe decir que es una inteligencia artificial.", 400);
    const prospecto = b.prospecto, voz = b.voz;
    let toma: Awaited<ReturnType<typeof tomarLlamada>>;
    try { toma = await tomarLlamada(prospecto); }
    catch (err) { console.error("[llamada-ia]", err instanceof Error ? err.message.slice(0, 40) : "error"); return no("No se pudo revisar si se le puede llamar. No se marcó.", 503); }
    if (!toma.ok) return no(toma.motivo === "no_existe" ? "Esa empresa ya no está." : NO_SE_PUEDE[toma.motivo], 409);
    const { id, telefono } = toma;
    return flujo(req.signal, async (emitir, cortar) => {
      // El final se guarda antes de avisarlo, aunque la persona ya haya cerrado la pantalla.
      let fin: Extract<Evento, { t: "fin" }> = { t: "fin", fin: "falla", segundos: 0, resultado: null };
      try { await llamarConIa({ ...cfg, hacia: telefono }, { saludo, voz, cortar, emitir: (e) => { if (e.t === "fin") fin = e; else emitir(e); } }); }
      finally {
        const guardado = await cerrarLlamada(id, prospecto, telefono, fin).catch(() => false);
        emitir({ ...fin, sinGuardar: !guardado });
      }
    });
  }
  if (!(await permitirUso("llamada-ia", "admin", 15, 86_400_000))) return no("Ya van 15 llamadas de prueba hoy. Mañana se reinicia.", 429);
  const voz = b.voz;
  return flujo(req.signal, (emitir, cortar) => llamarConIa(cfg, { saludo, voz, emitir, cortar }));
}
