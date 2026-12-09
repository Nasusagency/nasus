/** Nasus IA (/admin/ia): límites y validación del historial que manda el navegador (puro). */
export type Turno = { role: "user" | "assistant"; content: string };

export const MAX_TURNOS = 20;
export const MAX_VUELTAS = 6;
export const MAX_TEXTO = 4000;

/** Historial válido: alterna, empieza y termina con la persona, textos recortados. null si no sirve. */
export function limpiarHistorial(raw: unknown): Turno[] | null {
  if (!Array.isArray(raw) || !raw.length) return null;
  const turnos: Turno[] = [];
  for (const t of raw.slice(-MAX_TURNOS)) {
    if (!t || typeof t !== "object") return null;
    const { role, content } = t as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string" || !content.trim()) return null;
    const previo = turnos[turnos.length - 1];
    if (previo?.role === role) return null;
    turnos.push({ role, content: content.trim().slice(0, MAX_TEXTO) });
  }
  while (turnos.length && turnos[0].role !== "user") turnos.shift();
  return turnos.length && turnos[turnos.length - 1].role === "user" ? turnos : null;
}
