/**
 * Las fotos del periódico. Sirven para cualquier empresa porque nunca enseñan qué se vende ni dónde: unas cajas, una fila, una plaza. Se
 * hacen una sola vez, fuera del juego (lo que hay que pedir está en `docs/academia.md`), se guardan con
 * `npm run academia:foto -- <archivo> <escena>` y se anotan en `HAY`. Mientras una no esté, en su lugar sale el dibujo de la empresa.
 */
export const ESCENAS = {
  maleta: "Una señora con maleta se despide desde la banqueta", cajas: "Cajas de cartón apiladas en la banqueta", fila: "Gente formada en la banqueta", "taller-noche": "Un taller con la luz prendida, de noche",
  paquete: "Alguien entrega un paquete en una puerta", plaza: "Cuelgan luces en una plaza", puerta: "Alguien toca una puerta", vecinas: "Tres vecinas platican en la calle", manos: "Unas manos trabajan sobre una mesa",
  sobres: "Sobres de papel sobre un escritorio", celulares: "Gente grabando con su celular", inspeccion: "Alguien revisa un taller con una libreta", tormenta: "Una calle en plena tormenta", crayones: "Crayones y un dibujo sobre una mesa",
  humo: "Sale humo de un taller y la gente mira desde afuera", barrer: "Alguien barre un local vacío", microfono: "Un micrófono frente a mucha gente", fiesta: "Una plaza llena, de noche y con luces",
} as const;
export type Escena = keyof typeof ESCENAS;
/** Las que ya están en `public/academia/fotos/`. */
export const HAY: readonly Escena[] = [];
/** En la Luna y en el fondo del mar no hay banquetas: ahí siempre sale el dibujo. */
const SIN_CALLE = ["luna", "mar"];
export const fotoDe = (e: Escena | undefined, lugar = "", hay = HAY) => (e && hay.includes(e) && !SIN_CALLE.includes(lugar) ? { src: `/academia/fotos/${e}.jpg`, de: ESCENAS[e] } : null);
