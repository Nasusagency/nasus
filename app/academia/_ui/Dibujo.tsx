import { TINTAS, producto } from "@/lib/academia/dibujos";

/** Un renglón de cuadritos con los iguales juntos: doce piezas en la pantalla no pueden ser mil rectángulos. */
const tramos = (fila: string) => [...fila.matchAll(/([a-z])\1*/g)].map((m) => [m.index, m[0].length, m[1]] as const);

/** Lo que vende la empresa, en cuadritos y con su color. Con `filas`, una pieza en particular (o una que salió mal). */
export default function Dibujo({ id = "", filas, className = "h-12 w-12" }: { id?: string; filas?: readonly string[]; className?: string }) {
  return <svg viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true" className={className}>
    {(filas ?? producto(id)).flatMap((f, y) => tramos(f).map(([x, n, c]) => <rect key={`${x}-${y}`} x={x} y={y} width={n + 0.02} height={1.02} style={{ fill: TINTAS[c] ?? TINTAS.s }} />))}</svg>;
}
