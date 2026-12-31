/** Las cosas de El trueque, en ocho por ocho: así se reconocen de un vistazo. */
const COSAS: Record<string, readonly [color: string, dibujo: string]> = {
  llave: ["#e8c15a", "..###... .#...#.. .#...#.. ..###... ...#.... ...##... ...#.... ...##..."],
  limón: ["#b7d94c", "........ ..####.. .######. ######## ######## .######. ..####.. ........"],
  vela: ["#f6f3ec", "...#.... ...##... ...#.... ..###... ..###... ..###... ..###... .#####.."],
  tornillo: ["#9aa7b5", ".######. .######. ...##... ..###... ...###.. ..###... ...###.. ...#...."],
  botón: ["#ff7a59", "..####.. .######. ##.##.## ######## ######## ##.##.## .######. ..####.."],
  moneda: ["#ffd23f", "..####.. .#....#. #..##..# #...#..# #...#..# #..###.# .#....#. ..####.."],
  pluma: ["#7cc6ff", "......## .....### ....###. ...###.. ..###... .###.... .##..... #......."],
  campana: ["#c4a882", "...##... ..####.. ..####.. ..####.. .######. ######## ...##... ........"],
  piedra: ["#8a8a99", "........ ...###.. ..#####. .####### ######## ######## .######. ........"],
  listón: ["#e07bd8", "##....## ###..### .######. ..####.. .##..##. .#....#. ##....## #......#"],
};
export default function Cosita({ que, className = "h-10 w-10" }: { que: string; className?: string }) {
  const [color, d] = COSAS[que] ?? COSAS.piedra;
  return <svg viewBox="0 0 8 8" shapeRendering="crispEdges" fill={color} aria-hidden="true" className={className}>{d.split(" ").flatMap((r, y) => [...r].map((c, x) => (c === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} /> : null)))}</svg>;
}
