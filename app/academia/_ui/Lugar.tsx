import type { CSSProperties } from "react";
import type { Vista } from "@/lib/academia/semana";
import { TINTAS, producto } from "@/lib/academia/dibujos";

/**
 * Cómo se ve hoy la empresa, en cuadritos: el lugar donde está, su local y lo que vende. No es adorno: las ventanas prendidas son el
 * ánimo, la fila es la fama y las cajas son lo que va del pedido.
 */
type R = readonly [x: number, y: number, ancho: number, alto: number, color: string];
const ANCHO = 120, ALTO = 60, PISO = 50, PAPEL = "#f6f3ec", LUZ = "#ffd23f", APAGADA = "#1c1c2a";
const CIELO: Record<string, { bandas: readonly string[]; lejos: string; piso: string }> = {
  normal: { bandas: ["#1b2348", "#2a3566", "#4a4a7d", "#8a6a8a"], lejos: "#3a3560", piso: "#2c2a3e" }, frio: { bandas: ["#10203a", "#1c3a5c", "#35607f", "#7fa6b8"], lejos: "#26425c", piso: "#c9d6de" },
  calor: { bandas: ["#3a1f4a", "#7a3550", "#c25a45", "#e89a55"], lejos: "#5a2a45", piso: "#6b4632" }, lluvia: { bandas: ["#161c28", "#222c3c", "#334152", "#4d5d6b"], lejos: "#1c2430", piso: "#20303a" },
  luna: { bandas: ["#050508", "#07070d", "#0a0a14", "#10101c"], lejos: "#3c3c4a", piso: "#8a8a99" }, mar: { bandas: ["#04222f", "#063543", "#0a4a58", "#12626b"], lejos: "#0a3d48", piso: "#c2a878" },
};
const pico = (cx: number, base: number, alto: number, c: string, abre = 1): R[] => Array.from({ length: alto }, (_, i) => [cx - Math.round(i * abre), base - alto + i, 2 * Math.round(i * abre) + 1, 1, c] as const);
const casa = (x: number, w: number, h: number, pared: string, techo: string): R[] => [[x, PISO - h, w, h, pared], ...pico(x + Math.floor(w / 2), PISO - h, Math.ceil(w / 2) + 1, techo), [x + Math.floor(w / 2) - 1, PISO - h + 2, 2, 2, LUZ]];
/** Un edificio con sus ventanas; cuáles están prendidas sale de dónde está parado. */
const torre = (x: number, w: number, h: number, c: string): R[] => [[x, PISO - h, w, h, c], ...Array.from({ length: Math.floor((h - 2) / 4) * Math.floor(w / 3) }, (_, i) => { const n = Math.floor(w / 3), k = i % n, f = Math.floor(i / n); return [x + 1 + k * 3, PISO - h + 2 + f * 4, 1, 2, (x * 3 + i * 7) % 5 < 2 ? LUZ : APAGADA] as const; })];
const palma = (x: number, h: number): R[] => [[x, PISO - h, 1, h, "#7a4a2a"], [x - 4, PISO - h, 9, 1, "#3f8f5a"], [x - 5, PISO - h + 1, 3, 1, "#3f8f5a"], [x + 3, PISO - h + 1, 3, 1, "#3f8f5a"], [x - 2, PISO - h - 1, 5, 1, "#5fd38d"], [x - 5, PISO - h + 2, 1, 1, "#3f8f5a"], [x + 5, PISO - h + 2, 1, 1, "#3f8f5a"]];
/** La bodega: techo de dos aguas, un camión en la puerta de carga y la entrada de la oficina. */
const BODEGA = (color: string): R[] => [
  ...[0, 1, 2, 3].map((i) => [39 + i * 4, 31 - i, 42 - i * 8, 1, i % 2 ? "#6a5d88" : "#7d7099"] as const), [40, 32, 40, 18, "#4a4560"], [40, 32, 40, 2, color],
  [43, 39, 18, 11, "#15151f"], [43, 38, 18, 1, "#9a9aaa"], [43, 40, 18, 1, "#6f6f7e"], [46, 42, 12, 6, PAPEL], [46, 42, 12, 1, color], [52, 43, 1, 5, "#b9b9c4"], [47, 48, 3, 2, "#2b2b36"], [54, 48, 3, 2, "#2b2b36"], [46, 47, 1, 1, "#ff4d5e"], [57, 47, 1, 1, "#ff4d5e"],
  [70, 41, 6, 9, "#5a3a2a"], [74, 45, 1, 1, LUZ], [63, 41, 5, 4, "#2b3350"],
];
const PASTEL = ["#c9785a", "#d9b25f", "#8fae9a", "#b5688a", "#6f93b8"];
/** Lo que se ve a lo lejos en cada lugar. A la izquierda llega hasta 38 y a la derecha empieza en 82: en medio va el local. */
const LEJOS: Record<string, (c: string) => R[]> = {
  oslo: (c) => [...pico(18, PISO, 30, c), ...pico(18, 29, 9, PAPEL), ...pico(100, PISO, 36, c), ...pico(100, 25, 11, PAPEL), ...casa(3, 9, 8, "#a5402f", "#3a2418"), ...casa(107, 9, 8, "#d9a441", "#3a2418")],
  osaka: () => [[86, 44, 28, 6, "#d8d2c4"], [83, 42, 34, 2, "#2f5d50"], [90, 36, 20, 6, "#d8d2c4"], [87, 34, 26, 2, "#2f5d50"], [94, 29, 12, 5, "#d8d2c4"], [91, 27, 18, 2, "#2f5d50"], ...pico(100, 27, 5, "#2f5d50", 1.4), [15, 34, 2, 16, "#5a3a2a"], [6, 28, 20, 6, "#f2a7c3"], [9, 25, 14, 3, "#f7c4d6"], [4, 31, 4, 3, "#f7c4d6"], [24, 31, 5, 3, "#f2a7c3"]],
  cairo: () => [...pico(14, PISO, 22, "#b98545"), ...pico(100, PISO, 32, "#d8aa62"), ...pico(84, PISO, 12, "#b98545"), ...palma(33, 17)],
  napoles: (c) => [...pico(100, PISO, 34, c, 0.9).slice(5), [96, 19, 9, 2, "#ff7a59"], [99, 12, 5, 4, "#8a8a99"], [102, 7, 7, 5, "#6f6f7e"], ...[0, 1, 2, 3].flatMap((i): R[] => [[2 + i * 8, 34 + (i % 2) * 4, 8, 16, PASTEL[i]], [4 + i * 8, 38 + (i % 2) * 4, 2, 3, LUZ]])],
  "buenos-aires": () => [[98, 18, 5, 32, "#e8e2d4"], [99, 16, 3, 2, "#e8e2d4"], [100, 14, 1, 2, "#e8e2d4"], ...torre(84, 9, 18, "#4a4468"), ...torre(108, 10, 22, "#4a4468"), ...torre(2, 12, 24, "#4a4468"), ...torre(16, 9, 16, "#5a4f78"), ...torre(27, 10, 21, "#4a4468")],
  "nueva-york": () => [...torre(1, 10, 34, "#2b2f4a"), ...torre(12, 9, 24, "#3a3f60"), ...torre(22, 7, 40, "#2b2f4a"), [25, 5, 1, 5, "#8a8a99"], ...torre(30, 9, 28, "#3a3f60"), ...torre(82, 9, 32, "#3a3f60"), ...torre(92, 11, 42, "#2b2f4a"), [97, 3, 1, 5, "#8a8a99"], ...torre(104, 7, 26, "#3a3f60"), ...torre(111, 9, 36, "#2b2f4a")],
  nairobi: () => [[16, 34, 2, 16, "#5a3a2a"], [12, 32, 3, 2, "#5a3a2a"], [19, 31, 3, 3, "#5a3a2a"], [3, 28, 28, 3, "#3f6b3a"], [8, 25, 18, 3, "#4f8a48"], [96, 36, 14, 6, "#e0a64a"], [97, 42, 2, 8, "#e0a64a"], [107, 42, 2, 8, "#e0a64a"], [107, 20, 3, 17, "#e0a64a"], [107, 18, 7, 3, "#e0a64a"], [108, 16, 1, 2, "#7a4a2a"], [112, 19, 1, 1, "#1c1c26"], ...([[98, 37], [102, 39], [106, 37], [108, 24], [107, 29], [108, 33]] as const).map(([x, y]) => [x, y, 2, 2, "#8a5a2a"] as const)],
  oaxaca: () => [[88, 34, 26, 16, "#7fae8a"], [87, 24, 7, 26, "#8fc29b"], [108, 24, 7, 26, "#8fc29b"], ...pico(90, 24, 4, "#a5402f"), ...pico(111, 24, 4, "#a5402f"), [97, 30, 8, 4, "#c9785a"], [99, 28, 4, 2, "#c9785a"], [89, 28, 3, 4, APAGADA], [110, 28, 3, 4, APAGADA], [99, 43, 5, 7, "#5a3a2a"], ...Array.from({ length: 13 }, (_, i) => [i * 9 + 3, 3 + (i % 2), 6, 5, ["#e07bd8", "#5fd38d", "#ffd23f", "#7cc6ff", "#ff7a59"][i % 5]] as const), [0, 2, 120, 1, "#f6f3ec55"], ...casa(6, 11, 10, PASTEL[3], "#7a4a2a"), ...casa(20, 12, 12, PASTEL[1], "#7a4a2a")],
  guadalajara: () => [[88, 36, 26, 14, "#d9c7a0"], [87, 26, 7, 24, "#e6d7b4"], [108, 26, 7, 24, "#e6d7b4"], ...pico(90, 26, 13, "#e8c15a", 0.28), ...pico(111, 26, 13, "#e8c15a", 0.28), [97, 32, 8, 4, "#7cc6ff"], [99, 30, 4, 2, "#7cc6ff"], [89, 30, 3, 4, APAGADA], [110, 30, 3, 4, APAGADA], [99, 43, 5, 7, "#5a3a2a"], ...[8, 19, 30].flatMap((x): R[] => [[x, 41, 1, 9, "#5f9a8a"], [x - 2, 43, 1, 7, "#5f9a8a"], [x + 2, 43, 1, 7, "#5f9a8a"], [x - 4, 45, 1, 4, "#7fb8a8"], [x + 4, 45, 1, 4, "#7fb8a8"]])],
  merida: () => [...[0, 1, 2, 3, 4].map((i) => [84 + i * 3, 45 - i * 5, 32 - i * 6, 5, i % 2 ? "#cdb98f" : "#bba67c"] as const), [96, 14, 8, 6, "#d8c59c"], [99, 16, 2, 4, APAGADA], [98, 20, 4, 30, "#a8946c"], ...palma(10, 20), ...palma(27, 15)],
  monterrey: (c) => [...pico(95, PISO, 24, c, 0.9), ...pico(109, PISO, 32, c, 0.8), ...torre(2, 9, 30, "#3a3f60"), ...torre(13, 8, 20, "#4a4f72"), ...torre(24, 10, 36, "#3a3f60")],
  cdmx: () => [[97, 46, 9, 4, "#cdb98f"], [100, 16, 3, 30, "#e6d7b4"], [99, 13, 5, 3, "#e8c15a"], [101, 9, 1, 4, "#e8c15a"], [98, 11, 3, 1, "#e8c15a"], [102, 11, 3, 1, "#e8c15a"], ...torre(109, 10, 26, "#3a3f60"), ...torre(84, 9, 20, "#4a4f72"), ...torre(4, 9, 36, "#3a3f60"), [8, 8, 1, 6, "#8a8a99"], ...torre(15, 10, 22, "#4a4f72"), ...torre(27, 10, 28, "#3a3f60")],
  puebla: (c) => [...pico(100, PISO, 36, c, 1), ...pico(100, 25, 11, PAPEL, 1), [99, 10, 4, 3, "#d8d2c4"], [5, 26, 6, 24, "#e0a64a"], [21, 26, 6, 24, "#e0a64a"], ...pico(8, 26, 5, "#2f7f9a", 0.7), ...pico(24, 26, 5, "#2f7f9a", 0.7), [11, 34, 10, 16, "#c9785a"], ...pico(16, 34, 5, "#e8c15a", 1), [14, 42, 4, 8, "#5a3a2a"]],
  queretaro: () => [...[0, 82].flatMap((a): R[] => [[a, 27, 38, 3, "#d8b58a"], ...[0, 1, 2, 3, 4].flatMap((i): R[] => [[a + i * 8, 30, 3, 20, "#c9a070"], [a + 3 + i * 8, 30, 1, 2, "#c9a070"], [a + 7 + i * 8, 30, 1, 2, "#c9a070"]])])],
  leon: () => [[86, 29, 28, 5, "#e6d7b4"], [86, 34, 7, 16, "#d9c7a0"], [107, 34, 7, 16, "#d9c7a0"], [85, 27, 30, 2, "#f6f3ec"], [96, 23, 8, 4, "#e8c15a"], [102, 20, 5, 4, "#e8c15a"], [101, 19, 2, 5, "#b5793a"], [94, 21, 1, 4, "#e8c15a"], ...casa(4, 11, 11, PASTEL[0], "#4a3a4a"), ...casa(20, 13, 9, PASTEL[1], "#4a3a4a")],
  tijuana: () => [...([[84, 24, 2, 26], [86, 17, 2, 9], [88, 13, 3, 6], [91, 11, 5, 3], [96, 10, 8, 2], [104, 11, 5, 3], [109, 13, 3, 6], [112, 17, 2, 9], [114, 24, 2, 26]] as const).map(([x, y, w, h]) => [x, y, w, h, "#c9ced8"] as const), [98, 16, 4, 4, PAPEL], [99, 17, 1, 2, "#1c1c26"], [99, 12, 1, 4, "#8a8a99"], ...[0, 1, 2, 3].flatMap((i): R[] => [[2 + i * 9, 36 + (i % 2) * 5, 8, 14, PASTEL[i + 1]], [5 + i * 9, 40 + (i % 2) * 4, 2, 3, LUZ]])],
  veracruz: () => [[82, 43, 38, 7, "#2f6f8a"], [84, 45, 6, 1, "#5f9fb8"], [96, 47, 7, 1, "#5f9fb8"], [103, 20, 7, 24, PAPEL], [103, 25, 7, 4, "#ff4d5e"], [103, 33, 7, 4, "#ff4d5e"], [102, 17, 9, 3, "#3a3f60"], [105, 14, 3, 3, LUZ], [104, 13, 5, 1, "#3a3f60"], ...palma(9, 21), ...palma(27, 16)],
  toluca: (c) => [...pico(101, PISO, 30, c, 1.3), ...pico(101, 29, 9, PAPEL, 1.3), ...pico(88, PISO, 14, c, 1.1), ...casa(4, 11, 10, PASTEL[3], "#7a4a2a"), ...casa(20, 12, 12, PASTEL[1], "#7a4a2a")],
  luna: () => [[94, 5, 12, 14, "#3f7fd6"], [92, 7, 16, 10, "#3f7fd6"], [95, 7, 5, 4, "#5fd38d"], [101, 11, 5, 4, "#5fd38d"], [96, 14, 3, 2, "#5fd38d"], ...([[8, 6], [20, 14], [31, 4], [40, 22], [52, 7], [66, 4], [74, 12], [84, 24], [114, 26], [14, 28], [4, 20], [112, 5]] as const).map(([x, y]) => [x, y, 1, 1, PAPEL] as const), ...pico(16, PISO, 9, "#55555f", 2), ...pico(106, PISO, 12, "#55555f", 1.8)],
  mar: () => [...[4, 12, 27, 35].flatMap((x, i): R[] => Array.from({ length: 5 + i }, (_, k) => [x + (k % 2), PISO - 3 - k * 3, 2, 3, "#3f9a6a"] as const)), [17, 42, 2, 8, "#ff7a9c"], [14, 44, 2, 4, "#ff7a9c"], [20, 43, 2, 5, "#ff7a9c"], [102, 40, 2, 10, "#ff9d5c"], [98, 42, 2, 5, "#ff9d5c"], [106, 41, 2, 6, "#ff9d5c"], ...([[88, 14, "#ffd23f"], [106, 24, "#ff7a59"], [22, 18, "#7cc6ff"]] as const).flatMap(([x, y, c]): R[] => [[x, y, 6, 3, c], [x + 6, y - 1, 2, 5, c], [x + 1, y + 1, 1, 1, "#0d0d14"]]), ...([[34, 8], [36, 20], [84, 30], [92, 6], [114, 14], [10, 26]] as const).map(([x, y]) => [x, y, 2, 2, "#8fd6de88"] as const)],
};
const DONDE_SEA = (c: string): R[] => [...pico(14, PISO, 16, c, 1.8), ...pico(104, PISO, 20, c, 1.6), ...casa(6, 10, 9, PASTEL[4], "#4a3a4a"), ...casa(22, 11, 11, PASTEL[0], "#4a3a4a"), ...casa(100, 12, 10, PASTEL[2], "#4a3a4a")];
const PIEL = ["#f1c9a5", "#c68a5e", "#a56a43", "#7a4a2c", "#e0b48c"], ROPA = ["#ff7a59", "#7cc6ff", "#ffd23f", "#5fd38d", "#e07bd8", "#f6f3ec", "#b48ae0"];
const persona = (x: number, y: number, i: number): R[] => [[x, y, 2, 2, PIEL[i % 5]], [x, y - 1, 2, 1, i % 3 ? "#1d1720" : "#6b4226"], [x - (i % 2), y + 2, 3, 3, ROPA[(i * 3) % 7]], [x, y + 5, 2, 2, "#2b3350"]];
/** Copos, gotas y papelitos: siempre en el mismo sitio, para que no brinquen cada vez que se actualiza la pantalla. */
const regados = (n: number, paso: number) => Array.from({ length: n }, (_, i) => [(i * paso + 7) % ANCHO, (i * 13 + 3) % (PISO - 4)] as const);

