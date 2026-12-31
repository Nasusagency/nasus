/**
 * Academia · la distribuidora: qué mueve, a quién le surte, en qué ciudad y cómo la encuentran. Aquí no hay fantasía: es una empresa
 * que podría estar a tres calles. De eso (o de lo que escriba quien guía) sale el mundo que usan sus historias. Puro y sin IA; no trae
 * secretos, así que el panel lo puede leer. Todo es inventado: la cadena, la fábrica, la competencia y la gente.
 * Reglas al escribir: los productos van siempre después de «cajas de» y sin artículo; de quien compra se sabe el singular (`local`).
 */
import { Mayus, del, type Clima } from "./empresa-mundo";

export type EncargoId = "desorden" | "enojados" | "cartera" | "clientes" | "cansados";
/** Lo que se guarda en la partida. Con `giro` o `lugar` en «otro», manda lo que escribió quien guía. */
export type Distribuidora = { tipo: "distribuidora"; giro: string; cosas?: string; clientes?: string; /** El artículo de quien compra. */ art?: "los" | "las"; lugar: string; donde?: string; problema: EncargoId; /** Lo pone el servidor al crear la partida. */ nombre?: string };

type Surtido = {
  cosas: string;
  /** Quien les compra, en plural y sin artículo. */
  clientes: string; art: "los" | "las";
  /** Uno de ellos, con artículo: «la farmacia». */
  local: string;
  /** Lo que más se vende, lo que ya nadie pide, y otros dos. */
  p: readonly [string, string, string, string];
  /** Por qué el segundo ya no se vende. Una frase completa. */
  viejo: string;
  /** A quién se le podría regalar: «a la escuela técnica». */
  dona: string;
  dibujo: string;
  /** Lo que cuesta una caja y cuántas pide la cadena. Entre los dos dan siempre cerca de $250,000. */
  precio: number; lote: number;
};
export type GiroD = Surtido & { id: string };
const giro = (id: string, cosas: string, art: "los" | "las", clientes: string, local: string, p: string, viejo: string, dona: string, dibujo: string, precio: number, lote: number): GiroD => ({ id, cosas, art, clientes, local, p: p.split(", ") as unknown as Surtido["p"], viejo, dona, dibujo, precio, lote });
export const SURTIDOS: readonly GiroD[] = [
  giro("medicinas", "medicinas", "las", "farmacias", "la farmacia", "suero, jarabe, gasas, vendas", "Al jarabe le quedan dos meses antes de caducar.", "al dispensario de la colonia", "frasco", 250, 1_000),
  giro("refacciones", "refacciones", "los", "talleres", "el taller", "balatas, espejos, filtros, bujías", "Los espejos son de un coche que ya casi no circula.", "a la escuela de mecánica", "engrane", 420, 600),
  giro("abarrotes", "abarrotes", "las", "tienditas", "la tiendita", "aceite, mermelada, arroz, atún", "A la mermelada le quedan dos meses antes de caducar.", "al comedor de la colonia", "lata", 210, 1_200),
  giro("utiles", "útiles escolares", "las", "papelerías", "la papelería", "cuadernos, loncheras, lápices, pegamento", "Las loncheras traen una caricatura que ya nadie ve.", "a la primaria de la esquina", "cuaderno", 180, 1_400),
  giro("mascotas", "artículos para mascotas", "las", "veterinarias", "la veterinaria", "croquetas, galletas, arena, correas", "A las galletas les quedan dos meses antes de caducar.", "al refugio de perros", "hueso", 315, 800),
  giro("electrico", "artículos eléctricos", "las", "ferreterías", "la ferretería", "focos, timbres, cables, contactos", "Los timbres suenan a una canción que ya nadie quiere oír.", "a la escuela técnica", "foco", 280, 900),
  giro("limpieza", "productos de limpieza", "los", "hoteles", "el hotel", "jabón, aromatizante, cloro, papel", "El aromatizante huele a pino con chicle. Nadie lo pide dos veces.", "al albergue de la colonia", "cubeta", 168, 1_500),
  giro("empaques", "empaques", "las", "tiendas en línea", "la tienda", "bolsas, moños, cinta, etiquetas", "Los moños son de la Navidad pasada.", "a la cooperativa de artesanas", "caja", 140, 1_800),
];
/** Para lo que se escriba a mano no se sabe cómo se llaman los productos: van por clave, como en muchas bodegas. */
const PROPIO: Omit<Surtido, "cosas" | "clientes" | "art"> = { local: "el negocio", p: ["la clave 101", "la clave 204", "la clave 317", "la clave 450"], viejo: "Es un modelo que ya casi nadie pide.", dona: "a quien sí las use", dibujo: "caja", precio: 250, lote: 1_000 };

