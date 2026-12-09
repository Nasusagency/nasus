import { normalizeSource } from "@/lib/acquisition/attribution";

/** Fuente/campaña/referrer del clic, solo texto corto y claves conocidas (sin IP ni datos personales). */
export function sanearAtribucion(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const t = (k: string) => (typeof o[k] === "string" ? (o[k] as string).trim().slice(0, 120) : "");
  const out: Record<string, string> = {};
  for (const k of ["source", "medium", "campaign", "content", "term"]) if (t(k)) out[k] = t(k);
  // Del referrer solo se guarda el dominio.
  try { if (t("referrer")) out.referrer = new URL(t("referrer")).hostname.slice(0, 80); } catch { /* referrer inválido */ }
  out.canal = normalizeSource(out.source, out.referrer);
  return out;
}

