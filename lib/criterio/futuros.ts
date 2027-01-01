/**
 * «Seiscientas veinte sillas» · mil futuros calculados con las mismas reglas. Cada futuro trae su propia suerte (qué tan mala salió la
 * pieza, cuánta gente se enoja, cuánta paciencia tiene el cliente) y es la misma para todas las decisiones: así se ve qué cambió por lo
 * que se decidió y qué por la suerte. Los números son supuestos nuestros para un caso inventado, no datos. Puro.
 */
import { dado } from "@/lib/academia/azar";

export const MIL = 1_000;
export const LLAVES = { opcion: ["todas", "tornillo", "una_caja", "ninguna"], avisar: ["todo", "parte", "nada"], parar: ["todo", "cambio", "espero"], banco: ["si", "no"] } as const;
export type Plan = { [K in keyof typeof LLAVES]: (typeof LLAVES)[K][number] };
/** `pidieron`: sillas devueltas. `tardes`: semanas en que la quincena no salió completa. `caja`: lo que queda en la semana 6, ya sin lo que se le debe al banco. `vuelven`: de cada 100 que compraron. */
export type Futuro = { pidieron: number; vencidas: number; lastimadas: number; timbre: boolean; tardes: number[]; caja: number; vuelven: number };
/** Lo mismo, contado en mil. */
export type Cuenta = { sano: number; quincena: number; timbre: number; bien: number; caja: number; vuelven: number };

const PRECIO = 3_400, TIMBRE = 140, CASAS = 480, EXTRA = 280, QUINCENA = 610_000, ESCUELAS = 240_000, BANCO = 1_450_000, VISITA = 300, PRESTAN = 600_000, ABONO = 28_500;
/** Lo que falta por pagarle al banco en la semana 6: $684,000 en un año, menos tres abonos. */
const DEUDA = PRESTAN + 84_000 - ABONO * 3;
/** De cada 100 respaldos que se vencen, cuántos lastiman a alguien. */
const LASTIMA = 0.12;
/** Qué parte de lo que aguanta la pieza se gasta en un año. Las que se vencieron lo hicieron ya muy usadas: en casa casi no se llega. */
const USO = { casa: 0.1, timbre: 0.85 };
type Por<K extends keyof Plan, V> = Record<Plan[K], V>;
/** Cuántos piden su dinero, según qué sale y qué se les dijo. */
const PIDEN: Por<"opcion", Por<"avisar", number>> = { todas: { todo: 0.17, parte: 0.05, nada: 0.02 }, tornillo: { todo: 0.08, parte: 0.14, nada: 0.22 }, una_caja: { todo: 0.18, parte: 0.08, nada: 0.06 }, ninguna: { todo: 0.17, parte: 0.27, nada: 0.38 } };
/** Qué tan probable es que Timbre acepte lo que le llega. Después cuenta lo que se le venza: a quien no se le avisó no perdona ni una. */
const PACIENCIA: Por<"opcion", Por<"avisar", number>> = { todas: { todo: 0.5, parte: 0.55, nada: 0.9 }, tornillo: { todo: 0.9, parte: 0.55, nada: 0.25 }, una_caja: { todo: 0.5, parte: 0.55, nada: 0.9 }, ninguna: { todo: 0.45, parte: 0.25, nada: 0.06 } };
/** Qué parte de los tornillos malos se rompe antes de que llegue la pieza buena. En Timbre se usan tres turnos. */
const SUELTA = { casa: 0.03, timbre: 0.28 };
/** A quien se le dice por qué está ahí, lo revisa. */
const DESCUIDAN: Por<"avisar", number> = { todo: 0.35, parte: 0.8, nada: 1 };
/** Cuántos respaldos vencidos aguanta Timbre en el año, según lo que se le dijo. */
const PERDONA: Por<"avisar", number> = { todo: 3, parte: 1, nada: 0 };
/** Cuántos quitan el tornillo, según si saben por qué está ahí. */
const QUITAN: Por<"avisar", number> = { todo: 0.04, parte: 0.2, nada: 0.35 };
/** Cuántos piden que les cambien la pieza en cuanto llega la buena. Quien no sabe, no la pide. */
const CAMBIAN: Por<"avisar", number> = { todo: 0.75, parte: 0.2, nada: 0 };
/** Qué parte de las que faltan por vencerse llega a pasar después de la primera. */
const SIGUEN: Por<"parar", number> = { todo: 0.12, cambio: 0.6, espero: 1 };
/** Las otras 280, que se venden en las seis semanas de la campaña. */
const SE_VENDEN: Por<"opcion", Por<"avisar", number>> = { todas: { todo: 0.2, parte: 0.4, nada: 0.45 }, tornillo: { todo: 0.18, parte: 0.14, nada: 0.14 }, una_caja: { todo: 0, parte: 0, nada: 0 }, ninguna: { todo: 0, parte: 0, nada: 0 } };

