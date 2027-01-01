/**
 * Academia · el guion de una partida: cuántos días dura, cómo se llama cada puesto, qué le toca a cada quien, qué hay que acordar
 * y qué pasa cada noche. El club es uno escrito a mano; una empresa que hace lo que vende o una que lo reparte se arman solas con qué
 * venden, dónde y cómo la encuentran.
 * El motor (`semana.ts`) no sabe de qué trata la historia. Trae los secretos de todos: solo lo usa el servidor.
 */
import type { Asunto } from "./bandeja";
import type { Medidas, Nivel, Partido, Puesto } from "./futbol";
import type { Clima } from "./empresa-mundo";
import type { Escena } from "./fotos";
import type { Az, Contexto, JuegoId } from "./juegos";
import type { Clase, Lista, Pago, Problema } from "./juegos-textos";
import type { Semana } from "./semana";
import type { Taller } from "./talleres";
import type { Red } from "./tiki";
import type { Visita } from "./visitas";
import { CLUB } from "./club";
import { guionDeDistribuidora } from "./distribuidora";
import { guionDeEmpresa } from "./empresa";
import { esDistribuidora, nombreDe } from "./negocio";

export type Efecto = {
  caja?: number; aficion?: number; animo?: number; confianza?: number;
  /** En el club, qué tan fuerte llega el equipo al partido. En una empresa, piezas listas para el pedido grande. */
  fuerza?: number;
  /** De quien lo hace: lo que piensa de esa persona el jefe y el resto del equipo. */
  jefe?: number; equipo?: number; bandera?: string;
};
/** `delicado` = algo que al jefe no le va a gustar. Si no se lo cuentan, se entera después y sale peor. */
export type Opcion = { texto: string; horas: number; efecto: Efecto; paso: string; delicado?: string };
/** Un correo que escribe la persona y revisa la IA (o ella misma, si la IA no contesta). */
export type Escrito = { pide: string; trae: [string, string, string]; personaje: string; niveles: Record<Nivel, { efecto: Efecto; paso: string }> };
/**
 * Un correo que se arma con frases ya escritas: no usa IA. Cada frase dice cuál de las tres cosas que hacen falta trae (0, 1 o 2);
 * `paja` no estorba ni ayuda y `mal` echa a perder el correo.
 */
export type Armado = { pide: string; trae: [string, string, string]; frases: readonly (readonly [texto: string, que: 0 | 1 | 2 | "paja" | "mal"])[]; niveles: Record<Nivel, { efecto: Efecto; paso: string }> };
export type Tarea = {
  de: string; asunto: string; cuerpo: string; opciones?: readonly [Opcion, Opcion, Opcion]; escribe?: Escrito; arma?: Armado;
  /** Qué opción queda si nadie llegó (lo mínimo, la del becario) y cuál si llegó y no la hizo. De fábrica, la 1 y la 2. */
  sin?: readonly [nadie: number, floja: number];
};
/** Mensaje privado al llegar. Los de `oficina` solo los oye quien fue; con `si`, solo aparece cuando antes pasó eso. */
export type Nota = { de: string; texto: string; oficina?: true; si?: string };
export type Dia = { notas: readonly Nota[]; tarea: Tarea };

export type OpcionAcuerdo = { texto: string; efecto: Efecto; paso: string };
export type Duele = { quienes: readonly [string, string, string, string]; por: readonly [Pago, Pago, Pago] };
export type Acuerdo = {
  id: string; dia: number; asunto: string; cuerpo: string;
  /** Quiénes tienen que firmar. Con `minimo` basta con esa cantidad, siempre que firme `forzoso`. */
  firman: Puesto[]; minimo?: number; forzoso?: Puesto;
  /** Lo que solo ese puesto sabe del asunto. Cada quien decide cuánto cuenta. */
  sabes: Partial<Record<Puesto, string>>;
  opciones: readonly [OpcionAcuerdo, OpcionAcuerdo, OpcionAcuerdo];
  nadie: OpcionAcuerdo;
  /** Lo que resuelve el becario si todos los puestos que firman están vacantes: lo prudente, nunca lo mejor. */
  becario: 0 | 1 | 2;
  /** El juego de esa junta, qué clase de cosa sabe cada quien, cómo se oye si lo cuenta y a quién le duele cada decisión. */
  juego: JuegoId; clase: Partial<Record<Puesto, Clase>>; cuenta: Partial<Record<Puesto, string>>; duele: Duele;
  /** Lo lleva la decisión más difícil de cada semana: qué le puede contar en casa quien acompaña a esa persona. No cambia nada del juego. */
  platica?: string;
};
/** Sale el primero de ese día que aplique; el último siempre aplica (`si` vacío). */
/** `foto`: qué se ve en la foto del periódico, si ya existe (`fotos.ts`). */
export type Titular = { dia: number; si: string; titular: string; nota: string; foto?: Escena };
/** Lo que el jefe pregunta cada día en el peor momento. Con `casa`, si la persona trabaja desde casa. `injusto`: reclama algo que no es cierto. */
export type Ping = { texto: string; casa?: string; injusto?: true };
export type LineaNoche = { texto: string; monto?: number };
export type Cierre = { titulo: string; secretos: Record<Puesto, string>; /** Lo que nadie supo completo. */ cuentos: { de: string; texto: string }[]; partido: Partido | null; pedido: { van: number; de: number } | null };

