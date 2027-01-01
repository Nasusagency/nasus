/**
 * Nivel 1 · Los juegos de mesa: lo que comparten «El club» y «El canal», puro (sin red, sin base, sin IA). Todos frente a la misma
 * pantalla durante seis tandas: llegan correos, deciden juntos, pasa algo (un partido, un estreno) y se hace la cuenta. Cada juego pone
 * su historia, lo que pasa y cómo se cuenta; aquí vive lo demás. El dinero y las consecuencias los calcula el código, nunca la IA.
 */
import { tope } from "./azar";
import { COLORES, LISTA_PUESTOS, type Puesto } from "./puestos";

export const TANDAS = 6;
/** «partido» es lo que pasa después de decidir: en el club se juega y en el canal se estrena. */
export type Fase = "correos" | "previa" | "partido" | "corte" | "final";
export type Nivel = "bien" | "regular" | "mal";
export type Medidas = { caja: number; aficion: number; animo: number; confianza: number };
export type Efecto = Partial<Medidas> & {
  fuerza?: number; fuerzaHoy?: number;
  /** Cambian lo que se cobra o paga en cada corte. */
  nomina?: number; ingreso?: number;
  /** Lo que se le pagará al banco al final. */
  prestamo?: number; bandera?: string;
};
export type Resultado<X extends Efecto = Efecto> = { efecto: X; paso: string };
export type Opcion<E = unknown, X extends Efecto = Efecto> = { texto: string; hace: (e: E) => Resultado<X> };
/**
 * Algo que solo lee una persona antes de que decidan, mientras los demás cierran los ojos. Puede decirlo, decir una parte o callárselo; al
 * terminar se destapa. No suma ni resta: está para que haga falta hablar. `calla`: no se destapa todavía, regresa más adelante.
 */
export type Secreto = { para: Puesto; dice: string; luego: string; calla?: true };
export type Correo<E = unknown, X extends Efecto = Efecto> = {
  id: string; de: string; para: Puesto; asunto: string; cuerpo: string;
  /** Lo que lee quien guía la mesa para que platiquen antes de decidir. */
  pregunta: string;
  /** Cómo se llama esto en un trabajo de verdad. */
  oficio: string;
  si?: (banderas: string[]) => boolean;
  secreto?: Secreto;
  opciones?: Opcion<E, X>[];
  escribe?: { pide: string; trae: [string, string, string]; personaje: string; niveles: Record<Nivel, Resultado<X>> };
};
/** Correo que escribe la persona invitada o la crisis que lanza quien guía. */
export type CorreoExtra = Pick<Correo, "id" | "de" | "asunto" | "cuerpo" | "para">;
export type Renglon = [string, number];
export type Corte = { renglones: Renglon[]; antes: number; despues: number; gente: number | null; prestado: number };
export type Anotacion = { jornada: number; id: string; asunto: string; puesto: Puesto; eligio: string; paso: string; oficio: string; delta: Medidas };
export type Sorpresa<X extends Efecto = Efecto> = { id: string; nombre: string; paso: string; efecto: X };

export type Base = Medidas & {
  v: 1; semilla: number; tiros: number;
  /** El equipo: cómo se llama y de qué color es. */
  club: { nombre: string; color: string };
  gente: Record<Puesto, string>;
  jornada: number; fase: Fase;
  /** Se suman a lo bien que sale lo que hacen. `fuerzaHoy` solo dura una tanda. */
  fuerza: number; fuerzaHoy: number;
  nomina: number; ingreso: number; deuda: number; prestamo: number;
  banderas: string[]; pendientes: string[]; extras: CorreoExtra[];
  corte: Corte | null; bitacora: Anotacion[];
};
/** Lo que se pone igual en todos los juegos al empezar. */
type Comun = "v" | "semilla" | "tiros" | "club" | "gente" | "jornada" | "fase" | "fuerza" | "fuerzaHoy" | "deuda" | "prestamo" | "banderas" | "pendientes" | "extras" | "corte" | "bitacora";
export type Nueva = { nombre: string; color: string; gente?: Partial<Record<Puesto, string>>; semilla: number };
export type Reglas<E extends Base, X extends Efecto> = {
  correos: Record<string, Correo<E, X>>;
  /** Tres ranuras por tanda. En cada una gana el primer correo que aplica: por eso lo que decidieron antes regresa. */
  ranuras: readonly (readonly (readonly string[])[])[];
  sorpresas: readonly Sorpresa<X>[];
  /** Cómo se llama el equipo si no le ponen nombre. */
  nombre: string;
  empieza: () => Omit<E, Comun>;
  /** Lo que solo existe en este juego. */
  aplica?: (e: E, x: X) => void;
  limpia?: (e: E) => void;
  /** Si lo que se guardó en el navegador sirve para seguir jugando. */
  sano?: (e: E) => boolean;
};
/** Lo que las pantallas usan de un juego. */
export type Motor<E extends Base> = {
  nueva: (p: Nueva) => E;
  correo: (id: string) => Correo<E> | null;
  correosDe: (e: E) => string[];
  elegir: (e: E, id: string, i: number) => E;
  contestar: (e: E, id: string, nivel: Nivel) => E;
  agregarExtra: (e: E, x: { de: unknown; asunto: unknown; cuerpo: unknown; para: unknown }) => E;
  cerrarExtra: (e: E, id: string, nivel: Nivel) => E;
  sorpresas: readonly Sorpresa[];
  lanzarSorpresa: (e: E, id: string) => E;
  aPrevia: (e: E) => E;
  verCorte: (e: E) => E;
  siguiente: (e: E) => E;
  leer: (s: string | null) => E | null;
};

