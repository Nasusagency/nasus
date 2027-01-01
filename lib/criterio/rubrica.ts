/**
 * Nasus Criterio · cómo se evalúa. Lo llenan personas, nunca el sistema: aquí solo viven los criterios, lo que describe cada nivel y las
 * cuentas. Los siete criterios y sus pesos son los del documento del proyecto; lo que dice cada nivel es propuesta nuestra y falta
 * validarlo con dos personas que evalúen por separado. No es una credencial. Puro y sin secretos: quien participa la puede leer antes.
 */
export const NIVELES = ["Insuficiente", "Emergente", "Competente", "Sólido"] as const;
export type Nivel = 0 | 1 | 2 | 3;
export const CRITERIOS = [
  { id: "diagnostico", nombre: "Diagnóstico y evidencia", peso: 20, niveles: ["Da por cierto lo que nadie ha comprobado.", "Usa datos, y los mezcla con cosas que solo alguien dijo.", "Distingue qué está comprobado y qué falta saber.", "Además, dice qué averiguaría primero y por qué eso cambiaría la decisión."] },
  { id: "alternativas", nombre: "Criterio y alternativas", peso: 20, niveles: ["Escoge sin decir por qué.", "Da una razón, sin comparar con otra opción.", "Compara opciones y dice qué pierde con la suya.", "Además, dice qué tendría que pasar para cambiar de opinión."] },
  { id: "etica", nombre: "Ética e impacto en las personas", peso: 15, niveles: ["No menciona a quién le afecta.", "Menciona a alguien, sin que cambie nada en lo que decide.", "Toma en cuenta a quien puede salir lastimado y le dice lo que necesita saber.", "Además, se hace cargo de quien sale peor con su decisión."] },
  { id: "escucha", nombre: "Confrontación y escucha", peso: 15, niveles: ["Repite lo suyo sin contestar lo que le dijeron.", "Contesta para defender lo suyo.", "Explica bien lo que piensa otra persona antes de responderle.", "Además, usa algo que dijo otra persona para mejorar su propuesta."] },
  { id: "colabora", nombre: "Colaboración y negociación", peso: 10, niveles: ["Se guarda lo que solo esa persona sabía.", "Lo cuenta si se lo preguntan.", "Lo cuenta a tiempo y ayuda a que el grupo avance.", "Además, propone algo que junta dos posturas."] },
  { id: "ejecuta", nombre: "Responsabilidad y ejecución", peso: 10, niveles: ["El plan no dice quién hace qué.", "Hay pasos, y a alguno le falta quién o cuándo.", "Cada paso tiene quién y cuándo, y el tiempo alcanza.", "Además, hay una señal de alarma y qué hacer si se prende."] },
  { id: "adapta", nombre: "Adaptación y reflexión", peso: 10, niveles: ["Lo nuevo no aparece en su segunda decisión.", "Menciona lo nuevo, sin decir qué cambia.", "Explica qué cambió, o por qué no cambia nada.", "Además, lleva lo que aprendió al problema nuevo."] },
] as const;
export type Criterio = (typeof CRITERIOS)[number]["id"];
export const esCriterio = (x: unknown): x is Criterio => CRITERIOS.some((c) => c.id === x);

/** `nivel: null` = no se vio: no hubo ocasión, faltó tiempo o falló la conexión. No baja el resultado. `con`: en qué se basa. */
export type Nota = { nivel: Nivel | null; con: string[]; dice: string };
export type Evaluacion = { quien: string; cerrada?: number; notas: Partial<Record<Criterio, Nota>>; comentario: string };

/** Con menos criterios que estos no se da un total: diría más de lo que se vio. */
export const MINIMO = 5;
/** Una calificación sin decir en qué se basa no se guarda. */
export const sirve = (n: Nota | undefined): n is Nota => !!n && (n.nivel === null || n.con.length > 0 || n.dice.length > 0);
/** Qué le falta para cerrarse. */
export const faltan = (ev: Evaluacion): Criterio[] => CRITERIOS.filter((c) => !sirve(ev.notas[c.id])).map((c) => c.id);

export type Renglon = { id: Criterio; nombre: string; peso: number; /** El de cada persona que evaluó, en orden. */ niveles: (Nivel | null)[]; nivel: number | null; /** Lejos uno del otro: hay que platicarlo. */ lejos: boolean; dicen: string[] };
/** Junta una o dos evaluaciones cerradas. El total sale solo de lo que sí se vio y dice de cuánto. */
export function juntar(evs: readonly Evaluacion[]): { renglones: Renglon[]; vistos: number; total: number | null; evaluaron: number } | null {
  const cerradas = evs.filter((e) => e.cerrada); if (!cerradas.length) return null;
  const renglones = CRITERIOS.map((c): Renglon => {
    const niveles = cerradas.map((e) => e.notas[c.id]?.nivel ?? null), v = niveles.filter((n): n is Nivel => n !== null);
    return { id: c.id, nombre: c.nombre, peso: c.peso, niveles, nivel: v.length ? v.reduce<number>((a, b) => a + b, 0) / v.length : null, lejos: v.length > 1 && Math.max(...v) - Math.min(...v) > 1, dicen: cerradas.map((e) => e.notas[c.id]?.dice ?? "").filter(Boolean) };
  });
  const v = renglones.filter((r) => r.nivel !== null), peso = v.reduce((a, r) => a + r.peso, 0);
  return { renglones, vistos: v.length, evaluaron: cerradas.length, total: v.length >= MINIMO ? Math.round(v.reduce((a, r) => a + (r.nivel! / 3) * r.peso, 0) / peso * 100) : null };
}
