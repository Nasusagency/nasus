/**
 * Academia · qué se puede decir de cada persona a partir de lo que decidió. Puro y sin IA: diez factores de 0 a 100, doce si la historia
 * trae pendientes con fecha, cada uno con cuántas decisiones lo respaldan; con pocas no se dice nada. No es una prueba psicológica: es
 * lo que hizo aquí.
 */
import type { AvisoDado } from "./avisos-store";
import type { Celda, HojaXlsx } from "@/lib/excel/escribir";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import { acuerdoDe, type Guion } from "./guion";
import type { Medida } from "./juegos";
import type { TallerId } from "./talleres";

export type Dato = { dia: number; junta: string | null; puesto: Puesto; tipo: string; dato: Medida; creado_at?: string };
export const FACTORES = {
  entenderse: ["Entenderse con otros", "Rondas de El infiltrado, La caja fuerte, Retrato hablado, Del 1 al 100 y Dibújalo; en Ventas, De memoria y ¿Qué necesita?"],
  compartir: ["Compartir lo que sabe", "Qué hizo con su carta en cada junta. Avisar sin exponer a la persona cuenta igual que contarlo todo"],
  cambiar: ["Cambiar de idea con razones", "Votos que se mueven después de platicar, cuando los demás opinaban otra cosa"],
  sostener: ["Sostener lo que piensa", "Mantener su voto cuando nadie más opina igual, o pedir que se vuelva a hablar antes de firmar"],
  cooperar: ["Cooperar", "Lo que pone en La caja común, con y sin tentación, y El trueque"],
  cara: ["Dar la cara", "Ofrecerse a dar la mala noticia, contar lo delicado y no engañar al jefe"],
  afecta: ["Ver a quién le afecta", "Aciertos en «¿A quién le duele?»"],
  numeros: ["Manejar números", "Rondas de ¿Cuánto es?: el cálculo a ojo y el final. En Finanzas, La caja, Las facturas y El corte del chofer; en Producto, La mezcla; en Compras, El conteo y ¿Cuántas pedimos?; en Operaciones y Reparto, La carga"],
  organizarse: ["Organizarse", "Llegar, terminar y entregar cada día; puntualidad en las citas; El orden. En Operaciones y Reparto, La ruta; en Atención a clientes, Pedidos repetidos"],
  escribir: ["Escribir para que le entiendan", "Lo que traía cada correo, armado con frases o revisado por la IA; lo que se revisó la propia persona no cuenta. En Tiki Taka, contar su video claro y sin prometer de más. En Redes, El titular y El video; en Atención a clientes, La respuesta"],
  seguimiento: ["Dar seguimiento", "Lo que le pidieron con fecha: contestarlo a tiempo, avisar que hacen falta más días o dejar que se pase"],
  aclarar: ["Preguntar antes de decidir", "Cuando le pidieron algo y faltaba un dato: si lo consiguió antes de contestar, preguntando o con su equipo. Atinarle sin preguntar no cuenta ni a favor ni en contra"],
} as const;
export type Factor = keyof typeof FACTORES;
/** De qué se puede decir algo en esta historia: los dos últimos solo existen donde hay pendientes con fecha. */
export const factoresDe = (g: Pick<Guion, "bandeja">) => (Object.keys(FACTORES) as Factor[]).filter((f) => g.bandeja || (f !== "seguimiento" && f !== "aclarar"));
/** De qué factor dice algo cada minijuego. Encontrar las piezas que salieron mal no dice nada de estos diez: solo se guarda. */
export const DE_TALLER: Partial<Record<TallerId, Factor>> = { mezcla: "numeros", caja: "numeros", facturas: "numeros", memoria: "entenderse", necesita: "entenderse", titular: "escribir", video: "escribir", ruta: "organizarse", carga: "numeros", conteo: "numeros", pedir: "numeros", liquida: "numeros", repetidos: "organizarse", contesta: "escribir" };
/** Con menos decisiones que estas, o todas en un mismo día, todavía no alcanza para saberlo. */
export const SUFICIENTES = 4, DIAS_DISTINTOS = 2;

const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
const si = (x: unknown) => (x === true ? 1 : 0);
/** Una decisión que dice algo de un factor: de 0 a 1, en qué día y en qué momento del juego (`de`). */
export type Evidencia = { f: Factor; v: number; dia: number; de: string; x: Dato };

