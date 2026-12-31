import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import { guionDe } from "./guion";
import { dilemas, type Dilema } from "./dilema";
import { sinFaltas } from "./medir";
import { GUARDA_DIAS, comoSeLlama } from "./niveles";
import { basica, resultado, type Hoja, type HojaBasica, type Quien } from "./resultado";
import type { Voz } from "./resultado-textos";
import type { Semana } from "./semana";
import { base, conSemana, decisiones } from "./semana-store";

const enMx = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "long", year: "numeric" });

/** Cuándo se borra una partida: los días de `GUARDA_DIAS` después de lo último que pasó en ella o, si ya tiene fecha, de la siguiente sesión (0113). */
export const seBorra = (actualizada: string, abreEn: number | null) => Math.max(Date.parse(actualizada), abreEn ?? 0) + GUARDA_DIAS * 86_400_000;

/** `cuando`: de qué fecha a qué fecha se jugó. `borra`: el último día en que se puede ver. */
type Fechas = { cuando: string; borra: string };
/** `programa` y `edicion`: qué jugó exactamente. `nota`: lo que agregó quien guía. `dilemas`: una decisión de cada semana, para platicarla. */
type Marco = Fechas & { programa: string; edicion: number; nota: string; dilemas: Dilema[] };
export type Entrega = Hoja & Marco; export type EntregaBasica = HojaBasica & Fechas;
/** Mientras juegan, a quien le acompaña solo le llega cuánto han platicado y la decisión más difícil de cada semana que ya cerró. */
export type Avance = Marco & Pick<Hoja, "voz" | "apodo" | "club" | "cargo" | "puesto" | "cuenta" | "convivio"> & { va: number; de: number; guarda: number };
/** De quién se pregunta. Se decide con la partida ya a la vista; null = no hay o no le toca verlo. */
type DeQuien = (e: Semana) => Puesto | null;
async function junta(codigo: string, quien: DeQuien) {
  const r = await conSemana(codigo), p = r && quien(r.e), j = p && r.e.jugadores[p]; if (!r || !p || !j) return null;
  const [todos, { data, error }] = await Promise.all([decisiones(codigo), base().from("academia_semanas").select("actualizada_at").eq("codigo", codigo).maybeSingle()]);
  if (error) throw new Error(error.code || "entrega"); if (!data) return null;
  const horas = todos.map((x) => Date.parse(x.creado_at)).filter(Number.isFinite), firmado = Object.fromEntries(Object.entries(r.e.acuerdos).flatMap(([id, f]) => (f.cerrado?.decidido && f.opcion !== null ? [[id, f.opcion]] : [])));
  const q: Quien = { apodo: j.apodo, puesto: p, club: r.e.club, guion: guionDe(r.e), firmado }, datos = sinFaltas(todos, r.e.faltas);
  const marco = (voz: Voz): Marco => ({ ...fechas, programa: comoSeLlama(r.e.nivel), edicion: r.e.edicion ?? 1, nota: r.e.notas?.[p] ?? "", dilemas: dilemas(q, r.e, datos, voz) }), fechas: Fechas = { cuando: horas.length ? enMx.formatRange(horas[0], horas.at(-1)!) : "", borra: enMx.format(seBorra(data.actualizada_at as string, r.e.abreEn)) };
  return { e: r.e, p, q, datos, fechas, marco, falto: todos.filter((x) => x.puesto === p && x.tipo === "dia" && !x.dato.llego).map((x) => ({ dia: x.dia, justa: !!r.e.faltas?.[p]?.includes(x.dia) })) };
}
/** El resultado completo de una persona, armado al momento con sus decisiones. `falto`: qué días, para que quien guía quite los que tenían motivo. */
export async function entrega(codigo: string, quien: DeQuien, voz: Voz): Promise<{ e: Semana; p: Puesto; hoja: Entrega; falto: { dia: number; justa: boolean }[] } | null> {
  const x = await junta(codigo, quien); return x && { e: x.e, p: x.p, falto: x.falto, hoja: { ...resultado(x.q, x.datos, x.e.dia, voz), ...x.marco(voz) } };
}
/** Lo único que sale hacia el celular de quien juega: lo básico. */
export async function entregaBasica(codigo: string, quien: DeQuien): Promise<EntregaBasica | null> {
  const x = await junta(codigo, quien); return x && { ...basica(x.q, x.datos, x.e.dia), ...x.fechas };
}

/** La firma del enlace con el resultado completo. No se guarda: se calcula, y cambia cada vez que se vuelve a compartir. */
function firma(codigo: string, p: Puesto, vez: number): string {
  const s = process.env.ADMIN_JWT_SECRET; if (!s) throw new Error("sin_secreto");
  return createHmac("sha256", s).update(`academia-familia|${codigo}|${p}|${vez}`).digest("hex").slice(0, 40);
}
/** Qué enlace tiene hoy esa persona, si ya se compartió: la partida, el puesto, cuántas veces va y la firma. */
export function claveFamilia(codigo: string, e: Semana, p: Puesto): string | null {
  const vez = e.familia?.[p] ?? 0; return vez > 0 ? `${codigo}${LISTA_PUESTOS.indexOf(p) + 1}${vez}-${firma(codigo, p, vez)}` : null;
}
/** Comprueba la firma antes de leer nada: un enlace inventado no llega a la base. */
export function leerClave(clave: string): { codigo: string; p: Puesto; vez: number } | null {
  const m = /^([a-z2-9]{7})([1-5])([1-9]\d{0,3})-([0-9a-f]{40})$/.exec(clave); if (!m) return null;
  const x = { codigo: m[1], p: LISTA_PUESTOS[Number(m[2]) - 1], vez: Number(m[3]) };
  return timingSafeEqual(Buffer.from(firma(x.codigo, x.p, x.vez)), Buffer.from(m[4])) ? x : null;
}
/**
 * Lo que abre ese enlace, en la voz de quien lo recibe: a la familia se le habla de esa persona; a quien ya es mayor de edad, de lo suyo.
 * Mientras juegan sale el avance y, al terminar, el resultado completo. Null = el enlace no existe, se apagó o ya se borró todo: por
 * fuera se ve igual.
 */
export async function deEnlace(clave: string): Promise<{ avance: Avance } | { hoja: Entrega } | null> {
  const x = leerClave(clave); if (!x) return null;
  const r = await junta(x.codigo, (e) => (claveFamilia(x.codigo, e, x.p) === clave ? x.p : null)); if (!r) return null;
  const voz: Voz = r.e.adulto?.[r.p] ? "tu" : "su", h = resultado(r.q, r.datos, r.e.dia, voz), m = r.marco(voz); if (r.e.fase === "final") return { hoja: { ...h, ...m } };
  const { apodo, club, cargo, puesto, cuenta, convivio } = h; return { avance: { voz, apodo, club, cargo, puesto, cuenta, convivio, ...m, va: r.e.dia, de: r.q.guion.dias, guarda: GUARDA_DIAS } };
}
