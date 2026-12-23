import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import {
  EMAIL_RE, FIRMA_DEFAULT, REMITENTE_DEFAULT, conFirma, TOPE_DIARIO_DEFAULT, firmarBaja, motivoParaOmitir, primerNombre,
  rellenar, textoAHtml, type BotonCorreo, type CategoriaCorreo, type MotivoOmision,
} from "./core";

/**
 * Correos del CRM desde news@nasus.online (Resend). Reglas, en este orden:
 * plantilla activa → correo válido → baja respetada siempre → marketing solo con
 * permiso 'granted' → tope diario. Un idempotencyKey evita enviar dos veces lo mismo.
 * Nunca lanza: devuelve el resultado para que quien llama decida.
 */

export interface PlantillaCorreo {
  id: string;
  slug: string;
  nombre: string;
  categoria: CategoriaCorreo;
  asunto: string;
  cuerpo: string;
  activa: boolean;
  updated_at: string;
}

export type ResultadoEnvio =
  | { estado: "enviado"; resendId: string }
  | { estado: "omitido"; motivo: MotivoOmision }
  | { estado: "fallido"; motivo: string };

export interface EnvioInput {
  plantillaSlug: string;
  /** Correo del destinatario. No se guarda en email_envios. */
  correo: string;
  contactId: string | null;
  vars: { nombre?: string | null; empresa?: string | null };
  idempotencyKey: string;
  /** Texto que arma el código (p. ej. lo que incluye un plan) y va después del cuerpo de la plantilla. */
  bloque?: string;
  /** Botón (enlace https) al final del cuerpo; en el texto plano va como línea con la URL. */
  boton?: BotonCorreo;
  /** Solo para la prueba al administrador: ignora si la plantilla está inactiva y no cuenta para el tope. */
  prueba?: boolean;
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
}

function secretoBaja(): string | null {
  return process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.ADMIN_JWT_SECRET || null;
}

