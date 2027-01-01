/**
 * Nivel 1 · «El canal»: un grupo que hace videos tiene seis semanas para que regrese la gente que se fue por una broma. Reglas puras: lo
 * que es igual en todos los juegos de mesa vive en `mesa.ts` y los textos, en `canal-historia.ts`. La portada son los videos; adentro hay
 * contratos, renta, publicidad, permisos, datos personales y gente cansada. Tener vistas no es tener dinero, y eso se nota en cada corte.
 */
import { azar, dado, revuelve, tope } from "./azar";
import { CORREOS, CUENTAS, DICEN, FALLAS, IDEAS, RANURAS, SE_ACUERDAN, type EfectoCanal, type Idea, type Tipo } from "./canal-historia";
import { TANDAS, cuenta, mesa, type Base, type Renglon, type Sorpresa } from "./mesa";
import { pesos, type Puesto } from "./puestos";

export const SEMANAS = TANDAS;
/** Los que tenían antes de la broma y los que les quedan. Cuentan como logrado si vuelven a los de antes. */
export const ANTES = 200_000, QUEDAN = 120_000;
/** Lo que paga la red por cada mil vistas. */
export const POR_MIL = 18;

/** Los cinco puestos son los mismos de todos los juegos; aquí se llaman de otra forma. */
export const PUESTOS_CANAL: Record<Puesto, { nombre: string; hace: string }> = {
  deportiva: { nombre: "Ideas", hace: "Qué se graba y quién sale" },
  finanzas: { nombre: "Dinero", hace: "La caja, la renta y los pagos" },
  patrocinios: { nombre: "Marcas", hace: "Vender y negociar" },
  prensa: { nombre: "Comunidad", hace: "Comentarios y mensajes" },
  operaciones: { nombre: "Producción", hace: "Grabar, editar y pedir permisos" },
};
export const TIPOS: Record<Tipo, { nombre: string; dice: string }> = {
  seguro: { nombre: "Lo de siempre", dice: "Sale bien y ya. Cada vez que lo repiten cansa un poco más." },
  nuevo: { nombre: "Algo nuevo", dice: "Puede ser lo más visto del año o que nadie lo entienda." },
  gente: { nombre: "Con la gente", dice: "Lo ven menos personas, pero son las que se quedan." },
};
/** `falla`: qué tan seguido se va algo que nadie revisó. */
export const CUANDO = {
  hoy: { nombre: "Hoy mismo", dice: "La gente está esperando. Nadie más lo revisa.", factor: 1.08, falla: 0.45 },
  manana: { nombre: "Mañana", dice: "Lo vuelven a ver ustedes, con calma.", factor: 1, falla: 0.12 },
  fuera: { nombre: "Que antes lo vea alguien de fuera", dice: "Tarda dos días. Casi siempre encuentra algo.", factor: 0.97, falla: 0 },
} as const;
export type Cuando = keyof typeof CUANDO;

export type Comentario = { de: string; dice: string };
export type Estreno = { idea: string; cuando: Cuando; vistas: number; antes: number; despues: number; falla: string | null; comentarios: Comentario[] };
export type Estado = Base & {
  seguidores: number;
  /** Con cuántos terminó cada semana; el primero es con los que empezaron. */
  historial: number[];
  cuarto: number;
  /** De qué tipo fue cada video, para saber qué tanto se repiten. */
  hechos: Tipo[];
  /** Lo que ya se comentó: nadie dice dos veces lo mismo. */
  dichos: string[];
  estreno: Estreno | null;
};

export const SORPRESAS = [
  { id: "apagon", nombre: "Se fue la luz a media grabación", paso: "Hubo que rentar una planta. La mitad del video quedó alumbrada con lámparas de mano.", efecto: { caja: -3_000, animo: -2 } },
  { id: "recomendados", nombre: "Alguien conocido los recomendó", paso: "Una cocinera con dos millones de seguidores dijo que los ve con sus hijos. Llegaron 5 mil personas nuevas.", efecto: { seguidores: 5_000, aficion: 3 } },
  { id: "memoria", nombre: "Se borró una memoria", paso: "Nadie anotó cuál ya se podía usar. Hay que repetir media grabación.", efecto: { caja: -2_000, animo: -3, fuerzaHoy: -2 } },
] as const satisfies readonly Sorpresa<EfectoCanal>[];

