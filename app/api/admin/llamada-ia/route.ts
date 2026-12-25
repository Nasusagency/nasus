import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { motivoFallo } from "@/lib/whatsapp/entrega";
import { permitirUso } from "@/lib/seguridad/limites";
import { flujo, mismoOrigen } from "@/lib/simulador/flujo";
import { colgarIa, configLlamadaIa, llamarConIa } from "@/lib/telefono/llamada-ia";
import { diceQueEsIa, esVoz, limpiarSaludo, type Evento } from "@/lib/telefono/llamada-ia-core";
import { cerrarLlamada, tomarLlamada } from "@/lib/prospectos/llamadas";
import { PLANTILLA_LLAMADA } from "@/lib/prospectos/seguimiento-core";
import { whatsappDePrueba, whatsappTrasLlamada, type Envio } from "@/lib/prospectos/seguimiento";
import { PlantillaError, crearPlantilla } from "@/lib/whatsapp/templates";
import { NO_SE_PUEDE } from "@/lib/prospectos/llamadas-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Timbre (45 s) + plática (180 s) + resumen.
export const maxDuration = 300;

const PROPIOS: Record<string, string> = { base: "No se pudo guardar. No se mandó.", ya_enviado: "Ya se le mandó, o la llamada no terminó con interés.", baja: "Pidió no recibir mensajes. No se mandó.", sin_empresa: "Esa empresa ya no está.", lead: "No se pudo crear su contacto. No se mandó." };
const motivoEnvio = (c: string) => PROPIOS[c] ?? motivoFallo(c);
const no = (mensaje: string, status: number) => NextResponse.json({ mensaje }, { status });

/**
 * Llamada con IA. POST {accion: llamar | colgar | whatsapp | plantilla, prospecto?}. Solo admin (404) y mismo origen. Sin `prospecto` marca a
 * TWILIO_MI_TELEFONO; con él, al teléfono guardado de esa empresa. La petición nunca trae el número.
 */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  if (!mismoOrigen(req)) return no("Origen no permitido.", 403);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (b?.accion === "colgar") return NextResponse.json({ ok: typeof b.id === "string" && await colgarIa(b.id) });
  if (b?.accion === "plantilla") {
    try { await crearPlantilla(PLANTILLA_LLAMADA); return NextResponse.json({ ok: true }); }
    catch (err) { return err instanceof PlantillaError ? no(err.message, err.status) : no("No se pudo pedir a Meta.", 502); }
  }
  // La persona del equipo decide mandarlo cuando sí hubo interés pero no quedó clara la respuesta.
  if (b?.accion === "whatsapp") {
    if (typeof b.llamada !== "string" || !/^[0-9a-f-]{36}$/.test(b.llamada)) return no("Llamada inválida.", 400);
    const r = await whatsappTrasLlamada(b.llamada, true);
    return r.ok ? NextResponse.json(r) : no(motivoEnvio(r.error), 409);
  }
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
        const whatsapp: Envio | undefined = guardado && fin.resultado?.whatsapp ? await whatsappTrasLlamada(id).catch((): Envio => ({ ok: false, error: "base" })) : undefined;
        emitir({ ...fin, sinGuardar: !guardado, llamada: id, ...(whatsapp ? { whatsapp: whatsapp.ok ? whatsapp : { ok: false, error: motivoEnvio(whatsapp.error) } } : {}) });
      }
    });
  }
  if (!(await permitirUso("llamada-ia", "admin", 15, 86_400_000))) return no("Ya van 15 llamadas de prueba hoy. Mañana se reinicia.", 429);
  const voz = b.voz;
  return flujo(req.signal, async (emitir, cortar) => {
    let fin: Extract<Evento, { t: "fin" }> | null = null;
    await llamarConIa(cfg, { saludo, voz, cortar, emitir: (e) => { if (e.t === "fin") fin = e; else emitir(e); } });
    const f = fin as Extract<Evento, { t: "fin" }> | null;
    if (!f) return;
    const w = f.resultado?.whatsapp ? await whatsappDePrueba(cfg.hacia, f.resultado.nombre ?? null) : undefined;
    emitir({ ...f, ...(w ? { whatsapp: w.ok ? w : { ok: false, error: motivoEnvio(w.error) } } : {}) });
  });
}
