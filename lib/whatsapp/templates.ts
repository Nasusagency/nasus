/**
 * Plantillas de WhatsApp (Meta Graph API: /{WABA_ID}/message_templates).
 *
 * Usa el mismo WHATSAPP_TOKEN del 1602; necesita el permiso
 * whatsapp_business_management. La cuenta de WhatsApp Business (WABA) sale de
 * WHATSAPP_BUSINESS_ACCOUNT_ID o, si no está, de los permisos del propio token.
 * Crear y aprobar plantillas no cuesta; enviarlas sí (y Meta exige método de pago).
 */

const GRAPH_VERSION = "v21.0";
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;

export type CategoriaPlantilla = "UTILITY" | "MARKETING";

export interface PlantillaInput {
  name: string;
  category: CategoriaPlantilla;
  language: string;
  header?: string;
  body: string;
  footer?: string;
  /** Un ejemplo por variable {{n}} del cuerpo (Meta los exige para revisar). */
  bodyExamples: string[];
  headerExample?: string;
  quickReplies?: string[];
  urlButton?: { text: string; url: string };
}

export interface PlantillaMeta {
  id: string;
  name: string;
  status: string;
  category: string;
  language: string;
  rejected_reason?: string;
  quality?: string;
  body: string;
  header?: string;
  footer?: string;
}

export class PlantillaError extends Error {
  constructor(public readonly code: string, message: string, public readonly status = 400) {
    super(message);
  }
}

/** Variables {{n}} en orden de aparición. */
export function variables(texto: string): number[] {
  return [...texto.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map(m => Number(m[1]));
}

/** Reglas de Meta que conviene rechazar antes de mandar la solicitud. */
export function validarPlantilla(p: PlantillaInput): string[] {
  const errores: string[] = [];
  if (!/^[a-z0-9_]{1,512}$/.test(p.name)) errores.push("El nombre solo admite minúsculas, números y guion bajo.");
  if (!["UTILITY", "MARKETING"].includes(p.category)) errores.push("Categoría inválida.");
  if (!/^[a-z]{2}(_[A-Z]{2})?$/.test(p.language)) errores.push("Idioma inválido (ej. es_MX).");
  const body = p.body.trim();
  if (!body) errores.push("El cuerpo es obligatorio.");
  if (body.length > 1024) errores.push("El cuerpo pasa de 1024 caracteres.");
  const vars = variables(body);
  if (vars.some((n, i) => n !== i + 1)) errores.push("Las variables deben ir en orden: {{1}}, {{2}}, {{3}}…");
  if (/^\s*\{\{\s*\d+\s*\}\}|\{\{\s*\d+\s*\}\}\s*[.!?]?\s*$/.test(body)) errores.push("Meta rechaza cuerpos que empiezan o terminan con una variable.");
  if (p.bodyExamples.length !== vars.length || p.bodyExamples.some(e => !e.trim())) errores.push("Falta un ejemplo por cada variable del cuerpo.");
  if (p.header) {
    if (p.header.length > 60) errores.push("El encabezado pasa de 60 caracteres.");
    const hv = variables(p.header);
    if (hv.length > 1 || (hv.length === 1 && hv[0] !== 1)) errores.push("El encabezado admite solo la variable {{1}}.");
    if (hv.length === 1 && !p.headerExample?.trim()) errores.push("Falta el ejemplo del encabezado.");
  }
  if (p.footer && (p.footer.length > 60 || variables(p.footer).length)) errores.push("El pie es de hasta 60 caracteres y sin variables.");
  if ((p.quickReplies?.length ?? 0) > 3) errores.push("Máximo 3 respuestas rápidas.");
  if (p.quickReplies?.some(q => !q.trim() || q.length > 25)) errores.push("Cada respuesta rápida es de 1 a 25 caracteres.");
  if (p.urlButton && (!p.urlButton.text.trim() || p.urlButton.text.length > 25 || !/^https:\/\/\S+$/.test(p.urlButton.url))) {
    errores.push("El botón de enlace necesita texto (máx. 25) y una URL https.");
  }
  return errores;
}

export function componentesMeta(p: PlantillaInput): Record<string, unknown>[] {
  const comps: Record<string, unknown>[] = [];
  if (p.header?.trim()) {
    comps.push({
      type: "HEADER", format: "TEXT", text: p.header.trim(),
      ...(variables(p.header).length ? { example: { header_text: [p.headerExample!.trim()] } } : {}),
    });
  }
  comps.push({
    type: "BODY", text: p.body.trim(),
    ...(p.bodyExamples.length ? { example: { body_text: [p.bodyExamples.map(e => e.trim())] } } : {}),
  });
  if (p.footer?.trim()) comps.push({ type: "FOOTER", text: p.footer.trim() });
  const buttons = [
    ...(p.quickReplies ?? []).map(text => ({ type: "QUICK_REPLY", text: text.trim() })),
    ...(p.urlButton ? [{ type: "URL", text: p.urlButton.text.trim(), url: p.urlButton.url }] : []),
  ];
  if (buttons.length) comps.push({ type: "BUTTONS", buttons });
  return comps;
}

function token(): string {
  const t = process.env.WHATSAPP_TOKEN;
  if (!t) throw new PlantillaError("whatsapp_not_configured", "Falta WHATSAPP_TOKEN.", 503);
  return t;
}

async function graph(path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  const res = await fetch(`${GRAPH}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token()}`, "content-type": "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(15_000),
  });
  const json = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (!res.ok) {
    const err = (json.error ?? {}) as { message?: string; error_user_msg?: string; code?: number };
    // Los errores de plantillas no contienen datos de contactos: se muestran al admin.
    throw new PlantillaError(`graph_${err.code ?? res.status}`, err.error_user_msg || err.message || `Meta respondió ${res.status}`, res.status >= 500 ? 502 : 400);
  }
  return json;
}

