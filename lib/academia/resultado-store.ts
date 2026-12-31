import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import { guionDe } from "./guion";
import { resultado, type Hoja } from "./resultado";
import type { Voz } from "./resultado-textos";
import type { Semana } from "./semana";
import { base, conSemana, decisiones } from "./semana-store";

/** Cuánto se guarda una partida (0110): después se borra sola, con sus resultados. */
const GUARDA = 45 * 86_400_000;
const enMx = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "long", year: "numeric" });

/** `cuando`: de qué fecha a qué fecha se jugó. `borra`: el último día en que se puede ver. */
export type Entrega = Hoja & { cuando: string; borra: string };
/** El resultado de una persona, armado al momento con sus decisiones. `quien` dice de quién, ya con la partida a la vista; null = no hay o no le toca verlo. */
export async function entrega(codigo: string, quien: (e: Semana) => Puesto | null, voz: Voz): Promise<{ e: Semana; p: Puesto; hoja: Entrega } | null> {
  const r = await conSemana(codigo), p = r && quien(r.e), j = p && r.e.jugadores[p]; if (!r || !p || !j) return null;
  const [datos, { data, error }] = await Promise.all([decisiones(codigo), base().from("academia_semanas").select("creada_at").eq("codigo", codigo).maybeSingle()]);
  if (error) throw new Error(error.code || "entrega"); if (!data) return null;
  const horas = datos.map((x) => Date.parse(x.creado_at)).filter(Number.isFinite);
  return { e: r.e, p, hoja: { ...resultado({ apodo: j.apodo, puesto: p, club: r.e.club, guion: guionDe(r.e) }, datos, r.e.dia, voz), cuando: horas.length ? enMx.formatRange(horas[0], horas.at(-1)!) : "", borra: enMx.format(Date.parse(data.creada_at as string) + GUARDA) } };
}

/** La firma del enlace de la familia. No se guarda: se calcula, y cambia cada vez que se vuelve a compartir. */
function firma(codigo: string, p: Puesto, vez: number): string {
  const s = process.env.ADMIN_JWT_SECRET; if (!s) throw new Error("sin_secreto");
  return createHmac("sha256", s).update(`academia-familia|${codigo}|${p}|${vez}`).digest("hex").slice(0, 40);
}
/** Qué enlace tiene hoy esa familia, si ya se compartió: la partida, el puesto, cuántas veces va y la firma. */
export function claveFamilia(codigo: string, e: Semana, p: Puesto): string | null {
  const vez = e.familia?.[p] ?? 0; return e.fase === "final" && vez > 0 ? `${codigo}${LISTA_PUESTOS.indexOf(p) + 1}${vez}-${firma(codigo, p, vez)}` : null;
}
/** Comprueba la firma antes de leer nada: un enlace inventado no llega a la base. */
export function leerClave(clave: string): { codigo: string; p: Puesto; vez: number } | null {
  const m = /^([a-z2-9]{7})([1-5])([1-9]\d{0,3})-([0-9a-f]{40})$/.exec(clave); if (!m) return null;
  const x = { codigo: m[1], p: LISTA_PUESTOS[Number(m[2]) - 1], vez: Number(m[3]) };
  return timingSafeEqual(Buffer.from(firma(x.codigo, x.p, x.vez)), Buffer.from(m[4])) ? x : null;
}
/** Lo que ve la familia. Null = ese enlace no existe, se apagó o ya se borró todo: por fuera se ve igual. */
export async function deFamilia(clave: string): Promise<Entrega | null> {
  const x = leerClave(clave); if (!x) return null;
  return (await entrega(x.codigo, (e) => (claveFamilia(x.codigo, e, x.p) === clave ? x.p : null), "su"))?.hoja ?? null;
}
