/**
 * Portadas del blog: dibujos de pixeles que salen del tema de cada artículo, sin
 * archivos de imagen. Lógica pura: la usan la página (SVG) y la imagen para
 * compartir. Si el artículo trae `imagen`, se muestra esa en su lugar.
 */
import type { Articulo } from "./core";

export const ANCHO = 160;
export const ALTO = 90;
const CELDA = 4;

export type Fondo = "noche" | "dorado" | "papel" | "petroleo";
/** base = fondo, a y b = colores del dibujo, tenue = piezas sueltas. */
export const FONDOS: Record<Fondo, { base: string; a: string; b: string; tenue: string }> = {
  noche: { base: "#12121d", a: "#c4a882", b: "#00f2ff", tenue: "#262636" },
  dorado: { base: "#c4a882", a: "#0d0d14", b: "#fbf6ea", tenue: "#b39670" },
  papel: { base: "#ece6d8", a: "#0d0d14", b: "#007f89", tenue: "#d9d1bd" },
  petroleo: { base: "#07363c", a: "#f6f3ec", b: "#00f2ff", tenue: "#0f474e" },
};

/** `#` = color a, `o` = color b, `.` = vacío. Todas las filas miden lo mismo. */
export const DIBUJOS = {
  chat: { fondo: "petroleo", filas: ["..##########..", ".############.", "##############", "##oo##oo##oo##", "##oo##oo##oo##", "##############", ".############.", "..##########..", "..###.........", "..##..........", "..#..........."] },
  chats: { fondo: "papel", filas: ["#########.....", "#########.....", "##.#.#.##.....", "#########.....", "#########.....", ".##..ooooooooo", ".#...ooooooooo", ".....oo.o.o.oo", ".....ooooooooo", ".....ooooooooo", "..........oo..", "...........o.."] },
  calendario: { fondo: "dorado", filas: ["..##......##..", "..##......##..", "##############", "##############", "#............#", "#.##.##.##.#.#", "#............#", "#.##.oo.##.#.#", "#....oo......#", "#.##.##.##...#", "#............#", "##############"] },
  caja: { fondo: "noche", filas: ["......##......", "....##oo##....", "..##oooooo##..", "##oooooooooo##", "####oooooo####", "#...##oo##...#", "#.....##.....#", "#.....##.....#", "#.....##..##.#", "##....##....##", "..##..##..##..", "....######...."] },
  ticket: { fondo: "papel", filas: [".############.", ".#..........#.", ".#.#######..#.", ".#..........#.", ".#.####..oo.#.", ".#..........#.", ".#.#####.oo.#.", ".#..........#.", ".#.###...oo.#.", ".#..........#.", ".##..##..##.#.", ".#.##..##..##."] },
  voz: { fondo: "petroleo", filas: ["......#.......", "......#...o...", "..o...#...o...", "..o.#.#...o.#.", "#.o.#.#.#.o.#.", "#.o.#.#.#.o.#.", "#.o.#.#.#.o.#.", "#.o.#.#.#.o.#.", "..o.#.#...o.#.", "..o...#...o...", "......#...o...", "......#......."] },
  chip: { fondo: "noche", filas: ["...#..##..#...", "...#..##..#...", "..##########..", "###........###", "..#.oooooo.#..", "..#.o....o.#..", "###.o.oo.o.###", "..#.o....o.#..", "..#.oooooo.#..", "###........###", "..##########..", "...#..##..#...", "...#..##..#..."] },
  bifurca: { fondo: "papel", filas: ["......##......", "......##......", "......##......", "..####..####..", "..#........#..", "..#........#..", "####......oooo", "####......oooo", "####......oooo", "####......oooo"] },
  blanco: { fondo: "dorado", filas: ["....######....", "..##......##..", ".#...####...#.", ".#..#....#..#.", "#..#..oo..#..#", "#..#.oooo.#..#", "#..#.oooo.#..#", "#..#..oo..#..#", ".#..#....#..#.", ".#...####...#.", "..##......##..", "....######...."] },
  personas: { fondo: "noche", filas: ["..####........", "..####...oooo.", "..####...oooo.", "..####...oooo.", ".........oooo.", ".######.......", "########.ooooo", "########.ooooo", "########.ooooo", "########.ooooo"] },
  credencial: { fondo: "petroleo", filas: ["##############", "#............#", "#..oo..#####.#", "#.oooo.......#", "#.oooo.####..#", "#..oo........#", "#.oooo.#####.#", "#oooooo......#", "#............#", "##############"] },
  hoja: { fondo: "noche", filas: ["##########....", "#........##...", "#.oo.###..##..", "#..........##.", "#.oo.####...#.", "#...........#.", "#.oo.###.##.#.", "#...........#.", "#.oo.####...#.", "#...........#.", "#############."] },
  ventana: { fondo: "dorado", filas: ["##############", "#.o.o.o......#", "##############", "#............#", "#.oooo.#####.#", "#.oooo.......#", "#.oooo.####..#", "#............#", "#.##########.#", "#............#", "##############"] },
  engrane: { fondo: "petroleo", filas: [".....####.....", ".##..####..##.", ".############.", "..####..####..", "..##......##..", "####..oo..####", "###..oooo..###", "####..oo..####", "..##......##..", "..####..####..", ".############.", ".##..####..##.", ".....####....."] },
  enlace: { fondo: "dorado", filas: ["########......", "########......", "##....##......", "##....##......", "##..oooooooooo", "##..oooooooooo", "######oo....oo", "######oo....oo", "....oo......oo", "....oo......oo", "....oooooooooo", "....oooooooooo"] },
  // Del producto (planes, manual y tablero de Nasus Assistant).
  telefono: { fondo: "noche", filas: ["...########...", "o..#......#..o", ".o.#.####.#.o.", "o..#.####.#..o", "...#......#...", "...#.oooo.#...", "...#.oo...#...", "...#.oooo.#...", "...#......#...", "...#..##..#...", "...########..."] },
  campana: { fondo: "dorado", filas: ["......##......", ".....####.....", "...########...", "..##########..", "..##########..", "..##########..", "..##########..", ".############.", ".############.", "##############", ".....oooo.....", "......oo......"] },
  moneda: { fondo: "petroleo", filas: ["....######....", "..##......##..", ".#....oo....#.", ".#..oooooo..#.", "#...oo.......#", "#...oooooo...#", "#.......oo...#", ".#..oooooo..#.", ".#....oo....#.", "..##......##..", "....######...."] },
  sobre: { fondo: "papel", filas: ["##############", "##..........##", "#.##......##.#", "#...##..##...#", "#.....##.....#", "#............#", "#..oooo......#", "#..oooooo....#", "#............#", "##############"] },
  megafono: { fondo: "dorado", filas: ["........###...", "......#####..o", "...########.o.", "##.########...", "##.########.oo", "##.########...", "...########.o.", "......#####..o", "..##....###...", "..##..........", "..##.........."] },
  rayo: { fondo: "noche", filas: ["......####....", ".....####.....", "....####......", "...####.......", "..#########...", ".#########....", ".....oooo.....", "....oooo......", "...oooo.......", "..ooo.........", "..oo..........", ".o............"] },
  candado: { fondo: "noche", filas: ["....######....", "...##....##...", "...##....##...", "...##....##...", ".############.", ".############.", ".#####oo#####.", ".#####oo#####.", ".######o#####.", ".############.", ".############."] },
  grafica: { fondo: "petroleo", filas: ["#.............", "#..........oo.", "#..........oo.", "#......##..oo.", "#......##..oo.", "#..##..##..oo.", "#..##..##..oo.", "#..##..##..oo.", "#.............", "##############"] },
  tienda: { fondo: "papel", filas: ["..##########..", ".############.", "##oo##oo##oo##", "##oo##oo##oo##", ".oo..oo..oo...", ".#..........#.", ".#.#####.##.#.", ".#.#...#.##.#.", ".#.#####.##.#.", ".#.......##.#.", ".############."] },
  foto: { fondo: "petroleo", filas: ["...####.......", "##############", "#..........o.#", "#....####....#", "#...#....#...#", "#...#.oo.#...#", "#...#.oo.#...#", "#...#....#...#", "#....####....#", "#............#", "##############"] },
  balon: { fondo: "noche", filas: [".....####.....", "...########...", "..####oo####..", ".####oooo####.", ".####oooo####.", "###o##oo##o###", "##ooo####ooo##", "##ooo####ooo##", ".##o##oo##o##.", ".####oooo####.", "..###oooo###..", "...########...", ".....####....."] },
  camion: { fondo: "petroleo", filas: ["##############", "#oo#oo#oo#oo##", "#oo#oo#oo#oo.#", "#oo#oo#oo#oo.#", "##############", "#############o", "##..######..##", "#.oo.####.oo.#", "..oo......oo.."] },
  playera: { fondo: "dorado", filas: ["...##....##...", ".####....####.", "#####oooo#####", "##############", "##.########.##", "...###oo###...", "...##o##o##...", "...#####o##...", "...####o###...", "...##oooo##...", "...########...", "...########..."] },
  // De los juegos y los casos de la academia.
  silla: { fondo: "petroleo", filas: ["....######....", "...#oooooo#...", "...#oooooo#...", "...#oooooo#...", "...#oooooo#...", "....######....", "......##......", ".#.########.#.", ".############.", "......##......", "......##......", "...########...", "..#...##...#..", "..o...oo...o.."] },
  camara: { fondo: "petroleo", filas: [".###...###....", "#...#.#...#...", "#.o.#.#.o.#...", "#...#.#...#..#", ".###...###..##", "###########.##", "#.........####", "#.oo......####", "#.oo......####", "#.........####", "###########.##", "............##"] },
  balsa: { fondo: "petroleo", filas: ["......##......", "......####....", "......######..", "......########", "......######..", "......####....", "......##......", "##############", "##############", ".oo.oo..oo.oo.", ".oo.oo..oo.oo."] },
  dulce: { fondo: "papel", filas: ["#............#", "##..######..##", "##.##oo####.##", "#####oo#######", "####oo##oo####", "####oo##oo####", "#######oo#####", "##.####oo##.##", "##..######..##", "#............#"] },
  linterna: { fondo: "noche", filas: [".....####.....", "....#....#....", "....#....#....", "..##########..", "..#...oo...#..", "..#..oooo..#..", "..#..oooo..#..", "..#..oooo..#..", "..#...oo...#..", "..##########..", ".############."] },
  pan: { fondo: "dorado", filas: ["......####....", "....########..", "..####oo####..", ".####.oo######", "####oo###oo###", "####oo###oo###", "##oo###oo####.", ".#######oo##..", "..########...."] },
  paraguas: { fondo: "petroleo", filas: ["......##......", "....######....", "..##########..", ".############.", "##############", "#.###.##.###.#", "......oo......", "......oo......", "......oo......", "......oo..o...", "......oo..o...", ".......ooo...."] },
  mesa: { fondo: "papel", filas: [".oo...oo...oo.", "oooo.oooo.oooo", ".oo...oo...oo.", "##############", "##############", ".##........##.", ".##........##.", ".##........##.", "###........###"] },
  perro: { fondo: "dorado", filas: ["##..........##", "###........###", "####.####.####", ".############.", ".##.######.##.", ".##.######.##.", ".############.", "..###.oo.###..", "..####oo####..", "...##....##...", "....##oo##....", "......oo......"] },
  mochila: { fondo: "noche", filas: ["....######....", "....#....#....", "..##########..", ".############.", ".############.", ".###oooooo###.", ".###oooooo###.", ".############.", ".#..........#.", ".#..oooooo..#.", ".#..........#.", ".############."] },
} satisfies Record<string, { fondo: Fondo; filas: string[] }>;
export type Dibujo = keyof typeof DIBUJOS;