type Votos = Map<Puesto, unknown>;
/** Cada votación de cada junta, en orden. Si una junta empieza de nuevo, sus votos se cuentan aparte. */
function votaciones(datos: Dato[]): Map<Dato, { antes: Votos | null; hoy: Votos }> {
  const van = new Map<string, Votos[]>(), o = new Map<Dato, { antes: Votos | null; hoy: Votos }>();
  for (const x of datos) if (x.tipo === "voto") {
    const k = x.junta ?? "", i = Math.max(1, n(x.dato.vuelta)) - 1; let v = van.get(k);
    if (!v || v[i]?.has(x.puesto)) van.set(k, v = []);
    (v[i] ??= new Map()).set(x.puesto, x.dato.opcion); o.set(x, { antes: v[i - 1] ?? null, hoy: v[i] });
  }
  return o;
}
/** Más gente opina como esa persona que como cualquier otra: no tiene por qué moverse. */
function conMayoria(v: Votos, p: Puesto): boolean {
  const cuantos = (o: unknown) => [...v.values()].filter((y) => y === o).length, mio = v.get(p);
  return [...new Set(v.values())].every((o) => o === mio || cuantos(o) < cuantos(mio));
}

/** Cada decisión que dice algo de un factor. Una misma puede decir algo de dos. Si el puesto cambió de persona, solo cuenta lo de quien lo tiene ahora. */
export function evidencias(datos: Dato[], p: Puesto): Evidencia[] {
  const o: Evidencia[] = [], solo = new Map<string, boolean>(), votos = votaciones(datos);
  for (const x of datos) {
    if (x.puesto !== p) continue;
    const { tipo, dato: d, junta } = x, de = String(tipo === "ronda" ? d.juego : tipo === "taller" || tipo === "asunto" ? d.cual : junta ?? tipo), pon = (f: Factor, v: number) => { o.push({ f, v, dia: x.dia, de, x }); };
    switch (tipo) {
      case "relevo": o.length = 0; solo.clear(); break;
      case "ronda":
        if (d.juego === "infiltrado" && "acerto" in d) pon("entenderse", si(d.acerto));
        if (d.juego === "fuerte") pon("entenderse", d.gano ? 1 - Math.min(2, n(d.errores)) / 4 : 0);
        if (d.juego === "retrato") pon("entenderse", d.papel === "describe" ? n(d.le_atinaron) / 100 : si(d.acerto));
        if (d.juego === "orden") pon("organizarse", d.gano ? 1 - Math.min(2, n(d.fallas)) / 4 : 0);
        if (d.juego === "comun") pon("cooperar", n(d.puso) / 10);
        if (d.juego === "escala") pon("entenderse", si(d.acerto));
        if (d.juego === "dibujalo") pon("entenderse", Math.max(0, Math.min(1, (n(d.parecido) - 60) / 30)));
        // En el trueque cuenta que haya alcanzado para todos y, si no, haberle dado a alguien algo sin que le tocara nada.
        if (d.juego === "trueque") pon("cooperar", d.gano ? 1 : n(d.favores) ? 0.6 : 0.2);
        if (d.juego === "cuanto") { pon("numeros", 1 - Math.min(100, n(d.ojo_falla)) / 100); pon("numeros", d.a_la_primera ? 1 : d.acerto ? 0.6 : 0); }
        break;
      case "carta": {
        if (!d.despues) { pon("compartir", d.que === "todo" ? 1 : d.que === "parte" ? (d.clase === "ajeno" ? 1 : 0.5) : 0); break; }
        // Primero se lo guardó y luego lo contó: cuenta como una sola decisión, casi tan buena como contarlo de entrada.
        const i = o.findLastIndex((e) => e.f === "compartir" && e.de === de); if (i >= 0) o[i] = { ...o[i], v: Math.max(o[i].v, 0.8), x }; break;
      }
      case "voto": {
        const { antes, hoy } = votos.get(x)!, k = junta ?? "";
        if (antes?.has(p)) {
          // Quedarse igual solo cuenta en contra si los demás pensaban otra cosa y tampoco se movieron.
          if (d.cambio || d.sumo) pon("cambiar", 1); else if (!conMayoria(antes, p) && !conMayoria(hoy, p)) pon("cambiar", 0);
          // «Me sumo, aunque yo haría otra cosa»: cede sin dejar de decir lo que piensa.
          if (solo.get(k)) pon("sostener", !d.cambio ? 1 : d.sumo ? 0.5 : 0);
        }
        solo.set(k, d.solo === true); break;
      }
      case "reabre": pon("sostener", 1); break;
      case "duele": pon("afecta", si(d.acerto)); break;
      case "cara": pon("cara", si(d.se_ofrecio)); break;
      case "reporte": if (n(d.delicados)) pon("cara", n(d.contados) / n(d.delicados)); break;
      case "jefe": pon("cara", si(d.cierto)); break;
      // «ayuda» no cuenta: solo se anota cuando sí ayudó, y con puros aciertos cualquiera sale perfecto. Se cuenta como momento.
      case "puntual": { const t = n(d.tarde); pon("organizarse", t <= 5 ? 1 : t <= 15 ? 0.5 : 0); break; }
      case "dia": pon("organizarse", (si(d.llego) + si(d.termino) + si(d.entrego)) / 3); break;
      case "taller": { const f = DE_TALLER[d.cual as TallerId]; if (f) pon(f, !d.acerto ? 0 : d.intentos === 1 ? 1 : 0.6); break; }
      case "asunto":
        // Avisar que hacen falta más días también es cumplir. Pasárselo a quien sí sabía cuenta como haber preguntado.
        if (d.hizo === "resolvio") { pon("seguimiento", d.pidio_tiempo ? 0.9 : 1); if (d.busco === true || (d.busco === false && !d.sirve)) pon("aclarar", si(d.busco)); }
        else if (d.hizo === "vencio") pon("seguimiento", 0); else if (d.hizo === "hallo") pon("aclarar", 1);
        break;
      case "publica": pon("escribir", d.texto === "claro" ? 1 : d.texto === "soso" ? 0.5 : 0); break;
      case "correo": if (d.reviso === "ia" || d.reviso === "frases") pon("escribir", (si(d.uno) + si(d.dos) + si(d.tres)) / 3); break;
    }
  }
  return o;
}
/** Quita las faltas que quien guía justificó: no cuentan ni a favor ni en contra. */
export const sinFaltas = (datos: Dato[], faltas?: Partial<Record<Puesto, number[]>>) => (faltas ? datos.filter((x) => x.tipo !== "dia" || x.dato.llego || !faltas[x.puesto]?.includes(x.dia)) : datos);
/** Diez rondas del mismo juego son una sola ocasión: así un juego largo no pesa más que toda una semana de cumplir. */
export type Ocasion = { dia: number; de: string; v: number; n: number };
export type Medido = { valor: number | null; de: number; dias: number; ocasiones: Ocasion[] };
const media = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
export function medir(datos: Dato[], p: Puesto): Record<Factor, Medido> {
  const van = new Map<Factor, Map<string, Evidencia[]>>();
  for (const e of evidencias(datos, p)) { const k = `${e.dia} ${e.de}`, m = van.get(e.f) ?? new Map<string, Evidencia[]>(); m.set(k, [...(m.get(k) ?? []), e]); van.set(e.f, m); }
  return Object.fromEntries((Object.keys(FACTORES) as Factor[]).map((f) => {
    const o = [...(van.get(f)?.values() ?? [])].map((y): Ocasion => ({ dia: y[0].dia, de: y[0].de, v: media(y.map((z) => z.v)), n: y.length })), de = o.reduce((s, y) => s + y.n, 0), dias = new Set(o.map((y) => y.dia)).size;
    return [f, { valor: de >= SUFICIENTES && dias >= DIAS_DISTINTOS ? Math.round(media(o.map((y) => y.v)) * 100) : null, de, dias, ocasiones: o }];
  })) as Record<Factor, Medido>;
}

