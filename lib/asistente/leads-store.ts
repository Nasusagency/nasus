import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
// Lo que manda el asistente por su cuenta también queda en el inbox de Nasus.
import { enviarPlantillaAsistente as sendWhatsAppTemplate, enviarTextoAsistente as sendWhatsAppText } from "./enviar";
import { EMAIL_RE, REMITENTE_DEFAULT, textoAHtml } from "@/lib/email/core";
import { moduloActivo } from "./modulos";
import { remitenteVerificado } from "./correo-dominio";
import type { Espacio } from "./store";
import {
  ASUNTO_MAX, CORREOS_DIA_DEFAULT, CORREOS_MES_DEFAULT, CUERPO_MAX, LEADS_ESPACIO_DIA, LEADS_IP_HORA,
  firmarBajaLead, remitenteNegocio, textoConsentimiento, type EstadoLead, type LeadEntrada,
} from "./leads";

/**
 * Leads del sitio del negocio (módulo «leads») y correos a ellos (módulo «correos»). Todo filtrado por
 * espacio_id. Nunca PII en consola: los errores registran solo códigos.
 */

const HORA = 3_600_000;

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_supabase");
  return c;
}

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const secreto = () => process.env.ASISTENTE_TABLERO_SECRET || process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.ADMIN_JWT_SECRET || "";

export type EspacioForm = Pick<Espacio, "id" | "nombre" | "plan" | "modulos" | "estado" | "prueba_vence_at" | "mp_estado" | "limite_movimientos">;

export interface Lead {
  id: string; nombre: string | null; telefono: string | null; correo: string | null; mensaje: string | null;
  origen: "formulario" | "enlace"; pagina: string | null; estado: EstadoLead; acepta_correos: boolean; baja_at: string | null; created_at: string;
}
const COLS_LEAD = "id,nombre,telefono,correo,mensaje,origen,pagina,estado,acepta_correos,baja_at,created_at";

/** El negocio sigue vigente (no vencido): si no, el formulario deja de recibir. */
export function espacioRecibe(e: EspacioForm, ahora = Date.now()): boolean {
  if (!moduloActivo(e.plan, e.modulos, "leads")) return false;
  if (e.estado === "vencido") return false;
  return !(e.estado === "prueba" && Date.parse(e.prueba_vence_at) < ahora && e.mp_estado !== "authorized");
}

export async function espacioPorFormClave(clave: string): Promise<EspacioForm | null> {
  const { data, error } = await db().from("asistente_espacios").select("id,nombre,plan,modulos,estado,prueba_vence_at,mp_estado,limite_movimientos").eq("form_clave", clave).maybeSingle();
  if (error) throw new Error("asistente_form_lectura");
  return (data as EspacioForm | null) ?? null;
}

/**
 * El botón «Contáctanos» se cargó en una página: se anota el dominio para marcar la página como conectada.
 * Solo escribe si cambió el dominio o pasaron 6 h (no en cada visita). Nunca lanza.
 */
export async function anotarBoton(clave: string, dominio: string | null): Promise<void> {
  if (!dominio || /(^|\.)(nasus\.mx|nasus\.lat|localhost|vercel\.app)$/.test(dominio)) return;
  try {
    const { data } = await db().from("asistente_espacios").select("id,boton_dominio,boton_visto_at").eq("form_clave", clave).maybeSingle();
    const e = data as { id: string; boton_dominio: string | null; boton_visto_at: string | null } | null;
    if (!e) return;
    if (e.boton_dominio === dominio && e.boton_visto_at && Date.now() - Date.parse(e.boton_visto_at) < 6 * 3600_000) return;
    await db().from("asistente_espacios").update({ boton_dominio: dominio.slice(0, 253), boton_visto_at: new Date().toISOString() }).eq("id", e.id);
  } catch { /* no afecta al botón */ }
}

/** Dónde se vio funcionando el botón «Contáctanos» en los últimos 30 días (null si no se ha visto). */
export async function botonDetectado(espacioId: string): Promise<{ dominio: string; vistoAt: string } | null> {
  const { data } = await db().from("asistente_espacios").select("boton_dominio,boton_visto_at").eq("id", espacioId).maybeSingle();
  const e = data as { boton_dominio: string | null; boton_visto_at: string | null } | null;
  if (!e?.boton_dominio || !e.boton_visto_at || Date.now() - Date.parse(e.boton_visto_at) > 30 * 24 * HORA) return null;
  return { dominio: e.boton_dominio, vistoAt: e.boton_visto_at };
}

export async function formClave(espacioId: string, rotar = false): Promise<string> {
  if (!rotar) {
    const { data } = await db().from("asistente_espacios").select("form_clave").eq("id", espacioId).maybeSingle();
    const actual = (data as { form_clave: string | null } | null)?.form_clave;
    if (actual) return actual;
  }
  const nueva = randomBytes(12).toString("hex");
  const { error } = await db().from("asistente_espacios").update({ form_clave: nueva }).eq("id", espacioId);
  if (error) throw new Error("asistente_form_clave");
  return nueva;
}