export type Cuadro = NonNullable<Vista["cuadro"]>;
export default function Lugar({ c, color, nombre, aficion, animo, pedido, fiesta = false, foto = false, className = "" }: { c: Cuadro; color: string; nombre: string; aficion: number; animo: number; pedido?: { van: number; de: number } | null; fiesta?: boolean; /** Como sale en el periódico: sin color. */ foto?: boolean; className?: string }) {
  const k = CIELO[c.clima] ?? CIELO.normal, prendidas = Math.max(1, Math.round((animo / 100) * 6)), fila = fiesta ? 0 : Math.min(8, Math.round(aficion / 11)), cajas = pedido ? Math.min(10, Math.floor((pedido.van / pedido.de) * 10)) : 0;
  const ventanas: R[] = (c.bodega ? [[42, 35, 3, 2], [48, 35, 3, 2], [54, 35, 3, 2], [60, 35, 3, 2], [66, 35, 3, 2], [72, 35, 3, 2]] as const : [[45, 42, 10, 7], [65, 42, 10, 7], [46, 31, 3, 4], [71, 31, 3, 4], [53, 31, 3, 4], [64, 31, 3, 4]] as const).map((v, i) => [...v, fiesta || i < prendidas ? LUZ : APAGADA] as const);
  const todo: R[] = [
    ...k.bandas.map((b, i) => [0, i * 13, ANCHO, 13, b] as const), ...(LEJOS[c.lugar] ?? DONDE_SEA)(k.lejos), [0, PISO, ANCHO, ALTO - PISO, k.piso], [0, PISO, ANCHO, 1, "#00000033"],
    // El local, con su toldo del color de la empresa y lo que venden en el techo.
    ...(c.bodega ? [...BODEGA(color), ...ventanas] : [[42, 28, 36, 22, "#3b3450"], [41, 27, 38, 1, "#6a5d88"], ...ventanas, [57, 41, 6, 9, "#5a3a2a"], [61, 45, 1, 1, LUZ], ...Array.from({ length: 12 }, (_, i) => [42 + i * 3, 37, 3, i % 2 ? 4 : 3, i % 2 ? PAPEL : color] as const)] as R[]),
    // Diez cajas son el pedido completo.
    ...Array.from({ length: cajas }, (_, i): R[] => { const f = i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3, n = i - [0, 4, 7, 9][f], x = 14 + f * 3 + n * 6, y = PISO - 5 - f * 5; return [[x, y, 5, 5, "#c4a882"], [x, y, 5, 1, "#94702f"], [x + 2, y, 1, 3, "#94702f"]]; }).flat(),
    ...Array.from({ length: fila }, (_, i) => persona(82 + i * 4, PISO - 5 + (i % 2), i)).flat(),
    ...(fiesta ? [...Array.from({ length: 24 }, (_, i) => persona(2 + i * 5, PISO + (i % 3), i + 1)).flat(), ...Array.from({ length: 20 }, (_, i) => [i * 6 + 2, 10 + [0, 1, 2, 1][i % 4], 2, 2, ROPA[i % 7]] as const), [0, 9, ANCHO, 1, "#f6f3ec66"] as const] : []),
  ];
  const cae = fiesta ? regados(26, 37).map(([x, y], i) => [x, y, 1, 2, ROPA[i % 7]] as const) : c.clima === "frio" ? regados(30, 41).map(([x, y]) => [x, y, 1, 1, PAPEL] as const) : c.clima === "lluvia" ? regados(26, 29).map(([x, y]) => [x, y, 1, 3, "#8fc6e8aa"] as const) : [];
  const que = [`${nombre} hoy`, fila ? `${fila} ${fila === 1 ? "persona" : "personas"} en la fila` : "", `${prendidas} de 6 ventanas prendidas`, pedido ? `${cajas} de 10 cajas del pedido` : ""].filter(Boolean).join(", ");
  const pinta = (x: readonly R[]) => x.map(([a, b, w, h, f], i) => <rect key={i} x={a} y={b} width={w} height={h} fill={f} />);
  return <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" style={{ "--club": color } as CSSProperties} role="img" aria-label={fiesta ? (c.bodega ? `El día del tráiler en ${nombre}` : `La fiesta, con el puesto de ${nombre}`) : que} className={`block w-full ${foto ? "contrast-125 grayscale" : ""} ${className}`}>
    {pinta(todo)}
    <g transform="translate(54 15)">{producto(c.dibujo).flatMap((f, y) => [...f].map((t, x) => (t === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} style={{ fill: TINTAS[t] }} />)))}</g>
    {cae.length > 0 && <g className="lg-cae">{pinta(cae)}<g transform={`translate(0 ${-PISO})`}>{pinta(cae)}</g></g>}
    <style>{`@media (prefers-reduced-motion:no-preference){.lg-cae{animation:lg-cae ${c.clima === "lluvia" && !fiesta ? 1.2 : 7}s linear infinite}}@keyframes lg-cae{to{transform:translateY(${PISO}px)}}`}</style>
  </svg>;
}
