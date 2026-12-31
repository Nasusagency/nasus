/**
 * Academia · Tiki Taka: la red de videos cortos de la partida. Ver videos en horas de trabajo cuesta una hora, y en la oficina Don Rubén
 * se asoma. Publicar da a conocer la empresa. Todo está escrito a mano: nadie escribe texto libre y no se graba ni se sube nada de verdad.
 * Reglas puras; los textos viven en `tiki-textos.ts`. Solo lo usa el servidor: sabe qué está de moda y cuál texto conviene.
 */
import { dado, tope } from "./azar";
import type { Puesto } from "./futbol";
import type { LineaNoche } from "./guion";
import type { Semana } from "./semana";

export const QUES = { hacer: "Cómo se hace", gente: "Quién lo hace", chiste: "Algo chistoso", error: "Lo que salió mal", oferta: "Una oferta" } as const;
export type Que = keyof typeof QUES;
export const LISTA_QUES = Object.keys(QUES) as Que[];
/** Cómo está escrito: dice algo concreto y cierto, promete de más, o no dice nada. */
export type Como = "claro" | "exagerado" | "soso";
export type Mueve = "salta" | "gira" | "zoom" | "tiembla" | "pasa";
/** `dibujo`: uno de `dibujos.ts`, o `cara:` y un nombre; `atras`: otro, para el fondo. Los comentarios van como «cuenta: lo que dice». */
export type Video = { de: string; dice: string; texto: string; dibujo: string; atras?: string; mueve: Mueve; coments: readonly [string, string] };
export type Post = { id: string; dia: number; de: Puesto; con?: Puesto; que: Que; como: Como; dice: string; vistas: number; /** Ya pasó la noche: esto fue lo que logró. */ listo?: true; gusta: Puesto[] };
export type Tiki = { seguidores: number; posts: Post[] };
/** Lo que pone cada empresa. */
export type Red = {
  cuenta: string;
  /** De qué está subiendo videos todo mundo ese día. */
  moda: (dia: number) => Que;
  /** Los del día: primero los de la primera tanda y luego los de la segunda. */
  videos: (dia: number, banderas: readonly string[]) => Video[];
  /** Tres textos de cada tipo. El orden no dice cuál es cuál. */
  textos: (p: Puesto, dia: number) => Record<Que, readonly { texto: string; como: Como }[]>;
  /** Cómo se dibuja un video de la empresa y qué le comentan. */
  pinta: (x: Post) => Pick<Video, "dibujo" | "mueve" | "coments">;
  /** Lo que hacen de verdad, de frente, si lo graban entre dos. */
  reto: (p: Puesto, dia: number) => string;
  /** Lo que dice Don Rubén al ver el celular. */
  cachado: (p: Puesto, dia: number) => string;
};

/** Cuántos videos trae cada tanda. Cada una cuesta una hora mientras no se haya entregado el día. */
export const TANDAS = [3, 2] as const;
export const HORA = 1;
const EMPIEZAN = 214;
/** Desde el tercer video del mismo día la gente se cansa, y repetir lo de ayer tampoco sirve. */
const DE_MODA = 1.8, REPETIDO = 0.6, ENTRE_DOS = 1.4, POR_CORAZON = 0.1, FALSOS = 0.7, AL_PRINCIPIO = 0.18;
const COMO: Record<Como, number> = { claro: 1.2, exagerado: 1.7, soso: 0.6 };

/** Lo que se le contesta a Don Rubén cuando vio el celular. */
export const CACHADO = {
  trabajo: { texto: "Reviso qué dicen de nosotros", jefe: 0, dice: "¿Y qué dicen? Mañana me cuentas." },
  perdon: { texto: "Me distraje. Ya lo dejo", jefe: 2, dice: "Se agradece. A mí también me pasa. No le digas a nadie." },
  nada: { texto: "Nada, jefe", jefe: -4, dice: "Se oía clarito un gato." },
} as const;
export type Excusa = keyof typeof CACHADO;
/** Para Redes, ver qué se está publicando es trabajo. A los demás los pueden cachar, y solo en la oficina. */
export const cachan = (semilla: number, p: Puesto, dia: number, tanda: number, enOficina: boolean) => enOficina && p !== "prensa" && dado(semilla, `cacho ${dia}${p}${tanda}`)() < 0.55;

const redondo = (n: number) => { const d = n < 1_000 ? 10 : 100; return Math.max(10, Math.round(n / d) * d); };
export const deHoy = (e: Semana) => (e.tiki?.posts ?? []).filter((x) => x.dia === e.dia);
/** Con cuánta gente empieza la cuenta. Los seguidores comprados se ven en el número, pero no ven nada. */
const falsos = (e: Semana) => (e.banderas.includes("seguidores") && e.dia <= 8 ? 5_000 : 0);
export const seguidores = (e: Semana) => (e.tiki?.seguidores ?? EMPIEZAN) + falsos(e);

/** Las vistas de un video. Al subirlo se ven las primeras; en la noche, todas, con los corazones del equipo. */
export function vistas(e: Semana, red: Red, x: Post, noche: boolean): number {
  const antes = (e.tiki?.posts ?? []).filter((y) => y.id !== x.id && (y.dia === x.dia - 1 || (y.dia === x.dia && deHoy(e).indexOf(y) < deHoy(e).indexOf(x)))), lugar = antes.filter((y) => y.dia === x.dia).length;
  let v = 200 + 40 * e.alAbrir.aficion;
  if (x.que === red.moda(x.dia)) v *= DE_MODA;
  if (antes.some((y) => y.que === x.que)) v *= REPETIDO;
  if (x.con) v *= ENTRE_DOS;
  if (lugar > 1) v /= lugar;
  if (falsos(e)) v *= FALSOS;
  return redondo(v * COMO[x.como] * (0.8 + dado(e.semilla, `vistas ${x.id}`)() * 0.45) * (noche ? 1 + POR_CORAZON * x.gusta.length : AL_PRINCIPIO));
}
export function publica(e: Semana, red: Red, x: Omit<Post, "vistas" | "gusta">): Post {
  const post: Post = { ...x, vistas: 0, gusta: [] }; (e.tiki ??= { seguidores: EMPIEZAN, posts: [] }).posts.push(post);
  post.vistas = vistas(e, red, post, false); return post;
}
/** En la noche se sabe cómo le fue a cada video: más gente los conoce, y lo que se prometió de más se cobra. */
export function nocheTiki(e: Semana, red: Red, n: LineaNoche[]) {
  const hoy = deHoy(e); if (!hoy.length) return;
  for (const x of hoy) { x.vistas = vistas(e, red, x, true); x.listo = true; }
  const total = hoy.reduce((s, x) => s + x.vistas, 0), demas = hoy.filter((x) => x.como === "exagerado").length, honesto = hoy.some((x) => x.que === "error" && x.como === "claro");
  e.tiki!.seguidores += Math.round(total / 15);
  e.aficion = tope(e.aficion + Math.min(3, total / 4_000) * (100 - e.aficion) / 70);
  e.confianza = tope(e.confianza - 2 * demas + (honesto && !demas ? 1 : 0));
  n.push({ texto: `Tiki Taka: ${total.toLocaleString("es-MX")} vistas ${hoy.length === 1 ? "del video de hoy" : `entre los ${hoy.length} videos de hoy`}` });
  if (demas) n.push({ texto: demas === 1 ? "Un video prometió de más. Tres personas vinieron a reclamar" : "Varios videos prometieron de más. Se juntó gente a reclamar" });
}