export async function enviarCorreoCrm(input: EnvioInput): Promise<ResultadoEnvio> {
  const db = createServiceClient();
  const apiKey = process.env.RESEND_API_KEY;
  if (!db || !apiKey) return { estado: "fallido", motivo: "no_configurado" };

  const correo = input.correo.trim().toLowerCase();
  const { data: plantilla, error: pErr } = await db.from("email_plantillas").select("*").eq("slug", input.plantillaSlug).maybeSingle();
  if (pErr || !plantilla) return { estado: "fallido", motivo: "plantilla_no_existe" };
  const p = plantilla as PlantillaCorreo;

  // Se reclama la clave primero: si ya existe, este envío ya se intentó.
  const { data: fila, error: insErr } = await db.from("email_envios")
    .insert({ plantilla_slug: p.slug, contact_id: input.contactId, estado: "pendiente", idempotency_key: input.idempotencyKey })
    .select("id").single();
  if (insErr?.code === "23505") return { estado: "omitido", motivo: "duplicado" };
  if (insErr || !fila) return { estado: "fallido", motivo: "registro" };

  const cerrar = async (cambios: Record<string, unknown>) => {
    const { error } = await db.from("email_envios").update(cambios).eq("id", fila.id);
    if (error) console.error(`[email] registro_fallo code=${error.code}`);
  };

  try {
    const permiso = await permisoCorreo(correo);
    const desde = new Date(Date.now() - 24 * 3_600_000).toISOString();
    const { count } = await db.from("email_envios").select("id", { count: "exact", head: true }).eq("estado", "enviado").gte("created_at", desde);

    const omitir = motivoParaOmitir({
      categoria: p.categoria,
      plantillaActiva: p.activa || Boolean(input.prueba),
      correoValido: EMAIL_RE.test(correo),
      permiso,
      enviadosHoy: input.prueba ? 0 : (count ?? 0),
      tope: Number(process.env.EMAIL_DAILY_CAP) || TOPE_DIARIO_DEFAULT,
    });
    // En una prueba al administrador solo importa que el correo sea válido.
    if (omitir && !(input.prueba && (omitir === "sin_permiso" || omitir === "baja"))) {
      await cerrar({ estado: "omitido", motivo: omitir });
      return { estado: "omitido", motivo: omitir };
    }

    const vars = { nombre: primerNombre(input.vars.nombre) || "", empresa: input.vars.empresa?.trim() || "tu empresa" };
    const asunto = rellenar(p.asunto, vars);
    const boton = input.boton && /^https:\/\//.test(input.boton.url) ? input.boton : null;
    const cuerpoHtml = rellenar(p.cuerpo, vars) + (input.bloque?.trim() ? `\n\n${input.bloque.trim()}` : "");
    const texto = cuerpoHtml + (boton ? `\n\n${boton.texto}: ${boton.url}` : "");

    const firma = await obtenerFirma();
    const headers: Record<string, string> = { "Idempotency-Key": input.idempotencyKey };
    let html = textoAHtml(cuerpoHtml, undefined, firma, boton);
    let textoFinal = conFirma(texto, firma);
    if (p.categoria === "marketing") {
      const secreto = secretoBaja();
      if (!secreto) {
        await cerrar({ estado: "fallido", motivo: "sin_secreto_baja" });
        return { estado: "fallido", motivo: "sin_secreto_baja" };
      }
      const enlace = `${siteUrl()}/baja?t=${firmarBaja(correo, input.contactId, secreto)}`;
      const aviso = "Recibes este correo porque aceptaste recibir novedades de Nasus.";
      html = textoAHtml(cuerpoHtml, { texto: aviso, enlace }, firma, boton);
      textoFinal = `${textoFinal}\n\n--\n${aviso}\nDarme de baja: ${enlace}`;
      headers["List-Unsubscribe"] = `<${enlace}>`;
      headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || REMITENTE_DEFAULT,
        to: [correo],
        subject: input.prueba ? `[Prueba] ${asunto}` : asunto,
        text: textoFinal,
        html,
        headers,
        ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      // Solo el status: el cuerpo del error puede repetir el destinatario.
      await cerrar({ estado: "fallido", motivo: `resend_${res.status}` });
      return { estado: "fallido", motivo: `resend_${res.status}` };
    }
    const data = await res.json().catch(() => ({})) as { id?: string };
    await cerrar({ estado: "enviado", resend_id: data.id ?? null });
    return { estado: "enviado", resendId: data.id ?? "" };
  } catch (err) {
    console.error(`[email] envio_fallo ${err instanceof Error ? err.name : "error"}`);
    await cerrar({ estado: "fallido", motivo: "error" });
    return { estado: "fallido", motivo: "error" };
  }
}

/** ¿Está encendida esa plantilla? (para no ofrecer en la página un correo que no va a salir) */
export async function plantillaActiva(slug: string): Promise<boolean> {
  const db = process.env.RESEND_API_KEY ? createServiceClient() : null;
  if (!db) return false;
  const { data } = await db.from("email_plantillas").select("activa").eq("slug", slug).maybeSingle();
  return data?.activa === true;
}

/** Firma editable desde /admin/correos (tabla email_ajustes). Vacía = sin firma; si falla la lectura, la de siempre. */
export async function obtenerFirma(): Promise<string> {
  const db = createServiceClient();
  if (!db) return FIRMA_DEFAULT;
  const { data, error } = await db.from("email_ajustes").select("valor").eq("clave", "firma").maybeSingle();
  if (error) return FIRMA_DEFAULT;
  return data ? String(data.valor) : FIRMA_DEFAULT;
}

async function permisoCorreo(correo: string): Promise<"granted" | "revoked" | null> {
  const db = createServiceClient();
  if (!db) return null;
  const { data } = await db.from("crm_consent_status").select("status").eq("channel", "email").eq("address", correo).maybeSingle();
  return (data?.status as "granted" | "revoked" | undefined) ?? null;
}

/** Confirmación al llenar el formulario del sitio (una sola vez por contacto). */
export async function enviarBienvenida(p: { correo: string; contactId: string; nombre: string; empresa: string }): Promise<void> {
  const r = await enviarCorreoCrm({
    plantillaSlug: "bienvenida",
    correo: p.correo,
    contactId: p.contactId,
    vars: { nombre: p.nombre, empresa: p.empresa },
    idempotencyKey: `bienvenida:${p.contactId}`,
  });
  if (r.estado === "fallido") console.error(`[email] bienvenida ${r.motivo}`);
}
