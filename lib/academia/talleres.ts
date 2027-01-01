/**
 * Academia · los talleres: el minijuego de cada puesto, tres rondas al día y sin nadie más. Llenan el rato entre juntas y ayudan de verdad:
 * cada ronda bien hecha son piezas para el pedido. Puro y sin IA. Cada ronda sale de la semilla, así que no se guarda: se vuelve a armar.
 * `datos` es lo único que sale del servidor y nunca trae la respuesta. Los textos con respuestas viven en `talleres-textos.ts`.
 */
import { dado, elige, revuelve } from "./azar";
import { LADO_DIBUJO, producto } from "./dibujos";
import type { Mundo } from "./empresa-mundo";
import type { Puesto } from "./futbol";
import type { Efecto } from "./guion";
import { DISTRAE, MEZCLAS, NECESITA, NOMBRES, PARADAS, PROVEEDORES, SALUDOS, TITULOS, VIDEO } from "./talleres-textos";

/** Los de una empresa que hace lo que vende. */
type DeEmpresa = "calidad" | "mezcla" | "caja" | "facturas" | "memoria" | "necesita" | "titular" | "video" | "ruta" | "carga";
/** Los de una que lo compra y lo reparte (`distribuidora-talleres.ts`). La mitad son los mismos, con otros textos. */
export type DeDistribuidora = "conteo" | "pedir" | "facturas" | "liquida" | "memoria" | "necesita" | "repetidos" | "contesta" | "ruta" | "carga";
export type TallerId = DeEmpresa | DeDistribuidora;
export const NOMBRE_TALLER: Record<TallerId, string> = {
  calidad: "Control de calidad", mezcla: "La mezcla", caja: "La caja", facturas: "Las facturas", memoria: "De memoria", necesita: "¿Qué necesita?", titular: "El titular", video: "El video", ruta: "La ruta", carga: "La carga",
  conteo: "El conteo", pedir: "¿Cuántas pedimos?", liquida: "El corte del chofer", repetidos: "Pedidos repetidos", contesta: "La respuesta",
};
export type Parada = { x: number; y: number; de: string; primero?: true };
export type Factura = { de: string; folio: string; lineas: { que: string; n: number; precio: number; da: number }[]; total: number };
export type Datos =
  | { t: "calidad"; buena: string[]; piezas: string[][] }
  | { t: "mezcla"; cosas: string; base: number; /** Cuántas hay que hacer. Null: es lo que hay que averiguar. */ hacer: number | null; partes: { que: string; lleva: number; hay: number | null }[] }
  | { t: "caja"; cuenta: { que: string; precio: number }[]; da: number[]; hay: number[] }
  | { t: "facturas"; facturas: Factura[]; acordado: { que: string; precio: number } | null; pagadas: string[] }
  | { t: "memoria"; de: string; /** Lo que dice el cliente; se deja de ver cuando empieza a llenar la nota. */ dice: string | null; campos: { de: string; opciones: string[] }[] | null }
  | { t: "escoge"; de: string; dice: string; sabes: string | null; opciones: string[] }
  | { t: "video"; caben: number; partes: { de: string; opciones: { texto: string; seg: number }[] }[] }
  | { t: "ruta"; ancho: number; alto: number; taller: [x: number, y: number]; paradas: Parada[]; /** Quién maneja, y a dónde regresa: «al taller». */ quien: string; regresa: string }
  | { t: "carga"; caben: number; cajas: { mide: number; para: string; hoy: boolean }[] }
  | { t: "conteo"; filas: { donde: string; que: string; /** Cuántas piezas trae cada caja. */ trae: number; cajas: number; sueltas: number; sistema: number }[] }
  | { t: "pedir"; que: string; lineas: { de: string; n: string }[]; /** La fábrica solo vende de diez en diez. */ decenas: boolean }
  | { t: "liquida"; chofer: string; notas: { de: string; total: number; como: string }[]; gastos: { que: string; monto: number }[] }
  | { t: "repetidos"; pedidos: { hora: string; por: string; de: string; pide: string }[] };
/** Null: lo que mandó no se puede leer y no cuenta como intento. */
export type Puzle = { datos: Datos; revisa: (r: unknown) => { bien: boolean; pista: string } | null; porque: string };