export type Ciudad = { id: string; ciudad: string; en: string; de: string; clima: Clima; tormenta: string };
const ciudad = (id: string, nombre: string, clima: Clima, tormenta: string, en = `en ${nombre}`, de = `de ${nombre}`): Ciudad => ({ id, ciudad: nombre, en, de, clima, tormenta });
export const CIUDADES: readonly Ciudad[] = [
  ciudad("guadalajara", "Guadalajara", "lluvia", "una granizada"), ciudad("monterrey", "Monterrey", "calor", "un aguacero"), ciudad("cdmx", "la Ciudad de México", "normal", "una granizada"), ciudad("puebla", "Puebla", "normal", "un aguacero"),
  ciudad("queretaro", "Querétaro", "normal", "un aguacero"), ciudad("leon", "León", "calor", "una tormenta"), ciudad("tijuana", "Tijuana", "normal", "un temporal"), ciudad("merida", "Mérida", "calor", "una tormenta tropical"),
  ciudad("veracruz", "Veracruz", "lluvia", "un norte"), ciudad("toluca", "Toluca", "frio", "una helada"), ciudad("oaxaca", "Oaxaca", "normal", "un aguacero"),
];
export const ENCARGOS: readonly { id: EncargoId; nombre: string; cuenta: string }[] = [
  { id: "desorden", nombre: "Nadie sabe qué hay", cuenta: "El sistema dice una cosa y los anaqueles dicen otra." },
  { id: "enojados", nombre: "Los clientes están enojados", cuenta: "Los pedidos llegan tarde, repetidos o cambiados." },
  { id: "cartera", nombre: "Vende mucho y no cobra", cuenta: "Medio mundo les debe, y ellos le deben a la fábrica." },
  { id: "clientes", nombre: "Perdió a la mitad de sus clientes", cuenta: "Se fueron con otro y nadie les preguntó por qué." },
  { id: "cansados", nombre: "Su gente ya no puede más", cuenta: "Llevan meses saliendo de noche." },
];

export type MundoD = Surtido & Ciudad & {
  nombre: string; problema: EncargoId;
  /** «las farmacias» */
  las: string;
  /** «una farmacia» */
  unLocal: string;
  /** Para que much-a-s y otr-o-s salgan bien al hablar de quien compra. */
  a: "a" | "o";
  /** Tantas cajas del pedido grande, de cada cien. */
  cajas: (de100: number) => string;
  /** «$1,200» */
  $: (n: number) => string;
};
const num = (n: number) => Math.round(n).toLocaleString("es-MX");
/** Cómo firma sus mensajes cada persona de la historia. De ahí sale también su cara (`_ui/Cara.tsx`). */
export type GenteD = Record<"jefe" | "chela" | "mateo" | "tono" | "nely" | "meche" | "ivan" | "pena" | "elvira" | "montano" | "salas", string>;
export const genteD = (x: Pick<MundoD, "local">): GenteD => ({
  jefe: "Don Rubén", chela: "Chela, del almacén", mateo: "Mateo, del almacén", tono: "Toño, chofer", nely: "Nely, chofer", meche: "Meche, de pedidos", ivan: "Iván, del sistema", pena: "Contador Peña",
  elvira: `Doña Elvira, ${del(x.local)}`, montano: "Licenciada Montaño, de Grupo Candil", salas: "Ingeniero Salas, de la fábrica",
});
export function mundoDeD(e: Distribuidora, nombre: string): MundoD {
  const s: Surtido = SURTIDOS.find((x) => x.id === e.giro) ?? { cosas: e.cosas || "mercancía", clientes: e.clientes || "negocios", art: e.art ?? "los", ...PROPIO }, donde = e.donde || "la ciudad";
  const c: Ciudad = CIUDADES.find((x) => x.id === e.lugar) ?? { id: "otro", ciudad: Mayus(donde), en: `en ${donde}`, de: del(donde), clima: "normal", tormenta: "un aguacero" };
  return { ...s, ...c, nombre, problema: e.problema, las: `${s.art} ${s.clientes}`, unLocal: s.local.replace(/^la /, "una ").replace(/^el /, "un "), a: s.art === "las" ? "a" : "o", cajas: (p) => num(s.lote * p / 100), $: (n) => `$${num(n)}` };
}

// ── Lo que llega del panel ──────────────────────────────────────────────────
const LETRAS = /^[\p{L}\p{M}][\p{L}\p{M}\d '’-]*$/u;
const limpia = (x: unknown, max: number) => { const s = String(x ?? "").replace(/[\p{C}<>]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max).trim(); return LETRAS.test(s) ? s : ""; };
const de = <T extends string>(x: unknown, lista: readonly { id: T }[]): T | undefined => lista.find((y) => y.id === x)?.id;
/** «Las farmacias» escrito a mano ya trae el artículo: se le quita. */
const sinArticulo = (s: string) => s.replace(/^(los|las|unos|unas|el|la)\s+/i, "").toLocaleLowerCase("es-MX");
/** Lee lo que escogió quien guía. Null si falta algo o lo escrito no sirve. */
export function leerDistribuidora(x: unknown): Distribuidora | null {
  const b = (x ?? {}) as Record<string, unknown>, problema = de(b.problema, ENCARGOS); if (!problema || b.tipo !== "distribuidora") return null;
  let que: Pick<Distribuidora, "giro" | "cosas" | "clientes" | "art">, donde: Pick<Distribuidora, "lugar" | "donde">;
  const g = de(b.giro, SURTIDOS), l = de(b.lugar, CIUDADES);
  if (g) que = { giro: g };
  else {
    const cosas = sinArticulo(limpia(b.cosas, 24)), clientes = sinArticulo(limpia(b.clientes, 24)); if (b.giro !== "otro" || cosas.length < 3 || clientes.length < 3) return null;
    que = { giro: "otro", cosas, clientes, art: b.art === "las" ? "las" : "los" };
  }
  if (l) donde = { lugar: l }; else { const s = limpia(b.donde, 24); if (b.lugar !== "otro" || s.length < 2) return null; donde = { lugar: "otro", donde: s }; }
  return { tipo: "distribuidora", ...que, ...donde, problema };
}
export const NOMBRE_D = "Distribuidora Don Rubén";
/** «Medicinas para farmacias, en Guadalajara» */
export function deQueEsD(e: Distribuidora): string { const m = mundoDeD(e, ""); return `${Mayus(m.cosas)} para ${m.clientes}, ${m.en}`; }
