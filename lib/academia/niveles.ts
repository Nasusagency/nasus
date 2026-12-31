/**
 * Los tres niveles: cómo se llama cada uno, con qué horario sale, quién ve qué y cuánto se guarda. El 1 y el 2 son Nix Academy; el 3
 * es Nasus Criterio. En el código todo sigue en carpetas que se llaman `academia`. Puro y sin secretos: lo usan también las pantallas.
 */
import type { Horario } from "./horario";

export const ACADEMY = "Nix Academy", CRITERIO = "Nasus Criterio";
export type NumNivel = 1 | 2 | 3;
/** «Nix Academy · Nivel 2», «Nasus Criterio». */
export const comoSeLlama = (n: NumNivel) => (n === 3 ? CRITERIO : `${ACADEMY} · Nivel ${n}`);

const TARDE: Readonly<Horario> = { empieza: 14 * 60, dura: 90, dias: [1, 2, 3, 4, 5], cada: 1 };
/** Con qué horario sale cada uno. El 2, hora y media, de 2:00 a 3:30, de lunes a viernes; el 3, una vez por semana. El 1 se juega de corrido, en una tarde. */
export const horarioDe = (n: 2 | 3): Horario => ({ ...TARDE, dias: [...TARDE.dias], cada: n === 3 ? 7 : 1 });

/**
 * En el nivel 3 quien participa ve todo lo suyo. En el 1 y el 2 solo ve lo básico: lo que se le dio y algo para probar. Lo completo es
 * para su mamá, su papá o su tutor y, si ya es mayor de edad, para esa misma persona.
 */
export const veTodo = (n: NumNivel) => n === 3;

/** Cuántos días se guarda una partida desde la última vez que se jugó. Después se borra sola, con todo lo suyo (0113). */
export const GUARDA_DIAS = 45;

/** Quién ve qué, por qué y hasta cuándo. Se dice una vez, al entrar y antes de escribir el apodo; en el juego no se repite. */
export const QUIEN_VE: readonly (readonly [quien: string, que: string])[] = [
  ["Tú", "Al terminar, lo que se te dio y algo para probar."],
  ["Tu mamá, tu papá o tu tutor", "Cada semana, una decisión que te tocó. Al final, todo el resultado. Si ya eres mayor de edad, te llega a ti."],
  ["Quien guía la partida", "Lo que decides, y si escribes algo que preocupe."],
  ["Tu equipo", "Lo que firman juntos. Al final, también lo que sabía cada puesto."],
];
export const SE_BORRA = `Se borra solo ${GUARDA_DIAS} días después de la última vez que jueguen.`;
