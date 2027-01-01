import type { Rostro } from "@/lib/academia/juegos";
import Dibujo from "./Dibujo";

/** Caras de pixeles: los personajes de la historia siempre se ven igual y cada jugador sale de su apodo. Todas inventadas. */
type Corte = "corto" | "largo" | "chongo" | "calvo" | "gorra" | "rizado" | "casco";
type Rasgos = { piel: string; pelo: string; ropa: string; corte: Corte; tocado?: string; bigote?: true; barba?: true; lentes?: string; audifonos?: true; banda?: string; detalle?: string; cejas?: true };
type Caja = [x: number, y: number, ancho: number, alto: number, color: string];
const TINTA = "#0d0d14", CIAN = "#00f2ff", DORADO = "#c4a882", PAPEL = "#f6f3ec", CLUB = "club";
const PIEL = ["#f1c9a5", "#e0b48c", "#c68a5e", "#a56a43", "#7a4a2c"], PELO = ["#1d1720", "#3a2418", "#6b4226", "#b5793a", "#8a2f2f"];

const CORTES: Record<Corte, (p: string, t: string) => Caja[]> = {
  corto: (p) => [[3, 2, 6, 1, p], [2, 3, 8, 1, p], [2, 4, 1, 1, p], [9, 4, 1, 1, p]],
  largo: (p) => [[3, 1, 6, 1, p], [2, 2, 8, 2, p], [2, 4, 1, 6, p], [9, 4, 1, 6, p]],
  chongo: (p) => [[5, 0, 2, 1, p], [4, 1, 4, 1, p], [2, 2, 8, 2, p], [2, 4, 1, 2, p], [9, 4, 1, 2, p]],
  calvo: (p) => [[2, 4, 1, 3, p], [9, 4, 1, 3, p]],
  gorra: (p, t) => [[3, 1, 6, 2, t], [2, 3, 9, 1, t], [2, 4, 1, 1, p], [9, 4, 1, 1, p]],
  rizado: (p) => [[3, 1, 1, 1, p], [5, 1, 2, 1, p], [8, 1, 1, 1, p], [2, 2, 8, 2, p], [1, 3, 1, 2, p], [10, 3, 1, 2, p], [2, 4, 1, 1, p], [9, 4, 1, 1, p]],
  casco: (_p, t) => [[4, 1, 4, 1, t], [2, 2, 8, 1, t], [1, 3, 10, 1, t]],
};
const GENTE: [RegExp, Rasgos][] = [
  [/don rubén/i, { piel: PIEL[1], pelo: "#d8d8de", ropa: "#2b3350", corte: "calvo", bigote: true, detalle: DORADO }],
  [/mercedes/i, { piel: PIEL[2], pelo: "#b9b9c4", ropa: PAPEL, corte: "chongo", lentes: DORADO, detalle: DORADO }],
  [/karla/i, { piel: PIEL[2], pelo: PELO[0], ropa: "#007f89", corte: "largo", audifonos: true }],
  [/\btavo/i, { piel: PIEL[3], pelo: PELO[0], ropa: CLUB, corte: "corto", barba: true, detalle: PAPEL }],
  [/cometa/i, { piel: PIEL[2], pelo: "#e8c15a", ropa: CLUB, corte: "rizado" }],
  [/abuela/i, { piel: PIEL[3], pelo: PAPEL, ropa: "#7a4a8c", corte: "chongo", lentes: "#b9b9c4" }],
  [/\bnico\b/i, { piel: PIEL[3], pelo: PELO[1], ropa: CLUB, corte: "corto" }],
  [/doctora/i, { piel: PIEL[1], pelo: PELO[1], ropa: PAPEL, corte: "largo", detalle: CIAN }],
  [/ramiro/i, { piel: PIEL[3], pelo: PELO[1], ropa: "#4a5a7a", corte: "gorra", tocado: "#8b8fa3", bigote: true }],
  [/lupita/i, { piel: PIEL[2], pelo: PELO[0], ropa: CLUB, corte: "largo", banda: PAPEL }],
  [/protección civil/i, { piel: PIEL[2], pelo: PELO[0], ropa: "#ff9d3c", corte: "casco", tocado: "#ff9d3c", detalle: PAPEL }],
  [/apuestas/i, { piel: PIEL[0], pelo: PELO[0], ropa: "#7d2a5a", corte: "corto", lentes: TINTA, detalle: "#e8c15a" }],
  [/seguridad/i, { piel: PIEL[2], pelo: PELO[0], ropa: "#2a2a38", corte: "chongo", detalle: PAPEL }],
  [/dueño del estadio/i, { piel: PIEL[1], pelo: PELO[1], ropa: "#6b4b2a", corte: "calvo", barba: true }],
  [/fotógrafo/i, { piel: PIEL[2], pelo: PELO[0], ropa: "#3d5a4a", corte: "gorra", tocado: "#2b3350" }],
  [/limpieza/i, { piel: PIEL[3], pelo: PELO[0], ropa: "#3d7a6a", corte: "chongo", banda: CIAN }],
];
/** La gente de una empresa: el nombre cambia con el lugar, pero cada papel se reconoce. La piel y el pelo salen del nombre. */
const PAPELES: [RegExp, Partial<Rasgos> & { corte: Corte }][] = [
  [/^lupe\b/i, { piel: PIEL[3], pelo: PELO[0], ropa: "#ff9d3c", corte: "chongo", banda: PAPEL }],
  [/^beto\b/i, { piel: PIEL[2], pelo: PELO[1], ropa: "#2f6fe0", corte: "gorra", tocado: "#e8c15a" }],
  [/^la tía/i, { piel: PIEL[1], pelo: "#b9b9c4", ropa: "#d23b3b", corte: "rizado", lentes: TINTA, detalle: "#e8c15a" }],
  [/^chela\b/i, { piel: PIEL[3], pelo: "#b9b9c4", ropa: "#3d7a6a", corte: "chongo", lentes: DORADO }], [/^mateo\b/i, { piel: PIEL[2], pelo: PELO[0], ropa: "#7cc6ff", corte: "rizado" }],
  [/^nely\b/i, { piel: PIEL[2], pelo: PELO[2], ropa: "#ff9d3c", corte: "largo", banda: "#007f89" }], [/^meche\b/i, { piel: PIEL[1], pelo: PELO[4], ropa: "#7a4a8c", corte: "rizado", audifonos: true }],
  [/^iván\b/i, { piel: PIEL[0], pelo: PELO[0], ropa: "#2b3350", corte: "corto", lentes: PAPEL }], [/^contador\b/i, { piel: PIEL[1], pelo: "#b9b9c4", ropa: "#4a5a7a", corte: "corto", barba: true, lentes: DORADO, detalle: PAPEL }],
  [/^doña elvira/i, { piel: PIEL[2], pelo: PAPEL, ropa: "#8a2f5a", corte: "chongo", lentes: "#b9b9c4" }], [/^licenciada/i, { piel: PIEL[2], pelo: PELO[0], ropa: "#2b3350", corte: "largo", detalle: "#e8c15a" }],
  [/^ingeniero/i, { piel: PIEL[2], pelo: PELO[1], ropa: PAPEL, corte: "casco", tocado: "#e8c15a", bigote: true }], [/^(?:don )?chema/i, { piel: PIEL[3], pelo: "#d8d8de", ropa: "#5a6b3a", corte: "gorra", tocado: "#7a4a2c", bigote: true }],
  [/^toño/i, { piel: PIEL[3], pelo: PELO[0], ropa: "#ff9d3c", corte: "corto", bigote: true }], [/^mari(?:,|$)/i, { piel: PIEL[2], pelo: PELO[4], ropa: "#ff9d3c", corte: "largo" }],
  [/^tito ondas/i, { piel: PIEL[1], pelo: "#00f2ff", ropa: "#8a4bd0", corte: "rizado", lentes: PAPEL }], [/81 años/, { piel: PIEL[1], pelo: PAPEL, ropa: "#2fa85a", corte: "chongo", lentes: "#b9b9c4" }],
  [/^la comandante/i, { ropa: PAPEL, corte: "casco", tocado: PAPEL, detalle: CIAN }], [/^la capitana/i, { ropa: "#2b3350", corte: "gorra", tocado: PAPEL, detalle: DORADO }],
  [/, de la fiesta$/i, { ropa: "#8a2f5a", corte: "chongo", lentes: DORADO, detalle: DORADO }], [/, de el diario$/i, { ropa: "#c68a3e", corte: "largo", detalle: PAPEL }],
  [/el de enfrente$/i, { ropa: "#d23b3b", corte: "corto", bigote: true, detalle: "#e8c15a" }], [/, inspectora$/i, { ropa: "#2b3350", corte: "chongo", lentes: PAPEL, detalle: PAPEL }],
  [/el proveedor$/i, { ropa: "#5a6b3a", corte: "gorra", tocado: "#7a4a2c", barba: true }], [/, 8 años$/i, { ropa: "#e8c15a", corte: "largo", banda: "#ff4d5e" }],
  [/^una (?:llamada|voz)|^por teléfono/i, { ropa: "#4a5a7a", corte: "corto", audifonos: true }],
];
const ELLA = /^(?:doña |maricela)|^(?:una|la|otra) (?:señorita|encargada|señora|vecina|maestra|muchacha|clienta|encuestadora|estudiante|abuelita|directora|amiga|hija|niña)/i, EL = /^don |^(?:un|el) (?:hijo|chofer|señor|vecino|músico|papá|cliente|muchacho|repartidor|cartero|inspector|electricista|dueño|niño|curioso|del agua|de la tienda)/i;
const QUIEN_SEA = /^(?:alguien|una persona|dos personas|dos del taller|doce vecinas|un grupo|quien |los hermanos|los nietos|(?:dos|diez|veinte|treinta) (?:del almacén|clientes|niños))/i, CALLE = ["#4a5a7a", "#7a4a8c", "#3d7a6a", "#7d5a3a", "#5a6b3a", "#7d3a4a"];
/** Lo que ya tiene su dibujo de doce por doce en `dibujos.ts`. */
const YA_HAY: readonly (readonly [RegExp, string])[] = [[/camion|camión|montacargas/i, "camioneta"], [/paloma/i, "paloma"], [/bocina/i, "bocina"], [/^el reloj|seis de la tarde|^mañana/i, "reloj"], [/pasillo|anaquel|mesa de surtido|^el almacén|casco/i, "caja"]];
/** Cuando quien habla no es una persona: algo que se oye, un papel, un animal o el celular. Lo primero es lo que se oye en un lugar. */
const COSAS: [RegExp, string[]][] = [
  [/^(?:en|junto a|junto al|afuera de) |silencio/i, ["............", "............", "..########..", ".##########.", ".##oo##oo##.", ".##oo##oo##.", ".##########.", "..########..", "...##.......", "..##........", "............", "............"]],
  [/gato/i, ["............", ".s......s...", ".ss....ss...", ".ssssssss...", ".sgsssgss...", ".ssssssss...", ".sssrrsss.s.", "..ssssss..s.", "..ssssssss..", ".sssssssss..", ".ss.ss.ss...", "............"]],
  [/perro/i, ["............", ".mm....mm...", ".mmmmmmmm...", ".mmommomm...", ".mmmmmmmm...", "..mmoomm....", "..mrrrmm..m.", "...mmmmmmmm.", "...mmmmmmm..", "...mm...mm..", "...mm...mm..", "............"]],
  [/^bertha|cable|refrigerador/i, ["............", "..ssssssss..", "..swwwwwws..", "..swgwwrws..", "..swwwwwws..", ".aaaaaaaaaa.", ".aaoooooaaa.", ".aaoooooaaa.", ".aaaaaaaaaa.", ".s##s##s##s.", "..ss....ss..", "............"]],
  [/postal|foto/i, ["............", "############", "#zzzzzzz##z#", "#zzzgzzz##z#", "#zzgggzzzzz#", "#zzzmzzzzzz#", "#zzzmzzzzzz#", "#zzzmzzwwzz#", "############", "############", "............", "............"]],
  [/banco|cuenta de la empresa|caja de la tienda/i, ["............", "...######...", "..########..", ".###oooo###.", ".###o######.", ".###oooo###.", ".######o###.", ".###oooo###.", "..########..", "...######...", "............", "............"]],
  [/carta|sobre|aviso|seguro/i, ["............", "............", "wwwwwwwwwwww", "wowwwwwwwwow", "wwowwwwwwoww", "wwwowwwwowww", "wwwwowwowwww", "wwwwwoowwwww", "wwwwwwwwwwww", "wwwwwwwwwwww", "............", "............"]],
  [/^(?:el|la|una) (?:taller|tienda|bodega|puerta|plaza|puesto|mostrador|pared|cadena|entrada|patio|calle|pastelería)|^casa ruiz|negocio que|hospital|escuela|local|oficina/i, ["............", ".aaaaaaaaaa.", ".awawawawaa.", ".wawawawaww.", ".##########.", ".#zz#oo#zz#.", ".#zz#oo#zz#.", ".####oo####.", ".#zz#oo#zz#.", ".#zz#oo#zz#.", ".####oo####.", "............"]],
  [/correo|mensaje|publicación|celular|tel[eé]fono|número|comentario|rese|pantalla|cámara|calculadora|internet|seguridad/i, ["............", "...######...", "...#oooo#...", "...#oooo#...", "...#oooo#...", "...#oooo#...", "...#oooo#...", "...#oooo#...", "...######...", "...##oo##...", "...######...", "............"]],
  [/recibo|acuerdo|\bnotas?\b|papel|lista|imprenta|nadie más|contrato|hoja|libreta|calendario|recado|buzón|cuaderno|escritorio|lo que pasó|diario/i, ["............", "..######....", "..#oooo##...", "..#oooooo#..", "..#o####o#..", "..#oooooo#..", "..#o####o#..", "..#oooooo#..", "..#o##ooo#..", "..#oooooo#..", "..########..", "............"]],
  [/cama/i, ["............", "............", "ww..........", "ww..........", "wwssssssssss", "wwssssssssss", "wwaaaaaaaaaa", "wwaaaaaaaaaa", "############", "##........##", "##........##", "............"]],
  [/silla/i, ["..##........", "..##........", "..##........", "..##........", "..##........", "..########..", "..########..", "..##....##..", "..##....##..", "..##....##..", "..##....##..", "............"]],
  [/campana/i, ["............", ".....##.....", "....####....", "...######...", "...######...", "...######...", "..########..", ".##########.", "............", ".....##.....", "............", "............"]],
  [/caj|tablero|reparto|pedido|costal/i, ["............", "############", "#oooo##oooo#", "############", ".aaaaooaaaa.", ".aaaaooaaaa.", ".aaaaaaaaaa.", ".aaaaaaaaaa.", ".aaaaawwwaa.", ".aaaaawowaa.", ".aaaaawwwaa.", "............"]],
  [/./, ["............", "............", "..########..", ".##########.", ".##oo##oo##.", ".##oo##oo##.", ".##########.", "..########..", "...##.......", "..##........", "............", "............"]],
];
const suma = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return (h ^ (h >>> 15)) >>> 0; };
/** Un color por letra; lo que no está aquí es dorado. */
const COLOR: Record<string, string> = { o: TINTA, w: PAPEL, s: "#8a8a99", g: "#5fd38d", r: "#ff4d5e", m: "#a56a43", z: "#7cc6ff" };
const CORTES_DE = { ella: ["largo", "chongo", "rizado"], el: ["corto", "calvo", "gorra", "rizado"], sea: ["corto", "largo", "chongo", "rizado", "gorra"] } as const;
/** Quien pasa por la empresa: siempre con la misma cara. */
function deCalle(de: string): Rasgos | null {
  const p = PAPELES.find(([re]) => re.test(de))?.[1], h = suma(de), q = ELLA.test(de) ? "ella" : EL.test(de) ? "el" : QUIEN_SEA.test(de) ? "sea" : null;
  if (p) return { piel: PIEL[h % 5], pelo: PELO[(h >>> 4) % 5], ropa: CALLE[0], ...p };
  if (!q) return null;
  const c = CORTES_DE[q], mayor = /mayor|abuelita/i.test(de);
  return { piel: PIEL[h % 5], pelo: mayor ? "#c9c9d4" : PELO[(h >>> 4) % 5], ropa: CALLE[(h >>> 12) % 6], corte: c[(h >>> 8) % c.length], tocado: "#3d4a7a", ...((h >>> 16) % 3 === 0 ? { lentes: "#b9b9c4" } : {}), ...(q === "el" && !/niño|muchacho/i.test(de) && (h >>> 18) % 3 === 0 ? { bigote: true } : {}) };
}
function deApodo(apodo: string): Rasgos {
  const h = suma(apodo.toLowerCase());
  return { piel: PIEL[h % 5], pelo: PELO[(h >>> 4) % 5], ropa: CLUB, corte: (["corto", "largo", "chongo", "rizado", "gorra"] as const)[(h >>> 8) % 5], tocado: PAPEL, ...((h >>> 12) % 4 === 0 ? { lentes: PAPEL } : {}) };
}
/** Las caras de Retrato hablado: colores que se pueden decir en voz alta y que no se confunden entre sí. */
const DECIR = { pelo: ["#1d1720", "#7a4a24", "#e8c15a", "#c2452d", "#c9c9d4"], ropa: ["#d23b3b", "#2f6fe0", "#2fa85a", "#e8c15a", PAPEL, "#8a4bd0"], corte: ["corto", "largo", "chongo", "calvo", "gorra", "rizado"] } as const;
const deRostro = (r: Rostro): Rasgos => ({
  piel: PIEL[r.piel], pelo: DECIR.pelo[r.pelo], ropa: DECIR.ropa[r.ropa], corte: DECIR.corte[r.corte], tocado: "#3d4a7a", cejas: true,
  ...(r.barba === 1 ? { bigote: true } : r.barba === 2 ? { barba: true } : {}), ...(r.lentes ? { lentes: r.lentes === 1 ? PAPEL : TINTA } : {}), ...(r.banda ? { banda: CIAN } : {}),
});

