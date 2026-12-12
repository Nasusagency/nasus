/**
 * Leads del sitio del negocio y correos a sus clientes (puro: sin red ni base).
 * El formulario es público: todo lo que llega es dato no confiable, se limpia y se recorta aquí.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { EMAIL_RE } from "@/lib/email/core";

export type EstadoLead = "nuevo" | "contactado" | "ganado" | "perdido";
export const ESTADOS_LEAD: EstadoLead[] = ["nuevo", "contactado", "ganado", "perdido"];
export const NOMBRE_ESTADO: Record<EstadoLead, string> = { nuevo: "Nuevo", contactado: "Contactado", ganado: "Ganado", perdido: "Perdido" };
export const esEstadoLead = (v: unknown): v is EstadoLead => ESTADOS_LEAD.includes(v as EstadoLead);

export const esFormClave = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{24}$/.test(v);

/** Límites del formulario público. */
export const LEADS_IP_HORA = 5;
export const LEADS_ESPACIO_DIA = 200;
/** Correos: por espacio al día y al mes (la cuenta de Resend es compartida con Nasus). */
export const CORREOS_DIA_DEFAULT = 20;
export const CORREOS_MES_DEFAULT = 300;
export const ASUNTO_MAX = 150;
export const CUERPO_MAX = 5000;

export function textoConsentimiento(negocio: string): string {
  return `Acepto recibir novedades y promociones de ${negocio.slice(0, 80)} por correo. Puedo darme de baja cuando quiera.`;
}

const invisibles = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁠-⁤﻿]/g;
const linea = (v: unknown, max: number) => typeof v === "string" ? v.replace(invisibles, "").replace(/\s+/g, " ").trim().slice(0, max) : "";

export interface LeadEntrada { nombre: string; telefono: string; correo: string; mensaje: string; acepta: boolean }

/**
 * Valida lo que llega del formulario. Pide nombre y al menos teléfono o correo. El honeypot (`website`)
 * lleno = bot: se responde «ok» sin guardar. Devuelve el motivo para no guardar, o los datos limpios.
 */