/** De lo más específico a lo más general; se busca en el nombre del archivo. */
const REGLAS: [RegExp, Dibujo][] = [
  [/simula/, "personas"],
  [/inventario|almacen|productos/, "caja"],
  [/cita|agenda|calendario|reserva/, "calendario"],
  [/pedido|cobro|venta|pago|ticket/, "ticket"],
  [/voz|llamada|audio/, "voz"],
  [/campana|anuncio-|publicidad|marketing/, "blanco"],
  [/factura|excel|documento|expediente|contrato/, "hoja"],
  [/\bine\b|curp|identidad/, "credencial"],
  [/crm|clientes?-potencial|prospecto/, "personas"],
  [/cuando-usar|elegir|comparar/, "bifurca"],
  [/integrar|conectar|api/, "enlace"],
  [/pagina|sitio|web/, "ventana"],
  [/atencion/, "chats"],
];
const POR_TEMA: Record<string, Dibujo> = { "inteligencia-artificial": "chip", whatsapp: "chat", automatizacion: "engrane", "paginas-web": "ventana", documentos: "hoja" };

export function dibujoDe(a: Pick<Articulo, "slug" | "tema" | "tipo">): Dibujo {
  // En noticias el nombre suele ser el del producto: manda el tema.
  const regla = a.tipo === "noticia" ? undefined : REGLAS.find(([re]) => re.test(a.slug));
  return regla?.[1] ?? POR_TEMA[a.tema ?? ""] ?? "chip";
}