export async function leerFormClave(espacioId: string): Promise<string | null> {
  const { data } = await db().from("asistente_espacios").select("form_clave,correo_respuesta").eq("id", espacioId).maybeSingle();
  return (data as { form_clave: string | null } | null)?.form_clave ?? null;
}

export function hashIp(ip: string | null): string | null {
  const s = secreto();
  if (!ip || !s) return null;
  return createHmac("sha256", s).update(`lead|${new Date().toISOString().slice(0, 10)}|${ip}`).digest("hex");
}

/** Guarda un lead. Límites por IP (hora) y por negocio (día); el mismo contacto en 10 min no se duplica. */
export async function guardarLead(e: EspacioForm, lead: LeadEntrada, origen: "formulario" | "enlace", pagina: string | null, ipHash: string | null): Promise<"ok" | "limite"> {
  const d = db();
  const hace = (ms: number) => new Date(Date.now() - ms).toISOString();
  if (ipHash) {
    const { count } = await d.from("asistente_leads").select("id", { count: "exact", head: true }).eq("espacio_id", e.id).eq("ip_hash", ipHash).gte("created_at", hace(HORA));
    if ((count ?? 0) >= LEADS_IP_HORA) return "limite";
  }
  const { count: delDia } = await d.from("asistente_leads").select("id", { count: "exact", head: true }).eq("espacio_id", e.id).gte("created_at", hace(24 * HORA));
  if ((delDia ?? 0) >= LEADS_ESPACIO_DIA) return "limite";
  const clave = lead.correo ? ["correo", lead.correo] as const : ["telefono", lead.telefono] as const;
  const { data: previo } = await d.from("asistente_leads").select("id").eq("espacio_id", e.id).eq(clave[0], clave[1]).gte("created_at", hace(10 * 60_000)).limit(1);
  if (previo?.length) return "ok";
  const ahora = new Date().toISOString();
  const { error } = await d.from("asistente_leads").insert({
    espacio_id: e.id, nombre: lead.nombre, telefono: lead.telefono || null, correo: lead.correo || null, mensaje: lead.mensaje || null,
    origen, pagina, acepta_correos: lead.acepta,
    consentimiento_texto: lead.acepta ? textoConsentimiento(e.nombre) : null, consentimiento_at: lead.acepta ? ahora : null,
    ip_hash: ipHash,
  });
  if (error) throw new Error(`asistente_lead_guardar_${error.code ?? "x"}`);
  return "ok";
}

/**
 * Avisa a los dueños que llegó un contacto (sin sus datos), máx. uno cada 15 min por negocio.
 * Texto dentro de la ventana de 23 h; fuera, la plantilla de recordatorio. Nunca lanza.
 */
export async function avisarLeadNuevo(e: EspacioForm): Promise<void> {
  try {
    const d = db();
    const limite = new Date(Date.now() - 15 * 60_000).toISOString();
    const { data: tomado } = await d.from("asistente_espacios").update({ leads_aviso_at: new Date().toISOString() })
      .eq("id", e.id).or(`leads_aviso_at.is.null,leads_aviso_at.lt.${limite}`).select("id");
    if (!tomado?.length) return;
    const { data } = await d.from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", e.id).eq("rol", "dueno").limit(5);
    for (const m of (data ?? []) as Array<{ numero: string; contexto_at: string | null }>) {
      try {
        if (m.contexto_at && Date.now() - Date.parse(m.contexto_at) < 23 * HORA) await sendWhatsAppText(m.numero, "📥 Te llegó un contacto nuevo desde tu página. Escribe TABLERO para verlo en «Leads».");
        else await sendWhatsAppTemplate(m.numero, process.env.ASISTENTE_RECORDATORIO_TEMPLATE || "asistente_recordatorio", "es_MX", ["Te llegó un contacto nuevo desde tu página, escribe TABLERO para verlo"]);
      } catch (err) {
        console.error("[asistente/leads] aviso", err instanceof Error ? err.message : "error");
      }
    }
  } catch (err) {
    console.error("[asistente/leads] aviso", err instanceof Error ? err.message : "error");
  }
}

export async function listarLeads(espacioId: string, limite = 500): Promise<Lead[]> {
  const { data, error } = await db().from("asistente_leads").select(COLS_LEAD).eq("espacio_id", espacioId).order("created_at", { ascending: false }).order("id").limit(limite);
  if (error) throw new Error("asistente_leads_lectura");
  return (data ?? []) as Lead[];
}