let wabaCache: string | null = null;

/** WABA desde la variable de entorno o desde los permisos del token. */
export async function resolverWaba(): Promise<string> {
  const env = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim();
  if (env) return env;
  if (wabaCache) return wabaCache;
  const t = token();
  const data = await graph(`/debug_token?input_token=${encodeURIComponent(t)}`);
  const scopes = ((data.data as { granular_scopes?: { scope: string; target_ids?: string[] }[] })?.granular_scopes) ?? [];
  const gestion = scopes.find(s => s.scope === "whatsapp_business_management");
  if (!gestion) {
    throw new PlantillaError("sin_permiso", "El token de WhatsApp no tiene el permiso whatsapp_business_management. Agrégalo al usuario del sistema en Meta y vuelve a generar el token.", 403);
  }
  const id = gestion.target_ids?.[0];
  if (!id) throw new PlantillaError("sin_waba", "No encontré la cuenta de WhatsApp Business. Agrega WHATSAPP_BUSINESS_ACCOUNT_ID en Vercel.", 400);
  wabaCache = id;
  return id;
}

export async function listarPlantillas(): Promise<PlantillaMeta[]> {
  const waba = await resolverWaba();
  const data = await graph(`/${waba}/message_templates?fields=id,name,status,category,language,components,rejected_reason,quality_score&limit=200`);
  return ((data.data as Record<string, unknown>[]) ?? []).map(t => {
    const comps = (t.components as { type: string; text?: string }[]) ?? [];
    return {
      id: String(t.id),
      name: String(t.name),
      status: String(t.status),
      category: String(t.category),
      language: String(t.language),
      rejected_reason: t.rejected_reason && t.rejected_reason !== "NONE" ? String(t.rejected_reason) : undefined,
      quality: (t.quality_score as { score?: string } | undefined)?.score,
      body: comps.find(c => c.type === "BODY")?.text ?? "",
      header: comps.find(c => c.type === "HEADER")?.text,
      footer: comps.find(c => c.type === "FOOTER")?.text,
    };
  });
}

export async function crearPlantilla(p: PlantillaInput): Promise<{ id: string; status: string; category: string }> {
  const errores = validarPlantilla(p);
  if (errores.length) throw new PlantillaError("invalida", errores.join(" "));
  const waba = await resolverWaba();
  const data = await graph(`/${waba}/message_templates`, {
    method: "POST",
    body: JSON.stringify({ name: p.name, language: p.language, category: p.category, components: componentesMeta(p) }),
  });
  return { id: String(data.id), status: String(data.status ?? "PENDING"), category: String(data.category ?? p.category) };
}

export async function borrarPlantilla(name: string): Promise<void> {
  if (!/^[a-z0-9_]{1,512}$/.test(name)) throw new PlantillaError("invalida", "Nombre inválido.");
  const waba = await resolverWaba();
  await graph(`/${waba}/message_templates?name=${encodeURIComponent(name)}`, { method: "DELETE" });
}

/** Plantilla que usan los avisos al admin (lib/whatsapp/avisos-admin.ts). */
export const PLANTILLA_AVISO: PlantillaInput = {
  name: "aviso_contacto",
  category: "UTILITY",
  language: "es_MX",
  body: "Aviso de Nasus: {{1}}. Contacto: {{2}}. Revisa la conversación en {{3}} y responde desde el panel.",
  bodyExamples: ["Pidió hablar con un asesor", "Ana +523312345678", "https://nasus.mx/admin/whatsapp/abc"],
};