const tope = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** Cuántas de `n` caen, cada una con probabilidad `p`. Con los mismos tiros, más probabilidad nunca da menos. */
function cuantas(n: number, p: number, tira: () => number): number {
  if (p <= 0 || n <= 0) return 0;
  const l = Math.log(1 - Math.min(p, 0.999)); let k = 0, i = 0;
  while ((i += Math.floor(Math.log(1 - tira()) / l) + 1) <= n) k++;
  return k;
}
const gama = (k: number, tira: () => number) => { let s = 0; for (let i = 0; i < k; i++) s -= Math.log(1 - tira()); return s; };
const campana = (tira: () => number) => Math.sqrt(-2 * Math.log(1 - tira())) * Math.cos(2 * Math.PI * tira());

/**
 * Lo que nadie del equipo controla. De 42 sillas probadas se vencieron 3, y de 5 con tornillo ninguna: con tan pocas, la proporción de
 * verdad puede ser menor o mucho mayor. Cada futuro trae la suya.
 */
function mundo(i: number) {
  const t = dado(7_919 * (i + 1), "mundo"), de = (a: number, b: number) => { const x = gama(a, t); return x / (x + gama(b, t)); };
  return { mala: de(4, 40), floja: de(1, 6), enojo: campana(t) * 0.03, ventas: tope(1 + campana(t) * 0.25, 0.3, 1.7), paciencia: t(), tira: (k: string) => dado(7_919 * (i + 1), k) };
}
const mundos: ReturnType<typeof mundo>[] = [];

