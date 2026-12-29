/**
 * Qué fechas se ven en el Dashboard, Audiencia y Asistente: los últimos 7, 30 o 90 días (se recorren cada día), todo el
 * historial, un mes o un solo día. Un mes o un día ya cerrados no cambian. Puro.
 */
import { diaMexico } from "./core";

/** Primer día con datos del sitio. */
export const INICIO = "2026-08-23";
export const RECIENTES = [7, 30, 90] as const;
/** `hasta` incluye ese día. `clave` es lo que viaja en `?ver=`. */
export type Periodo = { clave: string; desde: string; hasta: string; dias: number; etiqueta: string };

const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const mas = (d: string, n: number) => new Date(ms(d) + n * 86_400_000).toISOString().slice(0, 10);
const entre = (desde: string, hasta: string) => Math.round((ms(hasta) - ms(desde)) / 86_400_000) + 1;
const esDia = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d)) && new Date(ms(d)).toISOString().slice(0, 10) === d;
const formato = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("es-MX", { ...o, timeZone: "UTC" }); return (d: string) => f.format(new Date(ms(d))); };
export const diaLargo = formato({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const diaCorto = formato({ weekday: "short", day: "numeric", month: "short" });
/** «lun 28»: el mes ya lo dice el encabezado. */
export const diaSemana = (d: string) => `${semana(d)} ${Number(d.slice(8))}`;
const semana = formato({ weekday: "short" });
const mesDe = formato({ month: "long", year: "numeric" });
export const mesLargo = (m: string) => mesDe(`${m}-01`);

export function periodoDe(ver: unknown, hoy = diaMexico(new Date()), omision: (typeof RECIENTES)[number] = 7): Periodo {
  const v = typeof ver === "string" ? ver : "", p = (clave: string, desde: string, hasta: string, etiqueta: string): Periodo => ({ clave, desde, hasta, dias: entre(desde, hasta), etiqueta });
  if (v === "todo") return p(v, INICIO, hoy, "En todo el historial");
  if (esDia(v) && v >= INICIO && v <= hoy) return p(v, v, v, v === hoy ? "Hoy" : `El ${diaLargo(v)}`);
  if (/^\d{4}-\d{2}$/.test(v) && esDia(`${v}-01`) && v >= INICIO.slice(0, 7) && v <= hoy.slice(0, 7)) {
    const inicio = `${v}-01`, fin = mas(`${mas(inicio, 31).slice(0, 7)}-01`, -1);
    return p(v, inicio < INICIO ? INICIO : inicio, fin > hoy ? hoy : fin, `En ${mesLargo(v)}`);
  }
  const n = RECIENTES.find((x) => String(x) === v) ?? omision;
  return p(String(n), mas(hoy, 1 - n), hoy, `En los últimos ${n} días`);
}
/** Límites para la base: días completos de México (UTC-6 todo el año). `antes` no se incluye. */
export const limites = (p: Pick<Periodo, "desde" | "hasta">) => ({ desde: `${p.desde}T06:00:00Z`, antes: `${mas(p.hasta, 1)}T06:00:00Z` });
export const diasDe = (p: Pick<Periodo, "desde" | "hasta">): string[] => Array.from({ length: entre(p.desde, p.hasta) }, (_, i) => mas(p.desde, i));

/** Renglón del historial: `null` = ese dato todavía no se medía. */
export type Fila = { dia: string; valores: Array<number | null> };
/** Del más nuevo al más viejo, por mes, con el total de cada mes. Los días sin nada no se listan. */
export function porMes(filas: Fila[]): Array<{ mes: string; total: Array<number | null>; dias: Fila[] }> {
  const m = new Map<string, Fila[]>();
  for (const f of [...filas].sort((a, b) => b.dia.localeCompare(a.dia))) if (f.valores.some(Boolean)) m.set(f.dia.slice(0, 7), [...(m.get(f.dia.slice(0, 7)) ?? []), f]);
  return [...m].map(([mes, dias]) => ({ mes, dias, total: dias[0].valores.map((_, i) => dias.reduce<number | null>((s, f) => (f.valores[i] === null ? s : (s ?? 0) + f.valores[i]!), null)) }));
}
