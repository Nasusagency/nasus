/**
 * Nasus Criterio (nivel 3) · el formato de un caso. Es el mismo para uno inventado y para uno real; cambia cómo se cierra: el inventado,
 * con mil futuros calculados y sus reglas a la vista; el real, con lo que de verdad pasó y sus fuentes. Puro y sin contenido.
 */
import type { Dibujo } from "@/lib/articulos/portada";

/** Qué tan firme es algo que se dice en el caso. Lo clasifica quien participa y es lo mismo que se anota en el banco de casos. */
export const CLASES = {
  F: { nombre: "Es un dato", dice: "Hay un papel o una medición" },
  T: { nombre: "Alguien lo dijo", dice: "Depende de quién lo dice y de qué le conviene" },
  I: { nombre: "Se está suponiendo", dice: "Suena lógico y nadie lo ha comprobado" },
  U: { nombre: "Nadie lo sabe", dice: "Todavía no hay cómo contestarlo" },
} as const;
export type Clase = keyof typeof CLASES;
export const LISTA_CLASES = Object.keys(CLASES) as Clase[];

/** Los momentos de una sesión. Los abre quien modera; dentro de cada uno, cada quien va a su paso. */
export const MOMENTOS = ["sala", "decide", "debate", "cambia", "futuros", "cierre"] as const;
export type Momento = (typeof MOMENTOS)[number];
export const NOMBRE_MOMENTO: Record<Momento, string> = { sala: "Entrar", decide: "Decidir a solas", debate: "Debatir", cambia: "Cambia algo", futuros: "Mil futuros", cierre: "La hoja" };
/** Un caso real no tiene mil futuros: tiene uno, y se cuenta aquí. */
export const nombreDe = (m: Momento, real: boolean) => (m === "futuros" && real ? "Lo que pasó" : NOMBRE_MOMENTO[m]);

export type Papel = { id: string; titulo: string; de: string; cargo?: string; cuando: string } & (
  | { tipo: "correo"; asunto: string; cuerpo: readonly string[] }
  | { tipo: "hoja"; renglones: readonly (readonly [que: string, cuanto: string])[]; nota?: string }
  | { tipo: "chat"; mensajes: readonly { de: string; hora: string; dice: string }[] }
);
export type Afirmacion = { id: string; texto: string; clase: Clase; porque: string };
export type Llamada = { id: string; a: string; cargo: string; pregunta: string; contesta: string };
/** `objeciones`: lo que se le puede reclamar. Solo las ve quien modera, para que el debate no se quede sin la otra parte. `contraria`: la que alguien defiende si todo el grupo escogió esta. */
export type Opcion = { id: string; nombre: string; dice: string; contraria: string; objeciones: readonly string[] };
/** Una pregunta cerrada del plan: de eso depende lo que se calcula. */
export type Ajuste = { id: string; pregunta: string; opciones: readonly { id: string; texto: string }[] };
/** El problema nuevo: otra historia con la misma forma por dentro. `fijate` es para quien evalúa. */
export type Nuevo = { titulo: string; dibujo: Dibujo; cuerpo: readonly string[]; opciones: readonly { id: string; texto: string }[]; fijate: readonly string[] };
export type Guion = { minutos: number; di: string; pregunta: readonly string[]; fijate?: string; /** Lo que cambia si participa una sola persona. */ deAUno?: { di?: string; pregunta?: readonly string[]; fijate?: string } };

export type Caso = {
  id: string;
  /** Sube uno cuando cambia algo que mueve las decisiones: dos ediciones no se comparan. */
  edicion: number;
  titulo: string; linea: string; dibujo: Dibujo;
  origen: { tipo: "inventado" } | { tipo: "real"; etiqueta: "A2" | "A3"; fuentes: readonly string[] };
  cierre: { tipo: "modelo"; reglas: readonly string[] } | { tipo: "historia"; cuerpo: readonly string[] };
  cuando: string; eres: string; limite: string; pregunta: string;
  papeles: readonly Papel[]; sabes: readonly Afirmacion[];
  llamadas: readonly Llamada[]; /** Cuántas alcanza a hacer. */ alcanza: number;
  opciones: readonly Opcion[]; pesan: readonly string[];
  cambio: { cuando: string; dice: string; papeles: readonly Papel[] };
  ajustes: readonly Ajuste[]; equipo: readonly string[]; plazos: readonly string[];
  correo: { para: string; dice: string }; nuevo: Nuevo;
  guion: Record<Momento, Guion>;
};

