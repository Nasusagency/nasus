/**
 * Academia · el porqué de lo que decide cada quien, dicho por esa persona con un toque. No se califica: una corazonada vale lo mismo que
 * un número. Sirve para discutir en la junta, para pensar al terminar el día y para platicarlo en casa. Puro; sirve en el navegador.
 */

/** Qué pesó más al votar. `sumo`: se suma aunque haría otra cosa, y solo existe desde la segunda votación. */
export const PORQUES = {
  aqui: { yo: "Algo que contaron aquí", corto: "algo que contaron aquí" },
  sabia: { yo: "Algo que yo ya sabía", corto: "algo que ya sabía" },
  dinero: { yo: "El dinero", corto: "el dinero" },
  gente: { yo: "A quién le afecta", corto: "a quién le afecta" },
  seguro: { yo: "Es lo más seguro", corto: "lo más seguro" },
  corazonada: { yo: "Una corazonada", corto: "una corazonada" },
  sumo: { yo: "Me sumo, aunque yo haría otra cosa", corto: "se suma" },
} as const;
export type Porque = keyof typeof PORQUES;
export const esPorque = (x: unknown): x is Porque => typeof x === "string" && Object.hasOwn(PORQUES, x);
export const porquesDe = (vuelta: number) => (Object.keys(PORQUES) as Porque[]).filter((k) => k !== "sumo" || vuelta > 1);

/** Si repitiera el día, qué cambiaría. `iba`: cómo se lo recuerda el juego la siguiente vez. */
export const CAMBIOS = {
  contar: { yo: "Contar antes lo que sabía", iba: "contar antes lo que sabes" },
  preguntar: { yo: "Preguntar más antes de decidir", iba: "preguntar más antes de decidir" },
  escuchar: { yo: "Escuchar antes de contestar", iba: "escuchar antes de contestar" },
  defender: { yo: "Defender más mi idea", iba: "defender más tu idea" },
  orden: { yo: "Organizarme mejor", iba: "organizarte mejor" },
  igual: { yo: "Nada, lo haría igual", iba: "" },
} as const;
export type Cambia = keyof typeof CAMBIOS;
export const esCambio = (x: unknown): x is Cambia => typeof x === "string" && Object.hasOwn(CAMBIOS, x);

/** Cómo le fue con lo que dijo la última vez. */
export const FUE = { si: "Lo hice", medias: "A medias", no: "Hoy no", nada: "No hubo ocasión" } as const;
export type Fue = keyof typeof FUE;
export const esFue = (x: unknown): x is Fue => typeof x === "string" && Object.hasOwn(FUE, x);