export const RONDAS = 3;
/** Lo que cuesta sentarse a hacerlo, en horas del juego. */
export const HORAS_TALLER = 2;
export type Sem = 1 | 2 | 3;
const semana = (dia: number) => Math.min(3, Math.ceil(dia / 5)) as Sem;

export const entre = (az: () => number, a: number, b: number) => a + Math.floor(az() * (b - a + 1));
export const entero = (x: unknown, n: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < n;
const lista = (x: unknown, largo: number, n: number): x is number[] => Array.isArray(x) && x.length === largo && x.every((y) => entero(y, n));
export const conjunto = (x: unknown, n: number): x is number[] => Array.isArray(x) && x.length <= n && new Set(x).size === x.length && x.every((y) => entero(y, n));
export const total = (x: readonly number[]) => x.reduce((s, v) => s + v, 0);
export const cuantas = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios.replace("#", String(n)));
/** Las tres opciones revueltas y en qué lugar quedó la primera, que es la buena. */
export const revueltas = (az: () => number, x: readonly string[]) => { const o = revuelve(az, x.map((_, i) => i)); return { opciones: o.map((i) => x[i]), buena: o.indexOf(0) }; };

export type Arma<M = Mundo> = (x: M, az: () => number, sem: Sem, /** Cuál toca de un montón que no se repite en toda la partida. */ toca: (n: number, clave: string) => number, ronda: number) => Puzle;

