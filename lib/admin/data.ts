export interface Propuesta {
  slug: string;
  clienteSlug?: string;
  titulo: string;
  contenido: string;
  createdAt: string;
}

// ── In-memory stores ──────────────────────────────────────────────────────────

const propuestas = new Map<string, Propuesta>();

// ── Propuestas ────────────────────────────────────────────────────────────────

export function getPropuestas(): Propuesta[] {
  return [...propuestas.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getPropuesta(slug: string): Propuesta | undefined {
  return propuestas.get(slug);
}

export function savePropuesta(
  data: Omit<Propuesta, "createdAt">
): Propuesta {
  const p: Propuesta = { ...data, createdAt: new Date().toISOString() };
  propuestas.set(p.slug, p);
  return p;
}