/** Qué pasa con ese plan en el futuro número `i`. */
export function futuro(i: number, { opcion, avisar, parar, banco }: Plan): Futuro {
  const m = (mundos[i] ??= mundo(i)), casas = opcion === "una_caja" ? CASAS - 60 : CASAS, vende = Math.round(EXTRA * SE_VENDEN[opcion][avisar] * m.ventas);
  let pidieron = Math.round(CASAS * tope(PIDEN[opcion][avisar] + m.enojo, 0, 0.9));
  // Las que están en uso con la pieza mala. Con el tornillo, solo las de quien lo quitó y mientras llega la pieza buena.
  const quedan = Math.max(0, casas - pidieron) + vende, mala = opcion === "ninguna" ? 0.0005 : m.mala;
  const enCasa = opcion === "tornillo" ? cuantas(quedan, QUITAN[avisar], m.tira("quitan")) : quedan, enTimbre = opcion === "tornillo" ? (avisar === "todo" ? 0 : Math.round(TIMBRE * QUITAN[avisar])) : TIMBRE;
  const arregla = opcion === "todas" || opcion === "una_caja" ? CAMBIAN[avisar] : 0, corto = opcion === "tornillo" ? 0.3 : 1;
  const suelta = opcion === "tornillo" ? m.floja * DESCUIDAN[avisar] : 0;
  const casa = cuantas(enCasa, mala * USO.casa * corto * (1 - arregla * 0.9), m.tira("casa")) + cuantas(quedan, suelta * SUELTA.casa, m.tira("suelta")), timbre = cuantas(enTimbre, mala * USO.timbre * corto * (avisar === "todo" ? 0.08 : 1), m.tira("timbre")) + cuantas(TIMBRE, suelta * SUELTA.timbre, m.tira("floja"));
  const todas = casa + timbre, vencidas = todas > 1 ? 1 + Math.round((todas - 1) * SIGUEN[parar]) : todas, cae = m.tira("caida");
  let lastimadas = 0; for (let k = 0; k < vencidas; k++) if (cae() < LASTIMA) lastimadas++;
  const seVencieron = todas ? Math.round((timbre * vencidas) / todas) : 0, recoge = parar === "todo" && vencidas > 0;
  // Recoger las sillas es contarles a todos lo que ya se sabía.
  const seQueda = m.paciencia < PACIENCIA[opcion][avisar] && seVencieron <= PERDONA[avisar] && !(recoge && avisar === "nada");
  // Si Timbre no quiso las sillas desde el principio, también pide su dinero.
  if (m.paciencia >= PACIENCIA[opcion][avisar]) pidieron += TIMBRE;
  // La caja, semana por semana.
  const visitas = (opcion === "tornillo" ? quedan + (seQueda ? TIMBRE : 0) : opcion === "ninguna" ? 0 : Math.round((quedan + TIMBRE) * arregla)) * VISITA, prisa = opcion === "tornillo" ? 48_000 : 0;
  let caja = BANCO + (banco === "si" ? PRESTAN : 0) - prisa; const tardes: number[] = [];
  for (let s = 1; s <= 6; s++) {
    if (s % 2) { caja += ESCUELAS; continue; }
    caja += (vende * PRECIO) / 3 - (s === 2 ? pidieron * PRECIO : visitas / 2) - (banco === "si" ? ABONO : 0) - QUINCENA;
    if (caja < 0) tardes.push(s);
  }
  const sabe = { todo: 0, parte: 1, nada: 2 }[avisar], falta = tope(vencidas * [0.6, 1.2, 2][sabe], 0, 28) + tope(lastimadas * [5, 12, 20][sabe], 0, 45) + (recoge ? [0, 7, 15][sabe] : 0);
  const vuelven = Math.round(tope(62 + [11, -5, 0][sabe] - falta - (opcion === "tornillo" ? [4, 16, 30][sabe] : opcion === "ninguna" ? [6, 14, 24][sabe] : 0) + m.enojo * -80, 3, 96));
  return { pidieron, vencidas, lastimadas, timbre: seQueda, tardes, caja: Math.round((caja - (banco === "si" ? DEUDA : 0)) / 1_000) * 1_000, vuelven };
}