// ── Producto ────────────────────────────────────────────────────────────────
/** Doce piezas y unas cuantas salieron mal. Cada semana el defecto es más chiquito. */
const calidad: Arma = (x, az, sem) => {
  const buena = [...producto(x.dibujo)], L = LADO_DIBUJO, malas = sem === 1 ? 2 + entre(az, 0, 1) : sem === 2 ? 3 : 4;
  // Se daña donde sí se nota: un cuadrito pintado y rodeado de pintura.
  const pinta = (y: number, i: number) => (buena[y]?.[i] ?? ".") !== ".", dentro = Array.from({ length: L * L }, (_, k) => [Math.floor(k / L), k % L] as const).filter(([y, i]) => pinta(y, i) && pinta(y, i + 1) && pinta(y + 1, i) && pinta(y + 1, i + 1));
  const cambia = (de: string[], ys: readonly (readonly [number, number, string])[]) => { const m = de.map((r) => [...r]); for (const [y, i, c] of ys) if (m[y]?.[i] !== undefined) m[y][i] = c; return m.map((r) => r.join("")); };
  const otra = (y: number, i: number) => (buena[y][i] === "n" ? "w" : "n");
  const dana = (): string[] => {
    const [y, i] = elige(az, dentro), clase = entre(az, 0, 2);
    if (sem === 1) return cambia(buena, clase ? [[y, i, "."], [y, i + 1, "."], [y + 1, i, "."], [y + 1, i + 1, "."]] : [[y, i, otra(y, i)], [y, i + 1, otra(y, i + 1)], [y + 1, i, otra(y + 1, i)], [y + 1, i + 1, otra(y + 1, i + 1)]]);
    if (sem === 2) return cambia(buena, clase ? [[y, i, "."], [y, i + 1, "."]] : [[y, i, otra(y, i)], [y + 1, i + 1, otra(y + 1, i + 1)]]);
    const espejo = buena.map((r) => [...r].reverse().join(""));
    return !clase && espejo.join() !== buena.join() ? espejo : cambia(buena, [[y, i, clase === 1 ? "." : otra(y, i)]]);
  };
  const cuales = revuelve(az, Array.from({ length: 12 }, (_, i) => i)).slice(0, malas), piezas = Array.from({ length: 12 }, (_, i) => (cuales.includes(i) ? dana() : buena));
  return {
    datos: { t: "calidad", buena, piezas },
    revisa: (r) => {
      if (!conjunto(r, 12)) return null;
      const faltan = cuales.filter((i) => !r.includes(i)).length, sobran = r.filter((i) => !cuales.includes(i)).length;
      return { bien: !faltan && !sobran, pista: [faltan && cuantas(faltan, "Todavía hay una mal que no marcaste.", "Todavía hay # mal que no marcaste."), sobran && cuantas(sobran, "Marcaste una que está bien.", "Marcaste # que están bien.")].filter(Boolean).join(" ") };
    },
    porque: `Eran ${malas}. Quien ${malas > 1 ? `l${x.o}s` : `l${x.o}`} hubiera comprado sí lo habría visto.`,
  };
};
/** Una receta para 10 y hoy hay que hacer otra cantidad. En la última semana también se pregunta para cuántas alcanza lo que hay. */
const mezcla: Arma = (x, az, sem, _toca, ronda) => {
  const que = [`cajas de ${x.mat}`, ...elige(az, MEZCLAS[x.familia])], base = sem === 3 ? 20 : 10;
  if (sem === 3 && ronda === 2) {
    // Lo que se acaba primero manda: lo demás sobra.
    const lleva = revuelve(az, [2, 3, 4]), veces = entre(az, 2, 4), corta = entre(az, 0, 2), hay = lleva.map((n, i) => n * veces + (i === corta ? 0 : n * entre(az, 1, 2) + entre(az, 0, n - 1)));
    return {
      datos: { t: "mezcla", cosas: x.cosas, base, hacer: null, partes: que.map((q, i) => ({ que: q, lleva: lleva[i], hay: hay[i] })) },
      revisa: (r) => (entero(r, 10_000) ? { bien: r === base * veces, pista: r > base * veces ? "Algo se acaba antes. Revisa cuál alcanza para menos." : "Todavía alcanza para más." } : null),
      porque: `Con ${hay[corta]} ${que[corta]} salen ${base * veces}. De lo demás sobra.`,
    };
  }
  const [por, lleva] = sem === 1 ? [elige(az, [2, 3, 4]), revuelve(az, [1, 2, 3, 4, 5]).slice(0, 3)] : sem === 2 ? [elige(az, [1.5, 2.5, 3.5]), revuelve(az, [2, 4, 6, 8]).slice(0, 3)] : [elige(az, [0.5, 1.25, 1.5, 0.75]), revuelve(az, [4, 8, 12]).slice(0, 3)];
  const hacer = base * por, bien = lleva.map((n) => n * por);
  const veces = por === 2 ? "el doble" : por === 3 ? "el triple" : por === 4 ? "cuatro veces" : por === 0.5 ? "la mitad" : por === 0.75 ? "tres cuartas partes" : por === 1.5 ? "una vez y media" : por === 1.25 ? "una vez y un cuarto" : por === 2.5 ? "dos veces y media" : "tres veces y media";
  return {
    datos: { t: "mezcla", cosas: x.cosas, base, hacer, partes: que.map((q, i) => ({ que: q, lleva: lleva[i], hay: null })) },
    revisa: (r) => { if (!lista(r, 3, 200)) return null; const mal = r.flatMap((n, i) => (n === bien[i] ? [] : [i])); return { bien: !mal.length, pista: mal.length ? `${mal.length === 3 ? "Ninguno está bien todavía." : `Revisa ${mal.map((i) => `«${que[i]}»`).join(" y ")}.`} Hoy se hace ${veces} de la receta.` : "" }; },
    porque: `${hacer} es ${veces} de ${base}: ${bien[0]}, ${bien[1]} y ${bien[2]}.`,
  };
};

