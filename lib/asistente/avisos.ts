import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
// Lo que manda el asistente por su cuenta también queda en el inbox de Nasus.
import { enviarPlantillaAsistente as sendWhatsAppTemplate, enviarTextoAsistente as sendWhatsAppText } from "./enviar";
import { textoAvisoPrueba } from "./core";
import { activarEspacio, marcarVencido, procesarMembresias } from "./store";
import { enviarCorreoCrm } from "@/lib/email/send";
import { enlaceWhatsappAlta, esGiroAlta } from "./giro";
import { leadIdPorNumero, permisoWhatsapp } from "./crm";
import { cancelarSuscripcion, metodosPago } from "./suscripcion";

/**
 * Tareas del reloj de avisos (pg_cron → /api/internal/whatsapp/avisos) para Nasus Assistant:
 *  1. Aviso del día 4: la prueba termina en menos de 24 h. Texto si el dueño habló hace < 23 h; si no, plantilla
 *     `ASISTENTE_AVISO_TEMPLATE` (default asistente_aviso_prueba, es_MX; {{1}} negocio, {{2}} mensaje).
 *  2. Prueba con tarjeta autorizada que terminó → espacio activo.
 *  3. Registro web con tarjeta que nunca empezó (72 h) → se cancela la suscripción para no cobrar sin servicio.
 *  4. Registro web que no escribió en 1 h → un correo (plantilla asistente_activa_prueba) con botón a WhatsApp; el correo se borra.
 * Sin PII en consola: solo códigos.
 */
const HORA = 3_600_000;