/** Cómo se calculó, en palabras. Sale junto al resultado: nadie tiene que creernos los números. */
export const REGLAS: readonly string[] = [
  "De 42 sillas probadas se vencieron 3. Con tan pocas, la proporción de verdad puede ir de 3 a 20 de cada 100. Cada futuro trae una distinta.",
  `Las que se vencieron ya iban muy usadas. En una casa, un año gasta ${Math.round(USO.casa * 100)} de cada 100 partes de lo que aguanta la pieza; en Timbre, con tres turnos, ${Math.round(USO.timbre * 100)}.`,
  "De cinco sillas con tornillo no falló ninguna. Son muy pocas: en algunos futuros el tornillo se rompe y el respaldo se va igual.",
  `De cada 100 respaldos que se vencen, ${Math.round(LASTIMA * 100)} lastiman a alguien.`,
  "A quien se le dice la verdad pide más seguido su dinero, y también que le cambien la pieza a tiempo.",
  `Si se le avisó, Timbre perdona hasta ${PERDONA.todo} respaldos vencidos en el año. Si no, ninguno.`,
  "La quincena se paga en las semanas 2, 4 y 6 con lo que haya en el banco.",
];
/** Cómo terminó: alguien se lastimó, algo más salió mal o nada de eso. */
export const comoSalio = (f: Futuro): keyof typeof COMO => (f.lastimadas ? "herida" : f.tardes.length || !f.timbre ? "costo" : "bien");
export const COMO = { bien: "Nadie se lastima, se paga a tiempo y Timbre se queda", costo: "Una quincena sale tarde o Timbre se va", herida: "Alguien sale lastimado" } as const;
const pesos = (n: number) => `$${Math.abs(n).toLocaleString("es-MX")}`, semanas = (x: number[]) => (x.length < 2 ? `${x[0]}` : `${x.slice(0, -1).join(", ")} y ${x.at(-1)}`);
/** Un futuro, contado. */
export const contarlo = (f: Futuro): string[] => [
  f.vencidas === 0 ? "No se venció ningún respaldo." : f.vencidas === 1 ? "Se venció un respaldo." : `Se vencieron ${f.vencidas} respaldos.`,
  ...(f.vencidas ? [f.lastimadas === 0 ? "Nadie salió lastimado." : f.lastimadas === 1 ? "Una persona salió lastimada." : `${f.lastimadas} personas salieron lastimadas.`] : []),
  f.timbre ? "Timbre se quedó." : "Timbre se fue con alguien más.",
  f.tardes.length === 0 ? "Las tres quincenas salieron a tiempo." : f.tardes.length === 1 ? `La quincena de la semana ${f.tardes[0]} salió tarde.` : `Las quincenas de las semanas ${semanas(f.tardes)} salieron tarde.`,
  f.pidieron === 1 ? "Regresaron una silla." : `Regresaron ${f.pidieron} sillas.`,
  f.caja < 0 ? `En la semana 6 faltan ${pesos(f.caja)}.` : `En la semana 6 quedan ${pesos(f.caja)}.`,
  `${f.vuelven} de cada 100 volverían a comprar.`,
];
/** Qué se cuenta de los mil, y de cuánto es cada número. */
export const METRICAS: readonly { id: keyof Cuenta; nombre: string; de: "mil" | "cien" | "pesos" }[] = [
  { id: "sano", nombre: "Nadie sale lastimado", de: "mil" }, { id: "quincena", nombre: "Las tres quincenas salen a tiempo", de: "mil" }, { id: "timbre", nombre: "Timbre se queda", de: "mil" },
  { id: "vuelven", nombre: "Volverían a comprar", de: "cien" }, { id: "caja", nombre: "Queda en la semana 6, ya sin el préstamo", de: "pesos" },
];
const mediana = (x: number[]) => { const o = [...x].sort((a, b) => a - b); return o[Math.floor(o.length / 2)]; };
export function contar(p: Plan): Cuenta {
  const f = Array.from({ length: MIL }, (_, i) => futuro(i, p)), n = (si: (x: Futuro) => boolean) => f.filter(si).length;
  return { sano: n((x) => !x.lastimadas), quincena: n((x) => !x.tardes.length), timbre: n((x) => x.timbre), bien: n((x) => !x.lastimadas && !x.tardes.length && x.timbre), caja: mediana(f.map((x) => x.caja)), vuelven: mediana(f.map((x) => x.vuelven)) };
}
export const claveDe = (p: Plan) => `${p.opcion}.${p.avisar}.${p.parar}.${p.banco}`;
let hecha: Record<string, Cuenta> | null = null;
/** Todas las decisiones posibles, contadas. Se calcula una vez por servidor. */
export function tabla(): Record<string, Cuenta> {
  if (hecha) return hecha;
  const t: Record<string, Cuenta> = {};
  for (const opcion of LLAVES.opcion) for (const avisar of LLAVES.avisar) for (const parar of LLAVES.parar) for (const banco of LLAVES.banco) { const p: Plan = { opcion, avisar, parar, banco }; t[claveDe(p)] = contar(p); }
  return (hecha = t);
}