export default function Cara({ de = "", jugador, rostro, color, className = "h-12 w-12" }: { de?: string; jugador?: string | null; rostro?: Rostro; color: string; className?: string }) {
  const r = rostro ? deRostro(rostro) : jugador ? deApodo(jugador) : de.startsWith("«") ? null : GENTE.find(([re]) => re.test(de))?.[1] ?? deCalle(de), marco = `shrink-0 rounded-lg bg-[#2b2b3e] ${className}`;
  if (!r) {
    const ya = /^(?:en|junto|afuera) /i.test(de) ? undefined : YA_HAY.find(([re]) => re.test(de))?.[1]; if (ya) return <span style={{ "--club": color } as React.CSSProperties} className={`${marco} grid place-items-center p-1`}><Dibujo id={ya} className="h-full w-full" /></span>;
    const filas = COSAS.find(([re]) => re.test(de || "-"))![1];
    return <svg viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true" className={marco}>{filas.flatMap((f, y) => [...f].map((c, x) => c === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={c === "a" ? color : COLOR[c] ?? DORADO} />))}</svg>;
  }
  const ropa = r.ropa === CLUB ? color : r.ropa, boca = "#8a4b3a";
  const cajas: Caja[] = [
    [2, 10, 8, 2, ropa], [1, 11, 10, 1, ropa], ...(r.detalle ? [[5, 10, 2, 2, r.detalle] as Caja] : []), [5, 9, 2, 1, r.piel], [3, 3, 6, 6, r.piel], [2, 5, 8, 2, r.piel],
    ...CORTES[r.corte](r.pelo, r.tocado ?? CIAN), ...(r.banda ? [[2, 3, 8, 1, r.banda] as Caja] : []),
    ...(r.cejas ? [[4, 4, 1, 1, r.pelo], [7, 4, 1, 1, r.pelo]] as Caja[] : []), ...(r.barba ? [[3, 7, 6, 2, r.pelo] as Caja] : []), ...(r.bigote ? [[4, 7, 4, 1, r.pelo] as Caja] : []), [5, r.bigote ? 8 : 7, 2, 1, boca],
    ...(r.lentes ? [[3, 5, 6, 1, r.lentes] as Caja] : []),
    ...(r.audifonos ? [[3, 0, 6, 1, CIAN], [2, 1, 1, 2, CIAN], [9, 1, 1, 2, CIAN], [1, 4, 1, 3, CIAN], [10, 4, 1, 3, CIAN]] as Caja[] : []),
  ];
  return <svg viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true" className={marco}>
    {cajas.map(([x, y, w, h, c], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={c} />)}
    {r.lentes !== TINTA && <g className="ac-ojos" style={{ animationDelay: `${-(suma(jugador ?? de) % 50) / 10}s` }}><rect x={4} y={5} width={1} height={1} fill={TINTA} /><rect x={7} y={5} width={1} height={1} fill={TINTA} /></g>}
  </svg>;
}