const cientos = (n: number) => Math.max(20_000, Math.round(n / 100) * 100);
export const CANAL = mesa<Estado, EfectoCanal>({
  correos: CORREOS, ranuras: RANURAS, sorpresas: SORPRESAS, nombre: "Los de Atrás",
  empieza: () => ({ caja: 32_000, aficion: 45, animo: 45, confianza: 38, nomina: 5_500, ingreso: 0, cuarto: 3_000, seguidores: QUEDAN, historial: [QUEDAN], hechos: [], dichos: [], estreno: null }),
  aplica: (e, x) => {
    if (x.cuarto !== undefined) e.cuarto = x.cuarto;
    if (x.seguidores) e.seguidores = cientos(e.seguidores + x.seguidores);
    // Salirse de la agencia cuesta el nombre.
    if (x.bandera === "libres") e.club.nombre = `${e.club.nombre} 2`;
  },
  limpia: (e) => { e.estreno = null; },
  sano: (e) => Number.isFinite(e.seguidores) && e.historial?.length >= 1 && e.historial.every(Number.isFinite) && Array.isArray(e.hechos) && Array.isArray(e.dichos) && Array.isArray(e.banderas) && (e.fase !== "partido" && e.fase !== "corte" || !!ideaDe(e.estreno?.idea ?? "")),
});

export const ideasDe = (e: Estado): Idea[] => IDEAS[e.jornada - 1];
export const ideaDe = (id: string): Idea | undefined => IDEAS.flat().find((x) => x.id === id);

/** Entre cuántas y cuántas vistas tendría cada tipo de video, si sale mañana. Es lo que se ve antes de escoger. */
export function alcance(e: Estado, tipo: Tipo): [number, number] {
  const base = e.seguidores * (0.55 + e.aficion * 0.0075) * (1 + (e.fuerza + e.fuerzaHoy) * 0.02 + (e.animo - 50) * 0.003);
  const cansa = 0.92 ** e.hechos.filter((x) => x === "seguro").length, [a, b] = { seguro: [0.85 * cansa, 1.2 * cansa], nuevo: [0.5, 1.8], gente: [0.7, 1] }[tipo];
  return [Math.max(1_000, base * a), Math.max(1_000, base * b)].map((n) => Math.round(n / 100) * 100) as [number, number];
}

function comentan(e: Estado, idea: Idea, tono: "bien" | "igual", falla: string | null): Comentario[] {
  const d = dado(e.semilla, `comentan ${e.jornada}`), cuentas = revuelve(d, CUENTAS);
  const nuevos = (x: readonly string[], n: number) => x.filter((t) => !e.dichos.includes(t)).slice(0, n);
  const recuerdan = SE_ACUERDAN.filter((x) => x.si(e)).flatMap((x) => nuevos(x.dice, 1).map((dice) => ({ de: x.de, dice }))).slice(0, 3);
  const resto = nuevos(revuelve(d, DICEN[tono]), 2), duda = e.confianza < 40 ? nuevos(revuelve(d, DICEN.duda), 1) : [];
  const lista: { de?: string; dice: string }[] = [{ dice: idea.comenta[0] }, recuerdan[0], ...(falla ? [{ dice: falla }] : []), { dice: resto[0] }, recuerdan[1], { dice: idea.comenta[1] }, ...duda.map((dice) => ({ dice })), recuerdan[2], { dice: resto[1] }].filter((x) => x?.dice);
  e.dichos.push(...lista.map((x) => x.dice));
  return lista.map((x, i) => ({ de: x.de ?? cuentas[i], dice: x.dice }));
}

/** Sale el video: cuántos lo ven, cuántos llegan, cuántos se van y cuánto dinero deja de verdad. */
export function estrenar(previo: Estado, p: { idea: string; cuando: Cuando }): Estado {
  if (previo.fase !== "previa") return previo;
  const e = structuredClone(previo), idea = ideasDe(e).find((x) => x.id === p.idea) ?? ideasDe(e)[0], cuando: Cuando = Object.hasOwn(CUANDO, p.cuando) ? p.cuando : "manana";
  const [menos, mas] = alcance(e, idea.tipo), seFue = azar(e) < CUANDO[cuando].falla, suerte = azar(e), falla = seFue ? FALLAS[e.jornada - 1] : null;
  const vieron = Math.round((menos + (mas - menos) * (idea.tipo === "nuevo" ? suerte ** 1.3 : suerte)) * CUANDO[cuando].factor * (falla ? 0.8 : 1) / 100) * 100;
  const cree = e.confianza, llegan = vieron * 0.096 * (0.7 + cree * 0.0076), seVan = e.seguidores * (0.015 + Math.max(0, 50 - cree) * 0.0012);
  const antes = e.seguidores, tono = vieron >= antes * 0.9 ? "bien" : "igual";
  e.seguidores = cientos(antes + llegan - seVan);
  e.estreno = { idea: idea.id, cuando, vistas: vieron, antes, despues: e.seguidores, falla: falla?.paso ?? null, comentarios: comentan(e, idea, tono, falla?.comenta ?? null) };
  e.historial.push(e.seguidores); e.hechos.push(idea.tipo);

  // El corte: cada peso con su nombre.
  const r: Renglon[] = [[`Vistas: ${Math.round(vieron / 1000).toLocaleString("es-MX")} mil × ${pesos(POR_MIL)} por cada mil`, Math.round(vieron / 1000) * POR_MIL]];
  if (e.banderas.includes("video")) r.push(["El video de la broma, que sigue arriba", Math.round(4_000 * 0.8 ** (e.jornada - 1) / 100) * 100]);
  if (e.ingreso) r.push(["Marcas", e.ingreso]);
  r.push(["Ximena, comida y pasajes", -e.nomina]);
  if (e.cuarto) r.push(["Renta del cuarto", -e.cuarto]);
  // Si no alcanza, pone la familia. No cobra intereses, pero pesa.
  cuenta(e, r, null, (falta) => { e.deuda += falta; e.animo = tope(e.animo - 6); });

  if (falla) e.confianza = tope(e.confianza - 7);
  e.aficion = tope(e.aficion + (idea.tipo === "gente" ? 4 : 0) + (tono === "bien" ? 2 : -1));
  e.animo = tope(e.animo + (tono === "bien" ? 2 : -3));
  // Lo que hicieron sin cámara se acaba sabiendo.
  if (e.jornada >= 4 && e.banderas.includes("masa") && !e.banderas.includes("se-supo")) { e.banderas.push("se-supo"); e.confianza = tope(e.confianza + 4); e.aficion = tope(e.aficion + 3); }
  e.fuerzaHoy = 0;
  e.fase = "partido";
  return e;
}