const limpio = (s: unknown, max: number) => String(s ?? "").replace(/[\p{C}<>]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
const medidas = (e: Medidas): Medidas => ({ caja: e.caja, aficion: e.aficion, animo: e.animo, confianza: e.confianza });
const resta = (a: Medidas, b: Medidas): Medidas => ({ caja: a.caja - b.caja, aficion: a.aficion - b.aficion, animo: a.animo - b.animo, confianza: a.confianza - b.confianza });
/** Cuántas de las tres cosas trae el correo que escribieron. */
export const nivelDe = (cumple: boolean[]): Nivel => { const n = cumple.filter(Boolean).length; return n >= 3 ? "bien" : n === 2 ? "regular" : "mal"; };
/** Lo que hicieron, con el nombre que tiene en un trabajo. */
export const oficios = (e: Base) => [...new Set(e.bitacora.map((b) => b.oficio))];
const SI_CONVENCE: Record<Nivel, [Efecto, string]> = {
  bien: [{ confianza: 8, aficion: 3 }, "Convencieron a la persona invitada."],
  regular: [{ confianza: 2 }, "La persona invitada quedó con dudas."],
  mal: [{ confianza: -5 }, "La persona invitada no quedó convencida."],
};
/** Una decisión para llevársela a casa: lo que llegó y lo que se podía hacer. Sin apodos y sin decir qué escogieron. */
export const paraCasa = (c: { de: string; asunto: string; cuerpo: string; opciones?: { texto: string }[] }) => `En un juego nos tocó decidir esto:

*${c.asunto}*
De: ${c.de}

${c.cuerpo}

${(c.opciones ?? []).map((o, i) => `${"ABC"[i]}) ${o.texto}`).join("\n")}

¿Tú qué harías? Luego te cuento qué hicimos nosotros.`;
const FASES: readonly Fase[] = ["correos", "previa", "partido", "corte", "final"];

/** Suma los renglones a la caja. Si no alcanza, `presta` dice qué pasa con lo que faltó: nunca se queda en números rojos. */
export function cuenta(e: Base, renglones: Renglon[], gente: number | null, presta: (falta: number) => void) {
  const antes = e.caja, queda = antes + renglones.reduce((s, [, n]) => s + n, 0), prestado = Math.max(0, -queda);
  if (prestado) presta(prestado);
  e.caja = Math.max(0, queda);
  e.corte = { renglones, antes, despues: e.caja, gente, prestado };
}

