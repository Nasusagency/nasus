import type { Cotizacion, EstadoCotizacion } from "@/lib/cotizaciones/core";
import type { BadgeTone } from "../_ui/Badge";

export const ESTADOS: Record<EstadoCotizacion, { label: string; tone: BadgeTone }> = {
  generando: { label: "Claude redactando", tone: "info" },
  borrador: { label: "Por validar", tone: "warning" },
  aprobada: { label: "Aprobada", tone: "success" },
  enviada: { label: "Enviada", tone: "info" },
  aceptada: { label: "Aceptada", tone: "success" },
  rechazada: { label: "Rechazada", tone: "danger" },
  error: { label: "Error al redactar", tone: "danger" },
};

export const ORIGENES: Record<Cotizacion["origen"], string> = {
  manual: "manual",
  whatsapp: "desde WhatsApp",
  llamada: "desde una llamada",
  reunion: "desde una reunión",
};
