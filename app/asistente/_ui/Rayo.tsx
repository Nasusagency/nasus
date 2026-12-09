/** El rayo de Nasus Assistant. Sirve en servidor y cliente (sin estado). */
export const TRAZO_RAYO = "M13 2 4 14h6l-1 8 9-12h-6z";

export default function Rayo({ className = "", modo = "fijo", relleno = false }: { className?: string; modo?: "fijo" | "dibuja" | "carga"; relleno?: boolean }) {
  const anim = modo === "dibuja" ? "nt-rayo-trazo" : modo === "carga" ? "nt-rayo-trazo nt-rayo-carga" : "";
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d={TRAZO_RAYO} className={anim} fill={relleno ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" pathLength={1} />
  </svg>;
}

/** Pantalla de carga del tablero: el rayo que se dibuja y una barra corta. */
export function CargaRayo({ texto = "Cargando" }: { texto?: string }) {
  return <div role="status" aria-live="polite" className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-[#00f2ff]">
    <Rayo modo="carga" className="nt-brillo h-12 w-12" />
    <div className="h-[2px] w-32 overflow-hidden rounded bg-white/10"><div className="nt-barra h-full w-1/3 bg-[#00f2ff]" /></div>
    <p className="font-[family-name:var(--font-display)] text-[11px] font-semibold uppercase tracking-[.3em] text-zinc-500">{texto}</p>
  </div>;
}
