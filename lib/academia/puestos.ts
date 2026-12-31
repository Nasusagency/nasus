/** Los cinco puestos y lo poco que las pantallas necesitan saber de ellos. Aparte para que el celular no baje los textos de ningún juego. */
export const PUESTOS = {
  deportiva: { nombre: "Dirección deportiva", hace: "Jugadores y cancha" },
  finanzas: { nombre: "Finanzas", hace: "El dinero" },
  patrocinios: { nombre: "Patrocinios", hace: "Vender y negociar" },
  prensa: { nombre: "Prensa", hace: "Lo que dice el club" },
  operaciones: { nombre: "Operaciones", hace: "Camiones, uniformes, estadio" },
} as const;
export type Puesto = keyof typeof PUESTOS;
export const LISTA_PUESTOS = Object.keys(PUESTOS) as Puesto[];

export const COLORES = ["#00f2ff", "#c4a882", "#f2545b", "#7bd88f", "#a78bfa", "#ff9f43"] as const;
export const pesos = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("es-MX")}`;