export async function contarLeadsNuevos(espacioId: string): Promise<number> {
  const { count } = await db().from("asistente_leads").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).eq("estado", "nuevo");
  return count ?? 0;
}

export async function cambiarEstadoLead(espacioId: string, leadId: string, estado: EstadoLead): Promise<boolean> {
  const { data, error } = await db().from("asistente_leads").update({ estado, updated_at: new Date().toISOString() }).eq("espacio_id", espacioId).eq("id", leadId).select("id");
  if (error) throw new Error("asistente_lead_estado");
  return !!data?.length;
}

/** Baja desde el enlace del correo: deja de recibir correos de ese negocio (también respuestas). */
export async function darBajaLead(leadId: string): Promise<boolean> {
  const { data, error } = await db().from("asistente_leads").update({ acepta_correos: false, baja_at: new Date().toISOString() }).eq("id", leadId).select("id");
  if (error) throw new Error("asistente_lead_baja");
  return !!data?.length;
}

export async function nombreNegocioDeLead(leadId: string): Promise<string | null> {
  const { data } = await db().from("asistente_leads").select("espacio_id").eq("id", leadId).maybeSingle();
  const esp = (data as { espacio_id: string } | null)?.espacio_id;
  if (!esp) return null;
  const { data: e } = await db().from("asistente_espacios").select("nombre").eq("id", esp).maybeSingle();
  return (e as { nombre: string } | null)?.nombre ?? null;
}

// ── Correos ─────────────────────────────────────────────────────────────────

export async function correoRespuesta(espacioId: string): Promise<string | null> {
  const { data } = await db().from("asistente_espacios").select("correo_respuesta").eq("id", espacioId).maybeSingle();
  return (data as { correo_respuesta: string | null } | null)?.correo_respuesta ?? null;
}

export async function guardarCorreoRespuesta(espacioId: string, correo: string | null): Promise<void> {
  const { error } = await db().from("asistente_espacios").update({ correo_respuesta: correo }).eq("id", espacioId);
  if (error) throw new Error("asistente_correo_respuesta");
}

const topeDia = () => Number(process.env.ASISTENTE_CORREOS_DIA) || CORREOS_DIA_DEFAULT;
const topeMes = () => Number(process.env.ASISTENTE_CORREOS_MES) || CORREOS_MES_DEFAULT;

export async function usoCorreos(espacioId: string): Promise<{ hoy: number; mes: number; topeDia: number; topeMes: number }> {
  const d = db();
  const contar = async (ms: number) => (await d.from("asistente_correos").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).eq("estado", "enviado").gte("created_at", new Date(Date.now() - ms).toISOString())).count ?? 0;
  const [hoy, mes] = await Promise.all([contar(24 * HORA), contar(30 * 24 * HORA)]);
  return { hoy, mes, topeDia: topeDia(), topeMes: topeMes() };
}

export type ResultadoCorreo = "enviado" | "sin_permiso" | "baja" | "sin_correo" | "tope" | "sin_respuesta" | "duplicado" | "fallido" | "no_configurado";

interface EnvioNegocio { espacio: Pick<Espacio, "id" | "nombre">; leadId: string; asunto: string; cuerpo: string; tipo: "respuesta" | "campana"; campanaId?: string; idem: string }

/**
 * Un correo del negocio a un lead. Respuesta: a quien escribió (sin baja). Campaña: solo con la casilla marcada.
 * Sale de la dirección de Nasus con el nombre del negocio; las respuestas van al correo del negocio.
 */