export type Guion = {
  tipo: "club" | "empresa" | "distribuidora"; semilla: number; jefe: string;
  /** Cuántas sesiones dura. */
  dias: number;
  empieza: Medidas;
  /** Lo que ya se debía desde antes. */
  debe?: number;
  /** Cuánto va del pedido grande, si hay uno. */
  pedido?: (e: Semana) => { van: number; de: number };
  puestos: Record<Puesto, { nombre: string; hace: string }>;
  /** Cómo se llaman aquí las tres barras. */
  barras: { aficion: string; animo: string; confianza: string };
  diario: string;
  /** Cómo se avisa que ya acabó todo, y cómo amanece el último día. */
  termina: string; ultimo: string;
  /** De qué trataba el juego, para quien no lo jugó. */
  cuenta: string;
  /** Con qué se dibuja el lugar. El club no lleva: tiene su cancha. */
  cuadro?: { lugar: string; clima: Clima; dibujo: string; /** Lo que venden, en plural. */ cosas: string; /** Su local es una bodega con camiones. */ bodega?: true };
  turnos: Record<Puesto, readonly Dia[]>;
  acuerdos: readonly Acuerdo[];
  titulares: readonly Titular[];
  /** Las listas y las cuentas de los juegos de la junta, con cosas de esta historia. */
  listas: readonly Lista[]; problemas: readonly ((az: Az) => Problema)[];
  pings: readonly Ping[];
  /** El minijuego de cada puesto, uno al día. Sin esto, el puesto solo tiene su pendiente. */
  taller?: (p: Puesto, dia: number) => Taller;
  /** Lo que la gente le va pidiendo a cada puesto, con fecha. Sin esto no hay lista de pendientes. */
  bandeja?: readonly Asunto[];
  /** Quién se asoma sin avisar cuando ya hizo algo. `casa`: hoy trabaja desde ahí. */
  visita?: (p: Puesto, dia: number, casa: boolean) => Visita;
  /** Tiki Taka: los videos de cada día y lo que puede subir el equipo. */
  tiki?: Red;
  /** Lo que se cobra y se paga al cerrar cada día, y cómo termina todo el último. Cambia `e` y anota en `n`. */
  noche: (e: Semana, n: LineaNoche[]) => void;
  /** Lo que falta por pagar, que solo ve Finanzas. */
  compromisos: (e: Semana) => [string, number][];
  cierre: (e: Semana) => Cierre;
};

/**
 * Qué edición de cada historia trae este código, como la de un libro. Cada partida guarda con cuál empezó. Se sube cuando cambia lo que
 * pasa o lo que cuesta algo (no por una coma): así se sabe qué partidas se pueden comparar y cuáles iban a la mitad cuando cambió.
 * La vigila `tests/academia-edicion.test.ts`.
 */
export const EDICION: Record<Guion["tipo"], number> = { club: 1, empresa: 1, distribuidora: 1 };

/** Lo que hace falta para volver a armar el guion: siempre sale igual. */
export type Origen = Pick<Semana, "semilla" | "empresa">;
export const origenDe = (e: Origen): Origen => ({ semilla: e.semilla, ...(e.empresa ? { empresa: e.empresa } : {}) });
const ARMADOS = new Map<string, Guion>();
/** Armar una empresa son miles de textos: las últimas se quedan en memoria. */
export function guionDe(e: Origen): Guion {
  if (!e.empresa) return CLUB;
  const clave = `${e.semilla}|${JSON.stringify(e.empresa)}`, ya = ARMADOS.get(clave); if (ya) return ya;
  const nombre = e.empresa.nombre || nombreDe(e.empresa), g = esDistribuidora(e.empresa) ? guionDeDistribuidora(e.semilla, e.empresa, nombre) : guionDeEmpresa(e.semilla, e.empresa, nombre);
  if (ARMADOS.size >= 60) ARMADOS.delete(ARMADOS.keys().next().value!);
  ARMADOS.set(clave, g); return g;
}
export const acuerdoDe = (g: Guion, id: string): Acuerdo | null => g.acuerdos.find((a) => a.id === id) ?? null;
/** Si el mismo juego sale en varias juntas, a cada una le toca su parte del montón: en tres semanas no se repite nada. */
export function contextoDe(g: Guion, id: string): Contexto {
  const j = acuerdoDe(g, id)!.juego, iguales = g.acuerdos.filter((a) => a.juego === j);
  return { semilla: g.semilla, parte: [iguales.findIndex((a) => a.id === id), iguales.length], listas: g.listas, problemas: g.problemas };
}