/** «148 mil vistas», «1.2 millones de vistas». */
export const vistas = (n: number) => `${mil(n)}${n >= 1_000_000 ? " de" : ""} vistas`;
/** «148 mil», «1.2 millones». */
export const mil = (n: number) => n >= 1_000_000 ? `${(Math.round(n / 100_000) / 10).toLocaleString("es-MX")} millones` : `${Math.round(n / 1000).toLocaleString("es-MX")} mil`;
export const volvieron = (e: Estado) => e.seguidores >= ANTES;

/** Cómo quedó el canal, en cuatro lecturas: los seguidores son solo una. Nunca hay calificación por persona. */
export function balance(e: Estado): { titulo: string; lecturas: [string, string, boolean][] } {
  const neto = e.caja - e.deuda, llegaron = volvieron(e);
  const lecturas: [string, string, boolean][] = [
    ["Los seguidores", llegaron ? `Terminaron con ${mil(e.seguidores)}: regresaron los que se habían ido.` : `Terminaron con ${mil(e.seguidores)}. Antes de la broma eran ${mil(ANTES)}.`, llegaron],
    ["El dinero", neto >= 30_000 ? `Dejan ${pesos(neto)} en caja: alcanza para otra temporada.` : neto >= 0 ? `Dejan ${pesos(neto)}: alcanza, pero justo.` : `Les deben ${pesos(-neto)} a sus familias.`, neto >= 0],
    ["La gente", e.aficion >= 55 ? "Comentan como si los conocieran de toda la vida." : e.aficion >= 40 ? "Los ven, pero ya no esperan el siguiente." : "Los ven por costumbre, o por enojo.", e.aficion >= 55],
    ["Su palabra", e.confianza >= 60 ? "Cuando dicen algo, les creen." : e.confianza >= 45 ? "Les creen, con reservas." : "Digan lo que digan, alguien pregunta cuánto les pagaron.", e.confianza >= 60],
  ];
  const buenas = lecturas.filter((l) => l[2]).length;
  return { titulo: llegaron ? (buenas >= 3 ? "La gente regresó" : "Regresaron, pero salió caro") : neto >= 50_000 && buenas < 3 ? "Quedó el dinero y se fue la gente" : buenas >= 2 ? "No llegaron, y aun así valió" : "Una temporada muy dura", lecturas };
}

/** Qué fue de cada quien, según lo que decidieron. */
export function despues(e: Estado): string[] {
  const b = (x: string) => e.banderas.includes(x), r: string[] = [];
  r.push(b("masa") ? "Doña Lucha les guarda un banquito junto al puesto. Lo usan seguido." : b("video") ? "El video de la broma sigue arriba. Doña Lucha cambió de esquina." : b("lucha") ? "Doña Lucha sigue vendiendo en el mismo lugar. Cuando los ve, saluda." : "Doña Lucha sigue vendiendo en el mismo lugar. Cuando los ve, mira para otro lado.");
  if (b("sin-nacho")) r.push("Nacho abrió su propio canal. Tiene 900 seguidores y se ve contento.");
  else if (b("nacho")) r.push("Nacho sigue perdiendo en el segundo tres.");
  if (b("cobrada")) r.push("Ximena trabaja en otro lado. Les dejó todo en orden y con nombre, sin que se lo pidieran.");
  if (b("libres")) r.push("El canal de antes sigue existiendo, vacío. El de ustedes lleva un «2».");
  else if (b("agencia")) r.push("El contrato con la agencia dura cinco años. Van seis semanas.");
  if (b("moneda")) r.push("MonedaCohete ya se llama de otra forma. Kevin le escribió a otros tres canales.");
  if (b("canelo")) r.push("Canelo ya tiene su propio canal.");
  return r.slice(0, 4);
}
