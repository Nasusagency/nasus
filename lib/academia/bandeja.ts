/**
 * Academia · los pendientes: lo que la gente de afuera y del equipo le pide a cada puesto, con fecha. Reglas puras y sin IA. Casi nadie
 * dice todo a la primera: o se le pregunta a quien lo pidió (contesta al día siguiente) o lo sabe otra persona del equipo, y hay que
 * pasárselo o ir a hablar con ella. Trae qué respuesta sirve y lo que sabe cada quien: solo lo usa el servidor. `verPendientes` es lo
 * único que sale de aquí hacia un celular.
 */
import { dado, revuelve } from "./azar";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import type { Efecto } from "./guion";
import type { Medida } from "./juegos";

export type Salida = { texto: string; horas: number; efecto: Efecto; paso: string };
export type Asunto = {
  id: string;
  /** A quién se lo piden, qué día llega y qué día vence. */
  p: Puesto; dia: number; vence: number;
  de: string; asunto: string; dice: string;
  /** Lo que cualquiera puede ver por su cuenta, sin preguntar. */
  ves?: string;
  /** Lo que se le olvidó decir: cómo se lo preguntan y qué contesta. */
  falta?: { pregunta: string; dice: string };
  /** Otro puesto sabe lo que hace falta: se lo contó `de` el mismo día (le llega con sus mensajes). */
  toca?: { p: Puesto; de: string; sabe: string };
  /** Escritas en orden: la que le sirve, la de en medio y la que sale mal. En la partida van revueltas. */
  opciones: readonly [Salida, Salida, Salida];
  /** Cuál le sirve de verdad a quien lo pidió. */
  sirve: 0 | 1 | 2;
  /** Qué pasa si se le pasa la fecha. Se cuenta en la noche y sin decir quién. */
  tarde: { efecto: Efecto; paso: string };
};
/** Cómo va un pendiente en la partida. */
export type Lleva = {
  /** Quién lo trae, desde qué día, y para cuándo quedó. `antes`: quién lo soltó al último. */
  de: Puesto; desde: number; vence: number; antes?: Puesto;
  /** Qué día preguntó: le contestan al siguiente. */
  pregunto?: number;
  /** Ya pidió más tiempo. */
  mas?: true;
  /** Ya tiene lo que sabía otra persona. Si ese puesto no lo ocupa nadie, lo averiguó el becario. */
  sabe?: "equipo" | "becario";
  /** Cómo acabó y qué día. `opcion` en null: se pasó la fecha. */
  fin?: { dia: number; opcion: number | null; paso: string };
};
/** Lo que se necesita de la partida. */
type Mesa = { dia: number; asuntos?: Record<string, Lleva>; jugadores: Partial<Record<Puesto, { apodo: string; lugar: string | null; horas: number }>> };
/** `tomar`: quien lo pasó lo pide de vuelta (la otra persona no vino, o mejor lo resuelve aquí). */
export type Hace = "resolver" | "preguntar" | "mas" | "pasar" | "regresar" | "tomar";
export type Mueve = { id: unknown; hace: unknown; i?: unknown; a_quien?: unknown };
/** Qué tiene que hacer la partida después de mover un pendiente. */
export type Movio = { horas?: number; efecto?: Efecto; hecho?: string; anota: [Puesto, Medida][]; avisa?: [a: Puesto, texto: string] };

/** Cuántos días más da quien lo pidió, una sola vez. */
export const DA = 2;
const SIN_MAS = "No, eso es todo.", NO_SE = "Yo no sé. Alguien de ustedes ha de saber.", PREGUNTA = "¿Hay algo más que deba saber?";

