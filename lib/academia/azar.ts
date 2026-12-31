/** La suerte del juego: sale de la semilla, así que la misma partida siempre da lo mismo y el servidor puede volver a sacarla. Puro. */
export type Dado = { semilla: number; tiros: number };
export function azar(e: Dado): number {
  let t = (e.semilla + 0x6d2b79f5 * ++e.tiros) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** Un número a partir de un texto: para que cada día, puesto o junta tenga su propia suerte sin gastar la de la partida. */
export function suma(s: string): number { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return (h ^ (h >>> 15)) >>> 0; }
/** Un dado aparte, siempre el mismo para la misma clave. */
export function dado(semilla: number, clave: string): () => number { const d: Dado = { semilla: (semilla ^ suma(clave)) >>> 0, tiros: 0 }; return () => azar(d); }
export function revuelve<T>(az: () => number, x: readonly T[]): T[] { const o = [...x]; for (let i = o.length - 1; i > 0; i--) { const k = Math.floor(az() * (i + 1)); [o[i], o[k]] = [o[k], o[i]]; } return o; }
/** Qué parte de cada montón le toca a una junta: así dos juntas con el mismo juego no repiten nada. */
export type Parte = { semilla: number; parte: readonly [k: number, de: number] };
/** Saca una que no haya salido en esta junta; si ya salieron todas las suyas, vuelve a empezar. */
export function saca(az: () => number, total: number, usadas: number[], x: Parte, clave: string): number {
  const [k, de] = x.parte, n = Math.floor(total / de), todas = Array.from({ length: total }, (_, i) => i), mias = de < 2 ? todas : revuelve(dado(x.semilla, clave), todas).slice(k * n, (k + 1) * n);
  if (usadas.length >= mias.length) usadas.length = 0;
  const i = elige(az, mias.filter((q) => !usadas.includes(q))); usadas.push(i); return i;
}
export const elige = <T,>(az: () => number, x: readonly T[]): T => x[Math.floor(az() * x.length)];
export const tope = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