const palabras = (t: string) => t.split(/\s+/).filter(Boolean).length;
const textoDe = (p: Papel) => [p.titulo, ...(p.tipo === "correo" ? [p.asunto, ...p.cuerpo] : p.tipo === "hoja" ? [...p.renglones.flat(), p.nota ?? ""] : p.mensajes.map((m) => m.dice))].join(" ");
/** Cuánto hay que leer antes de decidir. */
export const porLeer = (c: Caso) => c.papeles.reduce((n, p) => n + palabras(textoDe(p)), 0);

/**
 * Qué le falta a un caso para poder usarse. Vacío = se puede. Revisa la forma, no la verdad: que un caso real esté comprobado, tenga
 * permiso y lo haya aprobado alguien distinto lo cuida el banco.
 */
export function revisarCaso(c: Caso): string[] {
  const f: string[] = [], pide = (si: boolean, que: string) => { if (!si) f.push(que); };
  const grupos: [string, readonly { id: string }[]][] = [["papeles", [...c.papeles, ...c.cambio.papeles]], ["afirmaciones", c.sabes], ["llamadas", c.llamadas], ["opciones", c.opciones], ["ajustes", c.ajustes], ["problema nuevo", c.nuevo.opciones], ...c.ajustes.map((a): [string, readonly { id: string }[]] => [`ajuste ${a.id}`, a.opciones])];
  for (const [que, l] of grupos) { pide(new Set(l.map((x) => x.id)).size === l.length, `Hay claves repetidas en ${que}.`); for (const x of l) pide(/^[a-z][a-z0-9_]{0,19}$/.test(x.id), `La clave «${x.id}» de ${que} no sirve.`); }
  pide(c.papeles.length >= 4 && c.papeles.length <= 10, "El expediente lleva de 4 a 10 papeles.");
  pide(porLeer(c) <= 1_200, `El expediente tiene ${porLeer(c)} palabras: no se alcanza a leer.`);
  for (const k of LISTA_CLASES) pide(c.sabes.some((s) => s.clase === k), `Falta una afirmación del tipo «${CLASES[k].nombre}».`);
  pide(c.sabes.length >= 6 && c.sabes.length <= 10, "Son de 6 a 10 afirmaciones.");
  pide(c.alcanza >= 2 && c.llamadas.length >= c.alcanza * 2, "Tiene que haber al menos el doble de llamadas de las que alcanzan: si no, no se escoge.");
  pide(c.opciones.length >= 3 && c.opciones.length <= 5, "Son de 3 a 5 opciones.");
  for (const o of c.opciones) { pide(o.objeciones.length >= 2, `A «${o.nombre}» le faltan objeciones para el debate.`); pide(o.contraria !== o.id && c.opciones.some((x) => x.id === o.contraria), `A «${o.nombre}» le falta la opción contraria.`); }
  pide(c.cambio.papeles.length >= 1, "Falta lo que cambia a la mitad.");
  pide(c.pesan.length >= 4, "Faltan cosas que puedan pesar en la decisión.");
  for (const m of MOMENTOS) pide(!!c.guion[m]?.di && c.guion[m].minutos > 0, `Falta el guion de «${NOMBRE_MOMENTO[m]}».`);
  pide(!!c.guion.debate?.deAUno?.di, "Falta qué dice quien modera en el debate si participa una sola persona.");
  if (c.origen.tipo === "inventado") pide(c.cierre.tipo === "modelo" && c.cierre.reglas.length >= 4, "Un caso inventado se cierra con un cálculo y sus reglas a la vista.");
  else { pide(c.cierre.tipo === "historia", "Un caso real se cierra con lo que pasó de verdad."); pide(c.origen.fuentes.length >= 2, "Un caso real necesita al menos dos fuentes independientes."); }
  return f;
}
