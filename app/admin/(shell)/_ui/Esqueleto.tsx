import { Spinner } from "./Button";

/** Lo que se ve al momento de tocar una sección, mientras llegan sus datos (loading.tsx de cada carpeta). */
export default function Esqueleto() {
  return <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8" aria-busy="true">
    <p role="status" className="flex items-center gap-2 text-xs font-semibold text-[#76582f]"><Spinner className="h-4 w-4" /> Cargando…</p>
    <div aria-hidden="true">
      <div className="ad-hueso mt-3 h-8 w-56 max-w-[70%]" />
      <div className="ad-hueso mt-3 h-4 w-80 max-w-[90%]" />
      <div className="mt-6 flex gap-2"><div className="ad-hueso h-10 w-32" /><div className="ad-hueso h-10 w-28" /></div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="ad-hueso h-32" />)}</div>
    </div>
  </div>;
}