// ── Finanzas ────────────────────────────────────────────────────────────────
const BILLETES = [500, 200, 100, 50, 20, 10, 5, 2, 1] as const;
/** Dar el cambio exacto con lo que hay en la caja. */
const caja: Arma = (x, az, sem) => {
  const n = entre(az, 1, x.precio >= 300 ? 2 : 4), cuenta = [{ que: n === 1 ? `${x.uno === "una" ? "Una" : "Uno"} de ${x.las}` : `${n} ${x.cosas}`, precio: n * x.precio }];
  if (sem > 1) cuenta.push({ que: "La envoltura", precio: entre(az, 11, 29) }); else cuenta[0].precio += entre(az, 1, 9) * (az() < 0.5 ? 1 : -1);
  if (sem > 2) cuenta.push({ que: "El envío", precio: entre(az, 31, 58) });
  const suma = total(cuenta.map((y) => y.precio)), paga = [50, 100, 200, 500, 1_000, 1_500, 2_000].find((b) => b > suma + 5) ?? Math.ceil(suma / 500) * 500 + 500;
  // En la tercera semana completa con monedas para que le regresen cerrado.
  const suelto = sem > 2 ? suma % 10 : 0, da = [...(paga > 500 ? Array<number>(paga / 500).fill(500) : [paga]), ...(suelto ? [suelto] : [])], cambio = paga + suelto - suma;
  const hay = BILLETES.filter((b) => b !== (sem === 2 ? 50 : sem === 3 ? 20 : 0) && (b <= cambio || b <= 10));
  return {
    datos: { t: "caja", cuenta, da, hay },
    revisa: (r) => { if (!Array.isArray(r) || !r.length || r.length > 40 || !r.every((b) => (hay as readonly number[]).includes(b))) return null; const va = total(r as number[]); return { bien: va === cambio, pista: va > cambio ? "Le estás dando de más." : "Le falta cambio." }; },
    porque: `${cuenta.length > 1 ? `Todo suma ${x.$(suma)}. ` : ""}Pagó ${x.$(paga + suelto)}: su cambio es ${x.$(cambio)}.`,
  };
};
/** Tres o cuatro facturas y una está mal: la cuenta, el total, el precio que se había acordado o que ya se había pagado. */
export const facturasDe = (proveedores: typeof PROVEEDORES): Arma<{ $: (n: number) => string }> => (x, az, sem) => {
  const cuantasSon = sem === 1 ? 3 : 4, de = revuelve(az, proveedores).slice(0, cuantasSon), folio = () => `${elige(az, ["A", "B", "C", "F"])}-${entre(az, 104, 989)}`;
  const todas: Factura[] = de.map(([nombre, vende]) => { const lineas = revuelve(az, vende).slice(0, sem === 3 ? 3 : 2).map(([que, precio]) => { const n = entre(az, 2, 9); return { que, n, precio, da: n * precio }; }); return { de: nombre, folio: folio(), lineas, total: total(lineas.map((l) => l.da)) }; });
  const mala = entre(az, 0, cuantasSon - 1), f = todas[mala], l = f.lineas[entre(az, 0, f.lineas.length - 1)], clase = elige(az, sem === 1 ? ["linea", "suma"] : sem === 2 ? ["linea", "suma", "precio"] : ["suma", "precio", "doble"] as const);
  const pagadas = sem === 3 ? [folio(), folio(), ...(clase === "doble" ? [f.folio] : [folio()])] : []; let acordado: { que: string; precio: number } | null = null, porque = "";
  if (clase === "linea") { const bien = l.da; l.da += 10 * entre(az, 1, 4); f.total += l.da - bien; porque = `En la de ${f.de}, ${l.n} × ${x.$(l.precio)} son ${x.$(bien)}, no ${x.$(l.da)}.`; }
  if (clase === "suma") { const bien = f.total; f.total += 10 * entre(az, 1, 9); porque = `La de ${f.de} suma ${x.$(bien)} y cobra ${x.$(f.total)}.`; }
  if (clase === "precio") { const bien = l.precio; l.precio += Math.max(2, Math.round(bien / 5)); l.da = l.n * l.precio; f.total = total(f.lineas.map((y) => y.da)); acordado = { que: l.que, precio: bien }; porque = `Quedaron en ${x.$(bien)} por ${l.que}, y ${f.de} cobró ${x.$(l.precio)}.`; }
  if (clase === "doble") porque = `La ${f.folio}, de ${f.de}, ya estaba pagada.`;
  // Un precio acordado que sí se respetó: así no delata cuál es.
  if (sem > 1 && !acordado) { const b = todas[(mala + 1) % cuantasSon].lineas[0]; acordado = { que: b.que, precio: b.precio }; }
  return {
    datos: { t: "facturas", facturas: todas, acordado, pagadas: revuelve(az, pagadas) },
    revisa: (r) => (entero(r, cuantasSon) ? { bien: r === mala, pista: `Esa está bien. ${clase === "doble" ? "Mira los números de las que ya se pagaron." : clase === "precio" ? "Mira el precio que se había acordado." : clase === "suma" ? "Suma otra vez los renglones de las demás." : "Multiplica otra vez en las demás."}` } : null),
    porque,
  };
};