export function mesa<E extends Base, X extends Efecto>(r: Reglas<E, X>) {
  const correo = (id: string): Correo<E, X> | null => Object.hasOwn(r.correos, id) ? r.correos[id] : null;
  const correosDe = (e: E): string[] => (r.ranuras[e.jornada - 1] ?? []).map((ids) => ids.find((id) => r.correos[id].si?.(e.banderas) ?? true)!).filter(Boolean);

  function nueva(p: Nueva): E {
    const e = {
      ...r.empieza(), v: 1, semilla: p.semilla >>> 0, tiros: 0,
      club: { nombre: limpio(p.nombre, 24) || r.nombre, color: (COLORES as readonly string[]).includes(p.color) ? p.color : COLORES[0] },
      gente: Object.fromEntries(LISTA_PUESTOS.map((k) => [k, limpio(p.gente?.[k], 16)])), jornada: 1, fase: "correos", fuerza: 0, fuerzaHoy: 0, deuda: 0, prestamo: 0,
      banderas: [], pendientes: [], extras: [], corte: null, bitacora: [],
    } as unknown as E;
    e.pendientes = correosDe(e);
    return e;
  }

  function aplicar(e: E, x: X) {
    const b: Base = e;
    b.caja += x.caja ?? 0;
    for (const k of ["aficion", "animo", "confianza"] as const) b[k] = tope(b[k] + (x[k] ?? 0));
    for (const k of ["fuerza", "fuerzaHoy", "nomina", "ingreso", "prestamo"] as const) b[k] += x[k] ?? 0;
    if (x.bandera && !b.banderas.includes(x.bandera)) b.banderas.push(x.bandera);
    r.aplica?.(e, x);
  }
  function cerrar(previo: E, c: { id: string; asunto: string; para: Puesto; oficio: string }, efecto: X, eligio: string, paso: string): E {
    const e = structuredClone(previo);
    aplicar(e, efecto);
    e.pendientes = e.pendientes.filter((x) => x !== c.id);
    e.extras = e.extras.filter((x) => x.id !== c.id);
    e.bitacora.push({ jornada: e.jornada, id: c.id, asunto: c.asunto, puesto: c.para, eligio, paso, oficio: c.oficio, delta: resta(medidas(e), medidas(previo)) });
    return e;
  }

  /** Correos en los que se elige. Devuelve el mismo estado si no toca. */
  function elegir(e: E, id: string, i: number): E {
    const c = correo(id), o = c?.opciones?.[i];
    if (!c || !o || e.fase !== "correos" || !e.pendientes.includes(id)) return e;
    const x = o.hace(e);
    return cerrar(e, c, x.efecto, o.texto, x.paso);
  }
  /** Correos que se contestan escribiendo: el nivel lo da la IA o la propia mesa, y el efecto siempre sale de aquí. */
  function contestar(e: E, id: string, nivel: Nivel): E {
    const c = correo(id);
    if (!c?.escribe || e.fase !== "correos" || !e.pendientes.includes(id)) return e;
    const x = c.escribe.niveles[nivel];
    return cerrar(e, c, x.efecto, "Escribieron su respuesta", x.paso);
  }

  /** Hasta dos por tanda, para que la sesión no se atore. */
  function agregarExtra(previo: E, x: { de: unknown; asunto: unknown; cuerpo: unknown; para: unknown }): E {
    const de = limpio(x.de, 40), asunto = limpio(x.asunto, 70), cuerpo = limpio(x.cuerpo, 600);
    if (previo.fase !== "correos" || previo.extras.length >= 2 || !asunto || !cuerpo) return previo;
    const e = structuredClone(previo);
    e.extras.push({ id: `extra-${e.jornada}-${e.bitacora.length}-${e.extras.length}`, de: de || "Una persona invitada", asunto, cuerpo, para: LISTA_PUESTOS.includes(x.para as Puesto) ? x.para as Puesto : "prensa" });
    return e;
  }
  function cerrarExtra(e: E, id: string, nivel: Nivel): E {
    const c = e.extras.find((x) => x.id === id), [efecto, paso] = SI_CONVENCE[nivel];
    return c ? cerrar(e, { ...c, oficio: "Atender a un cliente" }, efecto as X, "Le contestaron en persona", paso) : e;
  }
  /** Cada sorpresa sale una sola vez por partida. */
  function lanzarSorpresa(e: E, id: string): E {
    const s = r.sorpresas.find((x) => x.id === id);
    if (!s || e.fase !== "correos" || e.bitacora.some((b) => b.id === s.id)) return e;
    return cerrar(e, { id: s.id, asunto: s.nombre, para: "operaciones", oficio: "Resolver imprevistos" }, s.efecto, "Sorpresa de quien guía", s.paso);
  }

  const aPrevia = (previo: E): E => previo.fase !== "correos" || previo.pendientes.length || previo.extras.length ? previo : { ...structuredClone(previo), fase: "previa" };
  const verCorte = (e: E): E => e.fase === "partido" ? { ...e, fase: "corte" } : e;
  function siguiente(previo: E): E {
    if (previo.fase !== "corte") return previo;
    const e = structuredClone(previo);
    if (e.jornada >= TANDAS) { e.fase = "final"; return e; }
    e.jornada++; e.fase = "correos"; e.corte = null;
    r.limpia?.(e);
    e.pendientes = correosDe(e);
    return e;
  }

  /** Partida guardada en el navegador: si no cuadra, se empieza de nuevo. */
  function leer(s: string | null): E | null {
    if (!s) return null;
    try {
      const e = JSON.parse(s) as E;
      const ok = e?.v === 1 && Number.isInteger(e.jornada) && e.jornada >= 1 && e.jornada <= TANDAS && FASES.includes(e.fase)
        && [e.caja, e.aficion, e.animo, e.confianza].every(Number.isFinite) && Array.isArray(e.pendientes) && e.pendientes.every((id) => correo(id)) && Array.isArray(e.extras) && Array.isArray(e.bitacora) && !!e.club?.nombre && (r.sano?.(e) ?? true);
      return ok ? e : null;
    } catch { return null; }
  }

  return { nueva, correo, correosDe, elegir, contestar, agregarExtra, cerrarExtra, sorpresas: r.sorpresas, lanzarSorpresa, aPrevia, verCorte, siguiente, leer } satisfies Motor<E>;
}