/** En cada partida las respuestas salen en otro lugar: el orden no delata cuál sirve. */
export function asuntoRevuelto(semilla: number, a: Omit<Asunto, "sirve">): Asunto {
  const o = revuelve(dado(semilla, `pendiente ${a.id}`), [0, 1, 2] as const), [x, y, z] = o.map((k) => a.opciones[k]);
  return { ...a, opciones: [x, y, z], sirve: o.indexOf(0) as 0 | 1 | 2 };
}
/** Lo que llega hoy. A un puesto que nadie ocupa no le llega nada: eso lo contesta el becario. Llamarla otra vez no repite nada. */
export function llegan(e: Mesa, lista: readonly Asunto[] = []) {
  for (const a of lista) if (a.dia === e.dia && e.jugadores[a.p] && !e.asuntos?.[a.id]) (e.asuntos ??= {})[a.id] = { de: a.p, desde: a.dia, vence: a.vence, ...(a.toca && !e.jugadores[a.toca.p] ? { sabe: "becario" } : {}) };
}
/** Para cuándo queda si se le piden más días. Igual que antes: ya no se puede. */
const hasta = (s: Lleva, dias: number) => (s.mas ? s.vence : Math.min(s.vence + DA, dias));
/** ¿Consiguió lo que faltaba antes de decidir? Null si no faltaba nada, si ya lo sabía o si se lo averiguó el becario. */
function busco(a: Asunto, s: Lleva, p: Puesto, hoy: number): boolean | null {
  if (a.falta) return s.pregunto !== undefined && s.pregunto < hoy;
  return a.toca && a.toca.p !== p && s.sabe !== "becario" ? s.sabe === "equipo" : null;
}
/** Una persona hace algo con uno de sus pendientes. Cambia `e.asuntos`; lo demás lo aplica la partida. */
export function mueve(e: Mesa, lista: readonly Asunto[], dias: number, p: Puesto, x: Mueve): Movio | { error: string } {
  const a = lista.find((y) => y.id === x.id), s = a && e.asuntos?.[a.id], yo = e.jugadores[p]; if (!a || !s || s.fin || !yo) return { error: "Ese pendiente ya se cerró." };
  const hizo = (que: string, y: Medida = {}): [Puesto, Medida] => [p, { cual: a.id, hizo: que, ...y }];
  if (x.hace === "tomar") {
    if (a.p !== p || s.de === p) return { error: "Ese pendiente no se puede pedir." };
    const q = s.de; Object.assign(s, { de: p, desde: e.dia }); delete s.antes; return { anota: [hizo("tomo")], avisa: [q, `Ya me quedo yo con «${a.asunto}». Gracias.`] };
  }
  if (s.de !== p) return { error: "Ese pendiente ya no es tuyo." };
  switch (x.hace) {
    case "preguntar": if (s.pregunto !== undefined) return { error: "Ya le preguntaste." }; if (hasta(s, dias) <= e.dia) return { error: "Vence hoy: ya no da tiempo de que te conteste." }; s.pregunto = e.dia; return { anota: [hizo("pregunto")] };
    case "mas": {
      const n = hasta(s, dias); if (n <= s.vence) return { error: s.mas ? "Ya te dio más tiempo una vez." : "Ya no quedan más días." };
      s.vence = n; s.mas = true; return { anota: [hizo("pidio_tiempo")] };
    }
    case "pasar": {
      const q = x.a_quien as Puesto; if (!LISTA_PUESTOS.includes(q) || q === p || !e.jugadores[q]) return { error: "Elige a quién se lo pasas." };
      if (s.vence <= e.dia) return { error: "Vence hoy: ya no da tiempo de pasarlo." };
      Object.assign(s, { de: q, desde: e.dia, antes: p }); return { anota: [hizo("paso", { a: q })], avisa: [q, `Te pasé un pendiente: «${a.asunto}».`] };
    }
    case "regresar": {
      if (a.p === p) return { error: "Ese pendiente es tuyo." }; const sabia = a.toca?.p === p; if (sabia) s.sabe = "equipo";
      Object.assign(s, { de: a.p, desde: e.dia, antes: p }); return { anota: [hizo("regreso", { sabia })], avisa: [a.p, sabia ? `Te regresé «${a.asunto}», con lo que sé.` : `Te regresé «${a.asunto}»: de eso no sé nada.`] };
    }
    case "resolver": {
      const i = x.i; if (i !== 0 && i !== 1 && i !== 2) return { error: "Escoge una respuesta." };
      const o = a.opciones[i], b = busco(a, s, p, e.dia); if (yo.horas < o.horas) return { error: `Eso toma ${o.horas === 1 ? "una hora" : `${o.horas} horas`} y te quedan ${yo.horas}.` };
      s.fin = { dia: e.dia, opcion: i, paso: o.paso };
      // Lo resolvió quien sí sabía: a quien se lo pasó le cuenta haberlo buscado.
      const hallo: [Puesto, Medida][] = a.p !== p && a.toca?.p === p ? [[a.p, { cual: a.id, hizo: "hallo", busco: true }]] : [];
      return { horas: o.horas, efecto: o.efecto, hecho: `Pendiente: ${a.asunto}`, anota: [hizo("resolvio", { opcion: i, horas: o.horas, sirve: i === a.sirve, pidio_tiempo: !!s.mas, ...(b === null ? {} : { busco: b }) }), ...hallo] };
    }
    default: return { error: "No se entendió." };
  }
}
/** Al cerrar el día, lo que venció hoy. Si quien lo traía no vino, contesta el becario y no le cuenta a nadie. */
export function vencidos(e: Mesa, lista: readonly Asunto[]): { efecto: Efecto; paso: string; de: Puesto; anota: Medida }[] {
  return lista.flatMap((a) => {
    const s = e.asuntos?.[a.id]; if (!s || s.fin || s.vence > e.dia) return [];
    if (!e.jugadores[s.de]?.lugar) { s.fin = { dia: e.dia, opcion: null, paso: "No llegaste. Le contestó el becario." }; return []; }
    s.fin = { dia: e.dia, opcion: null, paso: a.tarde.paso };
    // Si se lo soltaron el mismo día que vencía, no le tocaba a quien lo recibió.
    return [{ ...a.tarde, de: s.antes && s.desde >= s.vence ? s.antes : s.de, anota: { cual: a.id, hizo: "vencio", pidio_tiempo: !!s.mas } }];
  });
}