// ── Ventas ──────────────────────────────────────────────────────────────────
/** El cliente pide de corrido; luego hay que llenar la nota sin verlo. Si algo quedó mal, lo repite una vez. */
const memoria: Arma = (x, az, sem) => {
  const o = x.o, colores = ["azules", "verdes", `roj${o}s`, `morad${o}s`, `blanc${o}s`, `amarill${o}s`], dias = ["lunes", "martes", "miércoles", "jueves", "viernes"], como = [`envuelt${o}s para regalo`, "en una sola caja", "en cajas separadas", "con una tarjeta"];
  const n = entre(az, 4, 24), antes = n > 14 ? n - entre(az, 2, 5) : n + entre(az, 2, 5), color = elige(az, colores), dia = elige(az, dias), asi = elige(az, como), nombre = elige(az, NOMBRES);
  const numeros = [n, antes, n + 10, Math.max(2, n - 1)].filter((v, i, a) => a.indexOf(v) === i), opciones = (bien: string, otros: readonly string[]) => revuelve(az, [bien, ...revuelve(az, otros.filter((y) => y !== bien)).slice(0, 3)]);
  const campos = [
    { de: `Cuánt${o}s`, bien: String(n), opciones: opciones(String(n), numeros.map(String)) }, { de: "Color", bien: color, opciones: opciones(color, colores) }, { de: "Para el", bien: dia, opciones: opciones(dia, dias) },
    { de: "Cómo", bien: asi, opciones: opciones(asi, como) }, { de: "A nombre de", bien: nombre, opciones: opciones(nombre, NOMBRES) },
  ].slice(0, sem + 2);
  const pide = sem === 3 ? `Quiero ${antes}… no, espere, mejor ${n} ${color}` : `Quiero ${n} ${color}`;
  const dice = [elige(az, SALUDOS), `${pide}, ${sem > 1 ? `${asi}, ` : ""}para el ${dia}${sem > 2 ? `, a nombre de ${nombre}` : ""}.`, ...(sem > 1 ? [elige(az, DISTRAE)] : [])].join(" ");
  return {
    datos: { t: "memoria", de: elige(az, ["Una clienta", "Un cliente", "Por teléfono"]), dice, campos: campos.map((c) => ({ de: c.de, opciones: c.opciones })) },
    revisa: (r) => { if (!Array.isArray(r) || r.length !== campos.length || !r.every((i, k) => entero(i, campos[k].opciones.length))) return null; const mal = campos.filter((c, k) => c.opciones[r[k] as number] !== c.bien).length; return { bien: !mal, pista: cuantas(mal, "Una cosa no era así. Se lo volviste a preguntar.", "# cosas no eran así. Se lo volviste a preguntar.") }; },
    porque: `Eran ${campos.slice(0, 2).map((c) => c.bien).join(" ")}, para el ${dia}${sem > 1 ? `, ${asi}` : ""}${sem > 2 ? `, a nombre de ${nombre}` : ""}.`,
  };
};
const necesita: Arma = (x, az, _sem, toca) => {
  const c = NECESITA[toca(NECESITA.length, "necesita")](x), { opciones, buena } = revueltas(az, c.opciones);
  return { datos: { t: "escoge", de: c.de, dice: c.dice, sabes: c.sabes ?? null, opciones }, revisa: (r) => (entero(r, 3) ? { bien: r === buena, pista: "Puso cara rara. Léelo otra vez: ¿qué te está pidiendo en realidad?" } : null), porque: c.porque };
};