export async function enviarCorreoLead(p: EnvioNegocio): Promise<ResultadoCorreo> {
  const apiKey = process.env.RESEND_API_KEY;
  const s = secreto();
  if (!apiKey || !s) return "no_configurado";
  const d = db();
  const [replyTo, propio] = await Promise.all([correoRespuesta(p.espacio.id), remitenteVerificado(p.espacio.id).catch(() => null)]);
  if (!replyTo) return "sin_respuesta";
  const { data: l } = await d.from("asistente_leads").select("id,correo,acepta_correos,baja_at").eq("espacio_id", p.espacio.id).eq("id", p.leadId).maybeSingle();
  const lead = l as { id: string; correo: string | null; acepta_correos: boolean; baja_at: string | null } | null;
  if (!lead?.correo || !EMAIL_RE.test(lead.correo)) return "sin_correo";
  if (lead.baja_at) return "baja";
  if (p.tipo === "campana" && !lead.acepta_correos) return "sin_permiso";
  const uso = await usoCorreos(p.espacio.id);
  if (uso.hoy >= uso.topeDia || uso.mes >= uso.topeMes) return "tope";

  const asunto = p.asunto.replace(/[\r\n]+/g, " ").trim().slice(0, ASUNTO_MAX);
  const { data: fila, error: insErr } = await d.from("asistente_correos")
    .insert({ espacio_id: p.espacio.id, lead_id: lead.id, tipo: p.tipo, campana_id: p.campanaId ?? null, asunto, idempotency_key: p.idem })
    .select("id").single();
  if (insErr?.code === "23505") return "duplicado";
  if (insErr || !fila) return "fallido";
  const cerrar = (c: Record<string, unknown>) => d.from("asistente_correos").update(c).eq("id", fila.id).then(({ error }) => { if (error) console.error(`[asistente/correos] registro ${error.code}`); });

  const enlace = `${siteUrl()}/f/baja?t=${firmarBajaLead(lead.id, s)}`;
  const aviso = p.tipo === "campana" ? `Recibes este correo porque aceptaste recibir novedades de ${p.espacio.nombre}.` : `Recibes este correo porque le escribiste a ${p.espacio.nombre}.`;
  const cuerpo = p.cuerpo.trim().slice(0, CUERPO_MAX);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: propio ? remitenteNegocio(p.espacio.nombre, propio, true) : remitenteNegocio(p.espacio.nombre, process.env.EMAIL_FROM || REMITENTE_DEFAULT),
        to: [lead.correo],
        reply_to: replyTo,
        subject: asunto,
        text: `${cuerpo}\n\n--\n${aviso}\nDarme de baja: ${enlace}`,
        html: textoAHtml(cuerpo, { texto: aviso, enlace }),
        headers: { "Idempotency-Key": `asi-${p.idem}`.slice(0, 256), "List-Unsubscribe": `<${enlace}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) { await cerrar({ estado: "fallido", motivo: `resend_${res.status}` }); return "fallido"; }
    const data = await res.json().catch(() => ({})) as { id?: string };
    await cerrar({ estado: "enviado", resend_id: data.id ?? null });
    return "enviado";
  } catch (err) {
    console.error("[asistente/correos] envio", err instanceof Error ? err.name : "error");
    await cerrar({ estado: "fallido", motivo: "error" });
    return "fallido";
  }
}

/** Campaña: a los leads con la casilla marcada y sin baja, hasta lo que quede del tope del día. */
export async function enviarCampana(espacio: Pick<Espacio, "id" | "nombre">, asunto: string, cuerpo: string): Promise<{ enviados: number; pendientes: number; motivo?: ResultadoCorreo }> {
  if (!(await correoRespuesta(espacio.id))) return { enviados: 0, pendientes: 0, motivo: "sin_respuesta" };
  const { data, error } = await db().from("asistente_leads").select("id").eq("espacio_id", espacio.id).eq("acepta_correos", true).is("baja_at", null).not("correo", "is", null).order("created_at").order("id").limit(1000);
  if (error) throw new Error("asistente_campana_lectura");
  const ids = (data ?? []).map((x) => (x as { id: string }).id);
  const uso = await usoCorreos(espacio.id);
  const cupo = Math.max(0, Math.min(uso.topeDia - uso.hoy, uso.topeMes - uso.mes));
  const campanaId = crypto.randomUUID();
  let enviados = 0;
  for (const id of ids.slice(0, cupo)) {
    const r = await enviarCorreoLead({ espacio, leadId: id, asunto, cuerpo, tipo: "campana", campanaId, idem: `${campanaId}:${id}` });
    if (r === "enviado") enviados++;
    if (r === "tope" || r === "no_configurado") break;
  }
  return { enviados, pendientes: ids.length - enviados, motivo: cupo === 0 && ids.length ? "tope" : undefined };
}

export interface CampanaResumen { campana_id: string; asunto: string | null; enviados: number; fecha: string }

export async function historialCorreos(espacioId: string): Promise<{ campanas: CampanaResumen[]; respuestas: number }> {
  const { data } = await db().from("asistente_correos").select("tipo,campana_id,asunto,estado,created_at").eq("espacio_id", espacioId).order("created_at", { ascending: false }).limit(1000);
  const filas = (data ?? []) as Array<{ tipo: string; campana_id: string | null; asunto: string | null; estado: string; created_at: string }>;
  const mapa = new Map<string, CampanaResumen>();
  let respuestas = 0;
  for (const f of filas) {
    if (f.tipo === "respuesta") { if (f.estado === "enviado") respuestas++; continue; }
    if (!f.campana_id) continue;
    const c = mapa.get(f.campana_id) ?? { campana_id: f.campana_id, asunto: f.asunto, enviados: 0, fecha: f.created_at };
    if (f.estado === "enviado") c.enviados++;
    mapa.set(f.campana_id, c);
  }
  return { campanas: [...mapa.values()].slice(0, 20), respuestas };
}

export async function contarSuscritos(espacioId: string): Promise<number> {
  const { count } = await db().from("asistente_leads").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).eq("acepta_correos", true).is("baja_at", null).not("correo", "is", null);
  return count ?? 0;
}