/** Los pendientes como los ve una persona: los que trae, los que pasó y los que cerró hoy. Nunca dice si falta algo ni quién lo sabe. */
export function verPendientes(e: Mesa, lista: readonly Asunto[], dias: number, p: Puesto, nombre: (q: Puesto) => string) {
  return lista.flatMap((a) => {
    const s = e.asuntos?.[a.id], mio = s?.de === p; if (!s || (!mio && a.p !== p) || (s.fin && s.fin.dia !== e.dia)) return [];
    const quien = a.toca && (a.toca.p === p ? "" : s.sabe === "equipo" ? nombre(a.toca.p) : s.sabe ? "El becario" : null);
    return [{
      id: a.id, de: a.de, asunto: a.asunto, dice: a.dice, ves: a.ves ?? null, vence: s.vence,
      /** A quién se lo pasó, o quién se lo pasó a esta persona. */
      con: mio ? null : nombre(s.de), te: mio && a.p !== p ? nombre(a.p) : null,
      pregunta: s.pregunto === undefined ? null : { dice: a.falta?.pregunta ?? PREGUNTA, contesta: s.pregunto < e.dia ? a.falta?.dice ?? (a.toca ? NO_SE : SIN_MAS) : null },
      /** Lo que hacía falta saber, si ya lo tiene, y quién lo sabía. Vacío: esta misma persona. */
      sabes: mio && typeof quien === "string" ? { quien, de: a.toca!.de, dice: a.toca!.sabe } : null,
      puede: { preguntar: s.pregunto === undefined && hasta(s, dias) > e.dia, mas: hasta(s, dias) > s.vence, pasar: s.vence > e.dia, regresar: mio && a.p !== p },
      opciones: mio && !s.fin ? a.opciones.map((o, i) => ({ i, texto: o.texto, horas: o.horas })) : [],
      fin: s.fin ? { texto: s.fin.opcion === null ? null : a.opciones[s.fin.opcion].texto, paso: s.fin.paso } : null,
    }];
  }).sort((x, y) => +!!x.con - +!!y.con || x.vence - y.vence);
}
export type Pendiente = ReturnType<typeof verPendientes>[number];
