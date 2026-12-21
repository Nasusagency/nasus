import { ALTO, ANCHO, LADO, portada } from "@/lib/articulos/portada";
import type { Articulo } from "@/lib/articulos/core";

/** Un solo trazo por color: mucho más ligero que un <rect> por pixel. */
const trazo = (cs: { x: number; y: number }[]) => cs.map((c) => `M${c.x} ${c.y}h${LADO - 0.4}v${LADO - 0.4}h-${LADO - 0.4}z`).join("");

/**
 * Portada del artículo: su imagen si trae una; si no, el dibujo de su tema.
 * `transicion` le da nombre para que, al abrir el artículo, la portada de la
 * lista crezca hasta la de la página (View Transitions, solo CSS).
 */
export function Portada({ a, transicion = true, prioridad = false, className = "" }: { a: Articulo; transicion?: boolean; prioridad?: boolean; className?: string }) {
  const p = portada(a);
  return <div className={`blog-portada relative overflow-hidden ${className}`} style={{ backgroundColor: p.fondo, ...(transicion ? { viewTransitionName: `portada-${a.slug}` } : {}) }}>
    {a.imagen
      // eslint-disable-next-line @next/next/no-img-element -- ya viene recortada y comprimida (npm run articulo:portada)
      ? <img src={a.imagen} alt={a.imagenAlt} width={1600} height={900} loading={prioridad ? "eager" : "lazy"} fetchPriority={prioridad ? "high" : undefined} className="blog-portada__dibujo h-full w-full object-cover" />
      : <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="block h-full w-full">
        {p.piezas.map((c, i) => <path key={i} d={trazo(c)} fill={c[0].c} className={i % 2 ? "blog-pieza" : "blog-pieza blog-pieza--sube"} />)}
        <g className="blog-portada__dibujo">
          {p.versus
            ? <g fontFamily="var(--font-display)" fontWeight="700" textAnchor="middle">
              <text x="80" y="26" fontSize="8" fill={p.a}>{p.versus.nombre}</text>
              <text x="80" y="51" fontSize="29" fill={p.b}>{p.versus.nuevo}</text>
              <text x="80" y="71" fontSize="18" fill="none" stroke={p.a} strokeWidth="0.6">{p.versus.anterior}</text>
            </g>
            : <>
              <path d={trazo(p.dibujo.filter((c) => c.c === p.a))} fill={p.a} />
              <path d={trazo(p.dibujo.filter((c) => c.c === p.b))} fill={p.b} className="blog-latido" />
            </>}
        </g>
      </svg>}
  </div>;
}