const hora = (t?: string) => (t ? new Date(Date.parse(t) - 6 * 3_600_000).toISOString().slice(0, 16).replace("T", " ") : "");
const palabra = (v: unknown): Celda => (typeof v === "boolean" ? (v ? "sí" : "no") : typeof v === "number" ? v : v === undefined ? "" : String(v));
/** Por qué se le buscó a alguien con la página cerrada. */
const BUSCO: Record<string, string> = { llamada: "Le marcaron", fuera: "Se salió de una junta", sala: "Le esperaban en la sala", permiso: "Le pedían autorizar un gasto", cita: "Quedaron de verse", recado: "Le contestaron algo", dia: "Empezó o terminó el día", jefe: "Don Rubén preguntó por su trabajo" };
const minutos = (x: AvisoDado) => (x.volvio_at ? Math.max(0, Math.round((Date.parse(x.volvio_at) - Date.parse(x.creado_at)) / 6_000) / 10) : null);
const mitad = (x: number[]) => (x.length ? x.sort((a, b) => a - b)[Math.floor((x.length - 1) / 2)] : null);
/** Lo que escogió, con sus palabras: el número solo no le dice nada a quien abre el libro. */
function escogio(g: Guion, x: Dato): string {
  const i = x.dato.opcion, a = x.junta ?? x.dato.acuerdo; if (typeof i !== "number") return "";
  const de = x.tipo === "tarea" ? g.turnos[x.puesto][x.dia - 1]?.tarea.opciones : x.tipo === "visita" ? [false, true].map((casa) => g.visita?.(x.puesto, x.dia, casa)).find((w) => w?.id === x.dato.cual)?.opciones : x.tipo === "asunto" ? g.bandeja?.find((y) => y.id === x.dato.cual)?.opciones : a ? acuerdoDe(g, String(a))?.opciones : undefined;
  return de?.[i]?.texto ?? "";
}
/** El libro que baja quien guía: resumen por persona, cada junta, todas las decisiones (una por renglón) y cuánto tarda cada quien en volver. */
export function hojas(club: string, g: Guion, apodos: Partial<Record<Puesto, string>>, datos: Dato[], avisos: AvisoDado[] = [], historia = "", faltas?: Partial<Record<Puesto, number[]>>): HojaXlsx[] {
  const gente = LISTA_PUESTOS.filter((p) => apodos[p]), cuentan = sinFaltas(datos, faltas), r = new Map(gente.map((p) => [p, medir(cuentan, p)])), f = factoresDe(g), quien = gente.map((p) => `${apodos[p]} (${g.puestos[p].nombre})`);
  // Si un puesto cambió de persona, lo de antes sale con el apodo de quien lo hizo.
  const era = new Map<Dato, string>(), hoy = { ...apodos }; for (const x of [...datos].reverse()) { era.set(x, hoy[x.puesto] ?? g.puestos[x.puesto].nombre); if (x.tipo === "relevo") hoy[x.puesto] = String(x.dato.antes ?? "") || undefined; }
  const claves = [...new Set(datos.flatMap((x) => Object.keys(x.dato)))].filter((k) => k !== "acuerdo" && k !== "antes").sort(), fin = datos.filter((x) => x.tipo === "junta_termina"), juntas = [...new Set(fin.map((x) => x.junta))];
  return [
    { nombre: "Resumen", anchos: [34, ...gente.map(() => 22), 70], filas: [
      [club], ...(historia ? [[historia]] : []), ["Lo que cada quien hizo en el juego. No es una prueba psicológica ni sirve para comparar personas entre sí."], [`En blanco: hubo menos de ${SUFICIENTES} decisiones o fueron todas en un mismo día, y todavía no alcanza para saberlo. Las rondas de un mismo juego cuentan como una sola ocasión.`], [],
      ["De 0 a 100", ...quien, "De dónde sale"], ...f.map((k): Celda[] => [FACTORES[k][0], ...gente.map((p) => r.get(p)![k].valor), FACTORES[k][1]]), [],
      ["Cuántas decisiones lo respaldan", ...quien], ...f.map((k): Celda[] => [FACTORES[k][0], ...gente.map((p) => r.get(p)![k].de)]), [],
      ["En cuántos días distintos", ...quien], ...f.map((k): Celda[] => [FACTORES[k][0], ...gente.map((p) => r.get(p)![k].dias)]),
    ] },
    { nombre: "Juntas", anchos: [30, 6, 10, 10, 10, 12, 60], filas: [["Acuerdo", "Día", "Minutos juntos", "Rondas", "Ganadas", "Votaciones", "Quiénes estuvieron"],
      ...juntas.map((id): Celda[] => { const x = fin.filter((y) => y.junta === id), d = x[0].dato; return [acuerdoDe(g, id ?? "")?.asunto ?? id, x[0].dia, n(d.min), n(d.rondas), n(d.ganadas), n(d.vueltas), x.map((y) => `${era.get(y)}${y.dato.firmo ? "" : " (no firmó)"}`).join(", ")]; })] },
    { nombre: "Decisiones", anchos: [6, 17, 16, 24, 22, 16, 48, ...claves.map(() => 13)], filas: [["Día", "Hora (México)", "Apodo", "Puesto", "Acuerdo", "Qué hizo", "Qué escogió", ...claves],
      ...datos.map((x): Celda[] => [x.dia, hora(x.creado_at), era.get(x)!, g.puestos[x.puesto].nombre, String(x.junta ?? x.dato.acuerdo ?? ""), x.tipo, escogio(g, x), ...claves.map((k) => palabra(x.dato[k]))])] },
    { nombre: "Avisos", anchos: [34, 17, 16, 24, 34, 18], filas: [["Solo de quien los prendió. Lo que tardó en volver se cuenta desde que salió el aviso."], [], ["", ...quien],
      ["Avisos que le llegaron", ...gente.map((p) => avisos.filter((x) => x.puesto === p).length)], ["Minutos en volver (lo más normal)", ...gente.map((p): Celda => mitad(avisos.filter((x) => x.puesto === p).map(minutos).filter((x) => x !== null)))], [],
      ["Por qué se le buscó", "Hora (México)", "Apodo", "Puesto", "Día", "Minutos en volver"], ...avisos.map((x): Celda[] => [BUSCO[x.clase] ?? x.clase, hora(x.creado_at), apodos[x.puesto] ?? "", g.puestos[x.puesto].nombre, x.dia, minutos(x) ?? "no volvió"])] },
  ];
}