export async function procesarAsistente(): Promise<{ avisos: number; activados: number; cancelados: number; vencidos: number; seguimientos: number; recordatorios: number; correos: number }> {
  const db = createServiceClient();
  const out = { avisos: 0, activados: 0, cancelados: 0, vencidos: 0, seguimientos: 0, recordatorios: 0, correos: 0 };
  if (!db) return out;
  const ahora = Date.now();

  const { data: pruebas } = await db.from("asistente_espacios")
    .select("id,nombre,mp_estado,prueba_vence_at,aviso_dia4_at")
    .eq("estado", "prueba").is("aviso_dia4_at", null).lte("prueba_vence_at", new Date(ahora + 24 * HORA).toISOString()).limit(25);
  for (const e of (pruebas ?? []) as Array<{ id: string; nombre: string; mp_estado: string | null; prueba_vence_at: string }>) {
    // Se marca primero: un fallo no debe repetir el aviso cada minuto.
    await db.from("asistente_espacios").update({ aviso_dia4_at: new Date().toISOString() }).eq("id", e.id);
    if (new Date(e.prueba_vence_at).getTime() <= ahora) continue;
    const { data: dueno } = await db.from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", e.id).eq("rol", "dueno").maybeSingle();
    if (!dueno) continue;
    const d = dueno as { numero: string; contexto_at: string | null };
    const texto = textoAvisoPrueba(e.nombre, e.mp_estado === "authorized", metodosPago("basica").length ? undefined : process.env.ASISTENTE_ENLACE_PAGO?.trim() || undefined);
    try {
      const ventanaAbierta = d.contexto_at && ahora - new Date(d.contexto_at).getTime() < 23 * HORA;
      if (ventanaAbierta) await sendWhatsAppText(d.numero, texto);
      else await sendWhatsAppTemplate(d.numero, process.env.ASISTENTE_AVISO_TEMPLATE || "asistente_aviso_prueba", "es_MX", [e.nombre.slice(0, 60)]);
      out.avisos++;
    } catch (err) {
      console.error("[asistente/avisos] aviso", err instanceof Error ? err.message : "error");
    }
  }

  // Membresías: termina lo cancelado que ya cumplió lo pagado, reintenta cancelar anteriores y aplica cambios de plan.
  await procesarMembresias().catch(() => console.error("[asistente/avisos] membresias"));

  const { data: porActivar } = await db.from("asistente_espacios").select("id").eq("estado", "prueba").eq("mp_estado", "authorized").lte("prueba_vence_at", new Date(ahora).toISOString()).limit(50);
  for (const e of (porActivar ?? []) as Array<{ id: string }>) { await activarEspacio(e.id, null).then(() => { out.activados++; }).catch(() => {}); }

  const { data: sinEmpezar } = await db.from("asistente_altas").select("numero,mp_preapproval_id,pago_proveedor").not("mp_preapproval_id", "is", null).lt("updated_at", new Date(ahora - 72 * HORA).toISOString()).limit(25);
  for (const a of (sinEmpezar ?? []) as Array<{ numero: string; mp_preapproval_id: string; pago_proveedor: "mercadopago" | "paypal" | "stripe" | null }>) {
    const ok = await cancelarSuscripcion(a.mp_preapproval_id, a.pago_proveedor).catch(() => false);
    if (ok) { await db.from("asistente_altas").delete().eq("numero", a.numero); out.cancelados++; }
  }

  // 4. Pruebas sin tarjeta que ya terminaron: pasan a vencido aunque la persona no vuelva a escribir (→ lead «cancelado»).
  const { data: terminadas } = await db.from("asistente_espacios").select("id,mp_estado").eq("estado", "prueba").lte("prueba_vence_at", new Date(ahora).toISOString()).limit(50);
  for (const e of (terminadas ?? []) as Array<{ id: string; mp_estado: string | null }>) {
    if (e.mp_estado === "authorized") continue;
    await marcarVencido(e.id).then(() => { out.vencidos++; }).catch(() => {});
  }

  // 5. Seguimiento posventa SOLO con permiso de WhatsApp: +2 días «qué más puedes hacer» y +15 «reactiva tu prueba».
  //    Va con plantilla (la ventana de 24 h ya se cerró). Se marca antes de enviar: nunca se repite. Una baja se respeta.
  const { data: cancelados } = await db.from("asistente_espacios").select("id,nombre,cancelado_at,prueba_vence_at,seguimiento_2d_at,seguimiento_15d_at,reactivado_at").not("cancelado_at", "is", null).neq("estado", "activo").limit(50);
  for (const e of (cancelados ?? []) as Array<{ id: string; nombre: string; cancelado_at: string; prueba_vence_at: string; seguimiento_2d_at: string | null; seguimiento_15d_at: string | null; reactivado_at: string | null }>) {
    // Se cuenta desde lo último entre la cancelación y el fin de la prueba: quien cancela el día 1 sigue usándolo hasta el 5.
    const desde = ahora - Math.max(new Date(e.cancelado_at).getTime(), new Date(e.prueba_vence_at).getTime());
    const toca: "2d" | "15d" | null = !e.seguimiento_2d_at && desde >= 2 * 24 * HORA ? "2d" : !e.seguimiento_15d_at && !e.reactivado_at && desde >= 15 * 24 * HORA ? "15d" : null;
    if (!toca) continue;
    await db.from("asistente_espacios").update({ [`seguimiento_${toca}_at`]: new Date().toISOString() }).eq("id", e.id);
    const { data: dueno } = await db.from("asistente_miembros").select("numero").eq("espacio_id", e.id).eq("rol", "dueno").maybeSingle();
    if (!dueno || !(await permisoWhatsapp(dueno.numero))) continue;
    const plantilla = toca === "2d" ? (process.env.ASISTENTE_SEGUIMIENTO_TEMPLATE || "asistente_seguimiento_2d") : (process.env.ASISTENTE_REACTIVAR_TEMPLATE || "asistente_reactivar_15d");
    try {
      await sendWhatsAppTemplate(dueno.numero, plantilla, "es_MX", [e.nombre.slice(0, 60)]);
      out.seguimientos++;
    } catch (err) {
      console.error("[asistente/avisos] seguimiento", err instanceof Error ? err.message : "error");
    }
  }

  // 6. Recordatorios vencidos: texto si quien lo pidió habló hace < 23 h; si no, plantilla `asistente_recordatorio`.
  //    Se marca antes de enviar (nunca se repite). Un espacio vencido ya no recibe recordatorios.
  const { data: vencidosR } = await db.from("asistente_recordatorios").select("id,espacio_id,numero,texto").is("enviado_at", null).is("cancelado_at", null).lte("vence_at", new Date(ahora).toISOString()).order("vence_at").limit(50);
  for (const r of (vencidosR ?? []) as Array<{ id: string; espacio_id: string; numero: string; texto: string }>) {
    await db.from("asistente_recordatorios").update({ enviado_at: new Date().toISOString() }).eq("id", r.id).is("enviado_at", null);
    const { data: esp } = await db.from("asistente_espacios").select("estado,mp_estado,prueba_vence_at").eq("id", r.espacio_id).maybeSingle();
    if (!esp || esp.estado === "vencido" || (esp.estado === "prueba" && esp.mp_estado !== "authorized" && new Date(esp.prueba_vence_at).getTime() <= ahora)) continue;
    const { data: m } = await db.from("asistente_miembros").select("contexto_at").eq("numero", r.numero).maybeSingle();
    try {
      const abierta = m?.contexto_at && ahora - new Date(m.contexto_at).getTime() < 23 * HORA;
      if (abierta) await sendWhatsAppText(r.numero, `⏰ Recordatorio: ${r.texto}`);
      else await sendWhatsAppTemplate(r.numero, process.env.ASISTENTE_RECORDATORIO_TEMPLATE || "asistente_recordatorio", "es_MX", [r.texto.replace(/\s+/g, " ").slice(0, 200)]);
      out.recordatorios++;
    } catch (err) {
      console.error("[asistente/avisos] recordatorio", err instanceof Error ? err.message : "error");
    }
  }

  // 4. Se registró en la web y en una hora no escribió: un solo correo con el botón a WhatsApp.
  const { data: sinEscribir } = await db.from("asistente_altas").select("numero,correo,giro,updated_at")
    .not("correo", "is", null).lte("updated_at", new Date(ahora - HORA).toISOString()).limit(25);
  for (const a of (sinEscribir ?? []) as Array<{ numero: string; correo: string; giro: string | null; updated_at: string }>) {
    // Se borra primero: el correo solo servía para esto y un fallo no debe repetirlo.
    await db.from("asistente_altas").update({ correo: null, correo_recordatorio_at: new Date().toISOString() }).eq("numero", a.numero);
    if (ahora - new Date(a.updated_at).getTime() > 23 * HORA) continue; // el alta ya caducó
    const r = await enviarCorreoCrm({
      plantillaSlug: "asistente_activa_prueba", correo: a.correo, contactId: await leadIdPorNumero(a.numero), vars: {},
      idempotencyKey: `asistente_activa:${a.numero}:${a.updated_at}`,
      boton: { texto: "Abrir WhatsApp", url: enlaceWhatsappAlta(esGiroAlta(a.giro) ? a.giro : null) },
    });
    if (r.estado === "enviado") out.correos++;
    else console.error("[asistente/avisos] correo", r.motivo);
  }

  return out;
}