// ── Redes y prensa ──────────────────────────────────────────────────────────
const titular: Arma = (x, az, _sem, toca) => {
  const c = TITULOS[toca(TITULOS.length, "titulo")](x), { opciones, buena } = revueltas(az, c.opciones);
  return { datos: { t: "escoge", de: "Lo que pasó", dice: c.nota, sabes: null, opciones }, revisa: (r) => (entero(r, 3) ? { bien: r === buena, pista: "Imagina que alguien solo lee el título y nada más. ¿Se entera de lo que pasó?" } : null), porque: c.porque };
};
const SEGUNDOS = 15;
/** Una de cada tres tomas sirve en cada parte, y tiene que caber en quince segundos. */
const video: Arma = (x, az, _sem, toca, ronda) => {
  const partes = VIDEO.map((p, k) => { const buenas = p.buenas(x), malas = revuelve(az, p.malas(x)).slice(0, 2), b = buenas[toca(buenas.length, `video${k}`)], o = revuelve(az, [b, ...malas]); return { de: p.parte, pista: p.pista, tomas: o, buena: o.indexOf(b) }; });
  return {
    datos: { t: "video", caben: SEGUNDOS, partes: partes.map((p) => ({ de: p.de, opciones: p.tomas.map(([texto, seg]) => ({ texto, seg })) })) },
    revisa: (r) => { if (!lista(r, 3, 3) || total(r.map((i, k) => partes[k].tomas[i][1])) > SEGUNDOS) return null; const mal = partes.filter((p, k) => p.buena !== r[k]); return { bien: !mal.length, pista: mal[0]?.pista ?? "" }; },
    porque: ["Pasa algo, se enseña una cosa y se pide una sola.", "Nadie termina de ver un video que empieza saludando.", "Si se puede enseñar, no lo cuentes."][ronda % 3],
  };
};

