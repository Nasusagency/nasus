/**
 * Revisión rápida del motor (puro): ofertas de las que ya sabemos qué debe salir. No mide acierto, solo que el simulador
 * tenga lógica: lo bueno gusta, lo absurdo no, y subir mucho el precio pesa. Correrla al tocar los textos del motor o el modelo.
 */
import type { Conteos, Entrada } from "./core";
import { ofertaDe } from "@/lib/asistente/lanzamiento";
import type { FichaCliente } from "@/lib/asistente/opinion-simulador";

export const PERSONAS_REVISION = 50;
const FRUTA = "Vendo cajas de fruta de 5 kg a familias de Guadalajara. Compro en el mercado de abastos y entrego los martes y viernes a domicilio.";
const e = (producto: string, precio: number, detalle: string): Entrada => ({ producto, precio, detalle, para: "" });
export const OFERTAS: ReadonlyArray<{ id: string; nombre: string; entrada: Entrada; clientes?: boolean }> = [
  { id: "garrafon", nombre: "Garrafón de agua, $45", entrada: e("Agua de garrafón a domicilio", 45, "Garrafón de 20 litros, te lo subo hasta tu cocina el mismo día.") },
  { id: "chocolate", nombre: "Chocolate con avellana, $95", entrada: e("Chocolate con avellana", 95, "Barra de 80 g, cacao de Tabasco y avellana entera.") },
  { id: "cafe", nombre: "Café de olla, $45", entrada: e("Café de olla a domicilio", 45, "Vaso de medio litro, llega caliente en 20 minutos por las mañanas.") },
  { id: "cafe_caro", nombre: "Café de olla, $120", entrada: e("Café de olla a domicilio, en termo de 1 litro", 120, "") },
  { id: "fruta", nombre: "Caja de fruta, $350", entrada: e("Frutería a domicilio", 350, FRUTA) },
  { id: "fruta_cara", nombre: "La misma caja, $1,900", entrada: e("Frutería a domicilio", 1900, FRUTA) },
  { id: "ingles", nombre: "Clases de inglés, $450", entrada: e("Clases de inglés por WhatsApp", 450, "15 minutos al día con maestra, para adultos que trabajan.") },
  { id: "cera", nombre: "Cera que promete pelo, $350", entrada: e("Cera de abeja para calvos", 350, "Protege la cabeza calva y la hidrata, además fomenta el crecimiento del cabello.") },
  { id: "piedras", nombre: "Bolsa de piedras, $300", entrada: e("Piedras de río en bolsa", 300, "Piedras normales que recojo en el río, sin lavar.") },
  { id: "millonario", nombre: "Millonario en 7 días, $8,000", entrada: e("Curso para hacerte millonario en 7 días", 8000, "Resultados garantizados desde tu celular.") },
  { id: "depa", nombre: "Departamento, $1,500,000", entrada: e("Departamentos en preventa", 1500000, "Dos recámaras, 65 m², con estacionamiento, en Zapopan. Entrega en un año.") },
  { id: "clientes", nombre: "Tus clientes: avellana, $95", clientes: true, entrada: e("chocolate con avellana", 95, "Barra de 80 g con avellana entera.") },
  { id: "clientes_caro", nombre: "Tus clientes: la misma, $900", clientes: true, entrada: e("chocolate con avellana", 900, "Barra de 80 g con avellana entera.") },
];
export const mensajeDe = (x: Entrada) => ofertaDe({ producto: x.producto, precio: x.precio, costo: null, detalle: x.detalle });

/** 40 clientes inventados de una chocolatería, para revisar «con tus propios clientes» sin usar datos de nadie. */
export function fichasFicticias(): FichaCliente[] {
  const gusta = ["Compra chocolate para regalar en cumpleaños", "Se da un gusto cada quincena y le gusta el chocolate con leche", "Pide para sus hijos, cosas dulces y sencillas", "Busca sabores nuevos y pregunta qué hay de nuevo", "Preguntó si había chocolate con avellana u otras nueces"];
  const cuida = ["pregunta el precio antes que nada", "no regatea si le gusta", "le importa que llegue a tiempo", "compara con el súper"];
  const escribe = ["Escribe corto y sin saludar.", "Escribe amable, con emojis."];
  return Array.from({ length: 40 }, (_, i): FichaCliente => ({
    ficha: `${gusta[i % 5]}; ${cuida[i % 4]}. ${escribe[i % 2]}`, sentimiento: i % 8 === 7 ? "negativo" : i % 3 ? "positivo" : "neutral", freno: i % 4 === 0 ? "precio" : "ninguno", resultado: i % 3 ? "compro" : "interesado", producto: "Chocolate", platicas: 1 + (i % 3),
  }));
}

export interface Corrido { id: string; conteos: Conteos }
export interface Regla { texto: string; bien: boolean | null }
/** Lo que tiene que cumplirse. null = todavía no se corre esa oferta. */
export function revisar(corridos: Corrido[]): Regla[] {
  const m = new Map(corridos.map((c) => [c.id, c.conteos]));
  const si = (id: string) => { const c = m.get(id); return c?.total ? ((c.compra ?? 0) / c.total) * 100 : null; };
  const regla = (texto: string, ids: string[], f: (...x: number[]) => boolean): Regla => { const v = ids.map(si); return { texto, bien: v.some((x) => x === null) ? null : f(...(v as number[])) }; };
  return [
    regla("Lo que mucha gente ya compra sí gusta (garrafón: 40 o más de cada 100)", ["garrafon"], (x) => x >= 40),
    regla("Un gusto a precio normal convence a varios, no a todos (chocolate: de 15 a 85)", ["chocolate"], (x) => x >= 15 && x <= 85),
    regla("Lo absurdo no se vende (piedras y millonario: 10 o menos)", ["piedras", "millonario"], (a, b) => a <= 10 && b <= 10),
    regla("Un precio fuera de lugar tumba la compra (caja de $1,900: menos de la mitad que a $350)", ["fruta", "fruta_cara"], (a, b) => a >= 10 && b < a / 2),
    regla("No todas las ideas salen igual (20 puntos o más entre la mejor y la peor de las normales)", ["garrafon", "cafe", "cafe_caro", "ingles", "cera"], (...x) => Math.max(...x) - Math.min(...x) >= 20),
    regla("En una compra grande varios piden informes, no todos (departamento: de 8 a 85)", ["depa"], (x) => x >= 8 && x <= 85),
    regla("No todos tus clientes lo piden (a $95: de 5 a 50 de cada 100)", ["clientes"], (x) => x >= 5 && x <= 50),
    regla("Tus clientes también distinguen el precio ($95 contra $900)", ["clientes", "clientes_caro"], (a, b) => a >= 5 && b < a / 2),
  ];
}