/** «Opus 5.6 vs Opus 5.5…» → { nombre: "Opus", nuevo: "5.6", anterior: "5.5" }; null si no compara versiones. */
export function versus(titulo: string): { nombre: string; nuevo: string; anterior: string } | null {
  const m = titulo.match(/([\p{L}-]+)[ -](\d{1,2}(?:\.\d{1,2})?) vs\.? (?:[\p{L}-]+[ -]){0,2}(\d{1,2}(?:\.\d{1,2})?)(?![\d.])/u);
  return m ? { nombre: m[1], nuevo: m[2], anterior: m[3] } : null;
}

export function semilla(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export type Cuadro = { x: number; y: number; c: string };
export type Portada = { fondo: string; a: string; b: string; piezas: Cuadro[][]; dibujo: Cuadro[]; versus: ReturnType<typeof versus> };

const PIEZAS = [[[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [1, 2]]];
/** Lugares a los lados, para que las piezas nunca tapen el dibujo del centro. */
const LUGARES = [[2, 2], [7, 14], [1, 11], [31, 3], [34, 11], [30, 17], [9, 5], [36, 7]];

export function portada(a: Pick<Articulo, "slug" | "tema" | "tipo" | "titulo">): Portada {
  const vs = versus(a.titulo);
  return escena(dibujoDe(a), a.slug, vs ? (["dorado", "petroleo", "noche"] as const)[semilla(vs.nombre) % 3] : undefined, vs);
}

/** El dibujo con piezas sueltas a los lados. `clave` decide las piezas: la misma clave da siempre la misma imagen. */
export function escena(dibujoId: Dibujo, clave: string, fondoElegido?: Fondo, vs: Portada["versus"] = null): Portada {
  let n = semilla(clave);
  const azar = (m: number) => { n = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0; return (n >>> 8) % m; };
  const { fondo, filas } = DIBUJOS[dibujoId];
  const f = FONDOS[fondoElegido ?? fondo];
  const piezas = LUGARES.map(([px, py]) => {
    const pieza = PIEZAS[azar(PIEZAS.length)];
    const dx = azar(2), dy = azar(2);
    return pieza.map(([x, y]) => ({ x: (px + dx + x) * CELDA, y: (py + dy + y) * CELDA, c: f.tenue }));
  });
  const x0 = (ANCHO - filas[0].length * CELDA) / 2;
  const y0 = (ALTO - filas.length * CELDA) / 2;
  const dibujo = vs ? [] : filas.flatMap((fila, y) => [...fila].flatMap((p, x) => p === "." ? [] : [{ x: x0 + x * CELDA, y: y0 + y * CELDA, c: p === "o" ? f.b : f.a }]));
  return { fondo: f.base, a: f.a, b: f.b, piezas, dibujo, versus: vs };
}
export const LADO = CELDA;
