/**
 * Piezas puras del correo del CRM (sin base de datos ni red, para poder probarlas).
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export type CategoriaCorreo = "transaccional" | "marketing";

export const REMITENTE_DEFAULT = "Nasus <news@nasus.online>";
export const TOPE_DIARIO_DEFAULT = 100;

export type MotivoOmision = "plantilla_inactiva" | "sin_correo" | "sin_permiso" | "baja" | "tope_diario" | "duplicado";

export interface ContextoEnvio {
  categoria: CategoriaCorreo;
  plantillaActiva: boolean;
  correoValido: boolean;
  /** Última decisión del contacto sobre el canal correo (crm_consent_status). */
  permiso: "granted" | "revoked" | null;
  enviadosHoy: number;
  tope: number;
}

/** Decide si un correo puede salir; null = sí. Las bajas se respetan siempre. */
export function motivoParaOmitir(c: ContextoEnvio): MotivoOmision | null {
  if (!c.plantillaActiva) return "plantilla_inactiva";
  if (!c.correoValido) return "sin_correo";
  if (c.permiso === "revoked") return "baja";
  if (c.categoria === "marketing" && c.permiso !== "granted") return "sin_permiso";
  if (c.enviadosHoy >= c.tope) return "tope_diario";
  return null;
}

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

/** Rellena {{variable}}; lo que no se conoce queda vacío, nunca como "{{x}}". */
export function rellenar(texto: string, vars: Record<string, string | undefined>): string {
  return texto.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_, k: string) => (vars[k.toLowerCase()] ?? "").trim());
}

export function primerNombre(nombre: string | null | undefined): string {
  return (nombre ?? "").trim().split(/\s+/)[0] ?? "";
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Texto plano → HTML sencillo (párrafos y saltos de línea), siempre escapado. */
export const FIRMA_DEFAULT = "Equipo Nasus\nSoluciones tecnológicas artesanales\nnasus.mx";
export const FIRMA_MAX = 500;

/** Firma → texto plano, separada del mensaje; vacía si no hay firma. */
export function conFirma(texto: string, firma?: string | null): string {
  const f = (firma ?? "").trim();
  return f ? `${texto.trim()}\n\n${f}` : texto;
}

/** Firma → bloque HTML: dominios simples (nasus.mx) quedan como enlace. */
export function firmaAHtml(firma?: string | null): string {
  const f = (firma ?? "").trim();
  if (!f) return "";
  const cuerpo = esc(f).split("\n").map(l =>
    l.replace(/\b((?:[a-z0-9-]+\.)+(?:mx|com|lat|online))\b(?![/@\w-])/gi, (d, dom: string) => `<a href="https://${dom}" style="color:#555">${dom}</a>`),
  ).join("<br>");
  return `<p style="margin:24px 0 0;padding-top:12px;border-top:1px solid #ddd;font-size:14px;line-height:1.5;color:#555">${cuerpo}</p>`;
}

export interface BotonCorreo { texto: string; url: string }

export function textoAHtml(texto: string, pie?: { texto: string; enlace: string }, firma?: string | null, boton?: BotonCorreo | null): string {
  const parrafos = texto.trim().split(/\n{2,}/).map(p => `<p style="margin:0 0 16px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("")
    + (boton && /^https:\/\//.test(boton.url)
      ? `<p style="margin:8px 0 24px"><a href="${esc(boton.url)}" style="display:inline-block;background:#25d366;color:#0d0d14;font-weight:600;text-decoration:none;padding:12px 22px;border-radius:8px">${esc(boton.texto)}</a></p>`
      : "");
  const footer = pie
    ? `<p style="margin:24px 0 0;font-size:12px;color:#777">${esc(pie.texto)} <a href="${esc(pie.enlace)}" style="color:#777">Darme de baja</a></p>`
    : "";
  return `<div style="font:16px/1.55 -apple-system,Segoe UI,Arial,sans-serif;color:#111;max-width:560px">${parrafos}${firmaAHtml(firma)}${footer}</div>`;
}

// ─── Enlace de baja firmado ──────────────────────────────────────────────────

function firma(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(`baja:${payload}`).digest("base64url");
}

/** Token de un solo propósito: correo + contacto, firmado. No caduca (una baja siempre debe funcionar). */
export function firmarBaja(correo: string, contactId: string | null, secret: string): string {
  const payload = Buffer.from(JSON.stringify({ e: correo.trim().toLowerCase(), c: contactId }), "utf8").toString("base64url");
  return `${payload}.${firma(payload, secret)}`;
}

export function verificarBaja(token: string, secret: string): { correo: string; contactId: string | null } | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !secret) return null;
  const esperada = Buffer.from(firma(payload, secret));
  const recibida = Buffer.from(sig);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { e?: unknown; c?: unknown };
    if (typeof data.e !== "string" || !EMAIL_RE.test(data.e)) return null;
    return { correo: data.e, contactId: typeof data.c === "string" ? data.c : null };
  } catch {
    return null;
  }
}

export function enmascararCorreo(correo: string): string {
  const [user = "", dominio = ""] = correo.split("@");
  return `${user.slice(0, 1)}${"*".repeat(Math.max(user.length - 1, 2))}@${dominio}`;
}
