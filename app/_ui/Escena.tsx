import { ALTO, ANCHO, LADO, escena, type Dibujo, type Fondo, type Cuadro } from "@/lib/articulos/portada";

const trazo = (cs: Cuadro[]) => cs.map((c) => `M${c.x} ${c.y}h${LADO - 0.4}v${LADO - 0.4}h-${LADO - 0.4}z`).join("");

/**
 * Dibujo de pixeles del producto, con el mismo estilo y movimiento que las portadas del blog (se anima al pasar el mouse
 * sobre el `group` que lo contiene). Decorativo: el texto de al lado dice lo mismo. `transicion` = nombre para que el
 * dibujo crezca de una página a la otra; no puede repetirse en la misma página.
 */
export default function Escena({ dibujo, clave = dibujo, fondo, transicion, className = "" }: { dibujo: Dibujo; clave?: string; fondo?: Fondo; transicion?: string; className?: string }) {
  const p = escena(dibujo, clave, fondo);
  return <div aria-hidden="true" className={`blog-portada relative overflow-hidden ${className}`} style={{ backgroundColor: p.fondo, ...(transicion ? { viewTransitionName: `escena-${transicion}` } : {}) }}>
    <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
      {p.piezas.map((c, i) => <path key={i} d={trazo(c)} fill={c[0].c} className={i % 2 ? "blog-pieza" : "blog-pieza blog-pieza--sube"} />)}
      <g className="blog-portada__dibujo">
        <path d={trazo(p.dibujo.filter((c) => c.c === p.a))} fill={p.a} />
        <path d={trazo(p.dibujo.filter((c) => c.c === p.b))} fill={p.b} className="blog-latido" />
      </g>
    </svg>
  </div>;
}

/** Paso animado entre páginas (solo CSS): va en cada página que participa, no en globals.css. */
export function PasoAnimado() {
  return <style>{`@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}::view-transition-group(*){animation-duration:.42s;animation-timing-function:cubic-bezier(.16,1,.3,1)}::view-transition-old(root),::view-transition-new(root){animation-duration:.22s}}`}</style>;
}