export function limpiarLead(raw: Record<string, unknown>): { ok: true; lead: LeadEntrada } | { ok: false; motivo: "bot" | "faltan_datos" | "correo_invalido" } {
  if (linea(raw.website, 200)) return { ok: false, motivo: "bot" };
  const nombre = linea(raw.nombre, 120);
  const correo = linea(raw.correo, 254).toLowerCase();
  const telefono = linea(raw.telefono, 30).replace(/[^\d+]/g, "").slice(0, 20);
  const mensaje = typeof raw.mensaje === "string" ? raw.mensaje.replace(invisibles, "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 1000) : "";
  if (correo && !EMAIL_RE.test(correo)) return { ok: false, motivo: "correo_invalido" };
  if (!nombre || (!correo && telefono.replace(/\D/g, "").length < 8)) return { ok: false, motivo: "faltan_datos" };
  const acepta = raw.acepto === true || raw.acepto === "on" || raw.acepto === "si" || raw.acepto === "1" || raw.acepto === "true";
  return { ok: true, lead: { nombre, telefono: telefono.replace(/\D/g, "").length >= 8 ? telefono : "", correo, mensaje, acepta: acepta && !!correo } };
}

/** Solo el dominio de la página de origen (sin ruta ni query). */
export function dominioDe(url: string | null | undefined): string | null {
  if (!url) return null;
  try { const h = new URL(url).hostname.toLowerCase(); return h ? h.slice(0, 120) : null; } catch { return null; }
}

/** Número para wa.me: 10 dígitos de México → 52 + número. */
export function numeroWa(telefono: string | null | undefined): string | null {
  const d = (telefono ?? "").replace(/\D/g, "");
  if (d.length === 10) return `52${d}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

// ── Baja de correos de un negocio (firmada, no caduca) ───────────────────────

const firmaBaja = (leadId: string, secreto: string) => createHmac("sha256", secreto).update(`asistente-baja:${leadId}`).digest("base64url");

export function firmarBajaLead(leadId: string, secreto: string): string {
  return `${leadId}.${firmaBaja(leadId, secreto)}`;
}

export function verificarBajaLead(token: string, secreto: string): string | null {
  const [id, sig] = token.split(".");
  if (!id || !sig || !secreto || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const a = Buffer.from(firmaBaja(id, secreto));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

/** Nombre del remitente: el del negocio, sin caracteres que rompan el encabezado. */
export function remitenteNegocio(negocio: string, desde: string, propio = false): string {
  const direccion = desde.match(/<([^>]+)>/)?.[1] ?? desde;
  const nombre = (negocio === "Mi negocio" ? "" : negocio).replace(/["<>\\]/g, "").replace(/[\r\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Tu negocio";
  // Con dominio propio verificado sale de su dirección y con su nombre; si no, de la de Nasus «vía Nasus».
  return propio ? `"${nombre}" <${direccion}>` : `"${nombre} vía Nasus" <${direccion}>`;
}

// ── Código para pegar en la página del negocio ───────────────────────────────

const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Formulario HTML simple: funciona en cualquier constructor que acepte HTML (sin JavaScript). */
export function codigoFormulario(base: string, clave: string, negocio: string): string {
  const accion = `${base.replace(/\/$/, "")}/api/f/${clave}`;
  const consentimiento = escAttr(textoConsentimiento(negocio));
  return `<form action="${accion}" method="post" style="display:grid;gap:10px;max-width:420px;font-family:inherit">
  <input name="nombre" required maxlength="120" placeholder="Tu nombre" style="padding:10px;border:1px solid #ccc;border-radius:8px">
  <input name="telefono" type="tel" maxlength="20" placeholder="WhatsApp o teléfono" style="padding:10px;border:1px solid #ccc;border-radius:8px">
  <input name="correo" type="email" maxlength="254" placeholder="Correo" style="padding:10px;border:1px solid #ccc;border-radius:8px">
  <textarea name="mensaje" maxlength="1000" rows="4" placeholder="¿En qué te ayudamos?" style="padding:10px;border:1px solid #ccc;border-radius:8px"></textarea>
  <input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
  <label style="font-size:13px"><input type="checkbox" name="acepto" value="si"> ${consentimiento}</label>
  <a href="${base.replace(/\/$/, "")}/f/${clave}/privacidad" target="_blank" rel="noopener" style="font-size:12px;color:#666">Aviso de privacidad</a>
  <button type="submit" style="padding:12px;border:0;border-radius:8px;background:#111;color:#fff;font-weight:600">Enviar</button>
</form>`;
}

/** Respuesta del asistente a «¿quién me escribió?»: los 10 más recientes, sin repetir mensajes largos. */
export function formatearLeads(leads: Array<{ nombre: string | null; telefono: string | null; correo: string | null; mensaje: string | null; estado: EstadoLead; created_at: string }>, enlace: string): string {
  if (!leads.length) return "No hay contactos de tu página por ahora. Comparte tu enlace o pega el formulario: lo encuentras en tu tablero, en «Leads de tu web».";
  const f = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" });
  const lineas = leads.slice(0, 10).map((l) => {
    const contacto = [l.telefono, l.correo].filter(Boolean).join(" · ");
    const msg = l.mensaje ? `\n  «${l.mensaje.length > 120 ? `${l.mensaje.slice(0, 120)}…` : l.mensaje}»` : "";
    return `• ${l.nombre ?? "Sin nombre"} (${f.format(new Date(l.created_at))}, ${NOMBRE_ESTADO[l.estado].toLowerCase()})${contacto ? ` — ${contacto}` : ""}${msg}`;
  });
  const nuevos = leads.filter((l) => l.estado === "nuevo").length;
  return `📥 ${leads.length} contacto${leads.length === 1 ? "" : "s"}${nuevos ? ` (${nuevos} nuevo${nuevos === 1 ? "" : "s"})` : ""}:\n${lineas.join("\n")}${leads.length > 10 ? `\n…y ${leads.length - 10} más.` : ""}\n\nMárcalos como contactados o respóndeles en tu tablero: ${enlace}/leads`;
}