// ── Operaciones ─────────────────────────────────────────────────────────────
const permuta = (n: number): number[][] => (n ? permuta(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)])) : [[]]);
const lejos = (a: readonly [number, number], b: readonly [number, number]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
/** Salir del taller, pasar por todos y regresar, andando lo menos posible. */
export const cuadras = (taller: readonly [number, number], paradas: readonly Parada[], orden: readonly number[]) => { const p = [taller, ...orden.map((i) => [paradas[i].x, paradas[i].y] as const), taller]; return p.slice(1).reduce((s, q, i) => s + lejos(p[i], q), 0); };
/** `nombres`: a quién se le lleva; tantos como paradas (cuatro la primera semana, seis la última). */
export function laRuta(az: () => number, sem: Sem, nombres: readonly string[], quien: string, regresa: string): Puzle {
  const ancho = 6, alto = 5, n = nombres.length, ordenes = permuta(n);
  for (;;) {
    const sitios = revuelve(az, Array.from({ length: ancho * alto }, (_, i) => [i % ancho, Math.floor(i / ancho)] as const)), taller: [number, number] = [...sitios[0]], primero = sem > 1 ? entre(az, 0, n - 1) : -1;
    const paradas: Parada[] = nombres.map((de, i) => ({ x: sitios[i + 1][0], y: sitios[i + 1][1], de, ...(i === primero ? { primero: true as const } : {}) })), sirven = ordenes.filter((o) => primero < 0 || o[0] === primero), mejor = Math.min(...sirven.map((o) => cuadras(taller, paradas, o)));
    // Irse en el orden de la lista no puede ser casi lo mismo que pensarlo.
    if (cuadras(taller, paradas, nombres.map((_, i) => i)) < mejor * 1.3 || mejor < 12) continue;
    const vale = Math.floor(mejor * 1.1);
    return {
      datos: { t: "ruta", ancho, alto, taller, paradas, quien, regresa },
      revisa: (r) => {
        if (!lista(r, n, n) || new Set(r).size !== n) return null; const d = cuadras(taller, paradas, r);
        return primero >= 0 && r[0] !== primero ? { bien: false, pista: `${nombres[primero]} va primero: es para antes de las doce.` } : { bien: d <= vale, pista: `Son ${d} cuadras y hay una de ${mejor}. ¿Dónde se regresa ${quien} por donde ya pasó?` };
      },
      porque: `La más corta son ${mejor} cuadras.`,
    };
  }
}
const ruta: Arma = (x, az, sem) => laRuta(az, sem, revuelve(az, [Clienta(x), ...revuelve(az, PARADAS).slice(0, sem + 2)]), "Beto", "al taller");
const Clienta = (x: Mundo) => x.clienta.charAt(0).toLocaleUpperCase("es-MX") + x.clienta.slice(1);
/** Llenar el transporte justo, sin dejar nada de lo que va hoy. */
export const cargaDe = (paradas: readonly string[]): Arma<unknown> => (_x, az, sem) => {
  const n = [6, 7, 8][sem - 1], caben = [16, 20, 24][sem - 1], hoy = sem === 1 ? 1 : 2, para = revuelve(az, paradas);
  for (;;) {
    const mide = Array.from({ length: n }, () => entre(az, 2, 9)), van = revuelve(az, mide.map((_, i) => i)).slice(0, hoy), sirven: number[] = [];
    for (let m = 1; m < 1 << n; m++) if (van.every((i) => m & (1 << i)) && mide.reduce((s, v, i) => s + (m & (1 << i) ? v : 0), 0) === caben) sirven.push(m);
    // Con una o dos maneras de lograrlo hay que pensarlo; meter lo más grande primero no puede funcionar.
    const orden = [...van, ...mide.map((_, i) => i).filter((i) => !van.includes(i)).sort((a, b) => mide[b] - mide[a])]; let lleno = 0; for (const i of orden) if (lleno + mide[i] <= caben) lleno += mide[i];
    if (!sirven.length || sirven.length > 2 || lleno === caben) continue;
    const una = mide.flatMap((v, i) => (sirven[0] & (1 << i) ? [v] : []));
    return {
      datos: { t: "carga", caben, cajas: mide.map((m, i) => ({ mide: m, para: para[i], hoy: van.includes(i) })) },
      revisa: (r) => { if (!conjunto(r, n)) return null; const s = total(r.map((i) => mide[i])); return van.some((i) => !r.includes(i)) ? { bien: false, pista: "Se está quedando algo que es para hoy." } : { bien: s === caben, pista: s > caben ? "Así no cierra la puerta." : cuantas(caben - s, "Queda un espacio vacío. Prueba cambiar una caja por otra.", "Quedan # espacios vacíos. Prueba cambiar una caja por otra.") }; },
      porque: `Una manera: ${una.join(" + ")} = ${caben}.`,
    };
  }
};

export type Ficha<M = Mundo> = { hace: (x: M) => string; arma: Arma<M>; /** Lo que gana la empresa si salen bien las tres, aparte de las piezas del pedido. */ gana: Efecto; paso: (x: M) => readonly [bien: string, regular: string, mal: string] };
const TALLERES: Record<DeEmpresa, Ficha> = {
  calidad: { hace: (x) => `Encuentra l${x.o}s que salieron mal antes de que salgan a la calle.`, arma: calidad, gana: { confianza: 1 }, paso: (x) => [`Ni ${x.uno} mal${x.o} salió hoy a la calle.`, `Se te fueron un${x.o}s. Lupe l${x.o}s alcanzó en la puerta.`, `Salieron vari${x.o}s mal${x.o}s. Alguien l${x.o}s va a abrir en su casa.`] },
  mezcla: { hace: () => "La receta es para otra cantidad. Ajústala a lo de hoy.", arma: mezcla, gana: { caja: 300 }, paso: () => ["Salió exacta: no se tiró ni una gota.", "Sobró un poco de todo. Lupe lo guardó en un frasco.", "Hubo que tirar una tanda. Olía a buena intención."] },
  caja: { hace: () => "Da el cambio exacto con lo que hay en el cajón.", arma: caja, gana: { caja: 300 }, paso: () => ["La caja cuadró al centavo. Es la primera vez en semanas.", "La caja casi cuadró. Faltan unas monedas.", "La caja no cuadra. Alguien salió hoy muy contento con su cambio."] },
  facturas: { hace: () => "Una está mal. Encuéntrala antes de pagarla.", arma: facturasDe(PROVEEDORES), gana: { caja: 600 }, paso: () => ["Encontraste las tres. Nadie cobró de más.", "Se pagó una que estaba mal. Ya la reclamaste.", "Se pagaron todas. Una de ellas, dos veces."] },
  memoria: { hace: () => "Un cliente pide de corrido. Apréndetelo y llena la nota.", arma: memoria, gana: { confianza: 1 }, paso: () => ["Los tres pedidos salieron tal como los pidieron.", "Un pedido salió con el color de otro.", "Alguien va a recibir algo que no pidió. Con su nombre bien escrito, eso sí."] },
  necesita: { hace: () => "Entra un cliente. Escoge qué le contestas.", arma: necesita, gana: { caja: 300 }, paso: () => ["Los tres se fueron contentos. Uno ni compró y dejó propina.", "Dos volverían. El otro sigue pensando qué quisiste decir.", "Hoy se fueron sin comprar. Uno, sin despedirse."] },
  titular: { hace: () => "Tres noticias. Escoge el título que dice la verdad y se entiende.", arma: titular, gana: { aficion: 1 }, paso: () => ["La gente se enteró con solo leer el título.", "Uno no se entendió. Contestaste la misma pregunta doce veces.", "Nadie supo de qué hablaban. Alguien preguntó si estaban cerrando."] },
  video: { hace: () => `Ármalo con principio, medio y final. Caben ${SEGUNDOS} segundos.`, arma: video, gana: { aficion: 1.5 }, paso: () => ["Lo vieron completo. Varias veces.", "Lo vieron hasta la mitad.", "Lo vieron dos segundos. Uno fue por error."] },
  ruta: { hace: () => "Acomoda las entregas de Beto: sale del taller, pasa por todas y regresa.", arma: ruta, gana: { caja: 300 }, paso: () => ["Beto terminó temprano y todavía traía ganas.", "Beto dio una vuelta de más. Aprovechó para comprar pan.", "Beto pasó tres veces por la misma esquina. Ya lo saludan."] },
  carga: { hace: (x) => `Llena ${x.transporte} justo, sin dejar nada de lo que va hoy.`, arma: cargaDe(PARADAS), gana: { confianza: 1 }, paso: () => ["Cerró a la primera. No se movió ni una caja.", "Quedó un hueco. Beto lo llenó con su chamarra.", "Hubo que hacer dos viajes. El segundo, con una sola caja."] },
};
/** Dos por puesto, un día uno y al otro día el otro. */
const DE_PUESTO: Record<Puesto, readonly [DeEmpresa, DeEmpresa]> = { deportiva: ["calidad", "mezcla"], finanzas: ["caja", "facturas"], patrocinios: ["necesita", "memoria"], prensa: ["titular", "video"], operaciones: ["carga", "ruta"] };

export type Taller = { id: TallerId; nombre: string; hace: string; ronda: (n: number) => Puzle; /** `puntos`: de 0 a 1. */ gana: (puntos: number) => Efecto; paso: (puntos: number) => string };
/** Cuánto avanza el pedido si salen bien las tres rondas, y cuánto si ese puesto está vacío y lo hace el becario. */
export const AVANZA = 0.75, AVANZA_BECARIO = 0.4;
/** Las últimas rondas armadas: la pantalla las pide cada pocos segundos. */
const ARMADAS = new Map<string, Puzle>();
/** Arma el de hoy con la ficha que le toca. `mundo` distingue a dos empresas con la misma semilla. */
export function armar<M>(id: TallerId, f: Ficha<M>, x: M, mundo: string, semilla: number, p: Puesto, dia: number): Taller {
  const vez = Math.floor((dia - 1) / 2);
  return {
    id, nombre: NOMBRE_TALLER[id], hace: f.hace(x),
    ronda: (n) => {
      const k = `${mundo} ${semilla} ${p} ${dia} ${n}`, ya = ARMADAS.get(k); if (ya) return ya;
      const q = f.arma(x, dado(semilla, `taller ${p} ${dia} ${n}`), semana(dia), (de, clave) => revuelve(dado(semilla, clave), Array.from({ length: de }, (_, i) => i))[(vez * RONDAS + n) % de], n);
      if (ARMADAS.size >= 200) ARMADAS.delete(ARMADAS.keys().next().value!);
      ARMADAS.set(k, q); return q;
    },
    gana: (s) => ({ fuerza: AVANZA * s, ...Object.fromEntries(Object.entries(f.gana).map(([k, v]) => [k, k === "caja" ? Math.round((v as number) * s / 100) * 100 : Math.round((v as number) * s)])) }),
    paso: (s) => f.paso(x)[s >= 0.85 ? 0 : s >= 0.45 ? 1 : 2],
  };
}
export function tallerDe(x: Mundo, semilla: number, p: Puesto, dia: number): Taller {
  const id = DE_PUESTO[p][(dia + 1) % 2]; return armar(id, TALLERES[id], x, `${x.cosas} ${x.o} ${x.familia} ${x.ciudad}`, semilla, p, dia);
}
