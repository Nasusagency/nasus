import type { PlantillaInput } from "@/lib/whatsapp/templates";

/** El WhatsApp que se manda a quien lo aceptó en la llamada (puro). Un solo mensaje: no es permiso para campañas. */
export const PLANTILLA_LLAMADA: PlantillaInput = {
  name: "seguimiento_llamada", category: "MARKETING", language: "es_MX",
  body: "Hola, {{1}}. Hablaste por teléfono con el asistente de inteligencia artificial de Nasus y aceptaste que te mandáramos información por aquí.\n\nHacemos asistentes que contestan el WhatsApp y las llamadas de tus clientes a cualquier hora. Puedes verlo en https://nasus.mx\n\n¿Qué es lo que más te preguntan tus clientes? Respóndenos por aquí y te decimos cómo te ayudaría. Si no quieres más mensajes, escribe BAJA.",
  bodyExamples: ["Ana"],
};
/** A quién se saluda: su primer nombre o, si no lo dio, la empresa. */
export const aQuien = (nombre: string | null, empresa: string): string => (nombre?.trim() || empresa).replace(/[^\p{L}\p{N} .,&'’-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "qué tal";
export const textoLlamada = (quien: string): string => PLANTILLA_LLAMADA.body.replace("{{1}}", quien);
/** Para el WABA solo interesa si ya la aprobaron. */
export const estadoPlantilla = (s: string | null): string => s === "APPROVED" ? "Meta ya la aprobó: se manda solo." : s === "REJECTED" ? "Meta la rechazó: revísala en Plantillas." : s === null ? "Todavía no se le pide a Meta." : s === "?" ? "No se pudo consultar a Meta." : "Meta la está revisando.";
