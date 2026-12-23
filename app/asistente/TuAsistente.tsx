"use client";

import Link from "next/link";
import { trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import { incluidoEn, textoLleva, type Perfil, type Sugerencia } from "@/lib/asistente/perfil";
import { PLANES, PRECIO_LISTA, descuentoLanzamiento, mxn, type PlanId } from "@/lib/asistente/planes";

const display = "font-[family-name:var(--font-display)]";

/** El plan que le toca, con sus razones, y el botón a WhatsApp con su negocio ya cargado. */
export function PlanSugerido({ perfil, sugerencia, precios, plan, onPlan, onWhatsapp, onPagar }: {
  perfil: Perfil; sugerencia: Sugerencia; precios: Record<PlanId, number>; plan: PlanId; onPlan: (p: PlanId) => void; onWhatsapp: () => void; onPagar: () => void;
}) {
  const elegido = PLANES.find((p) => p.id === plan)!, desc = descuentoLanzamiento(plan, precios[plan]), faltan = perfil.lleva.filter((l) => !incluidoEn(l, plan));
  return <section aria-label="Tu plan" data-larga="" className="rounded-2xl bg-[#f6f3ec] p-4 text-[#0d0d14] shadow-[6px_6px_0_#00f2ff] sm:p-7">
    <ul className="as-corto mb-3 space-y-1 text-sm leading-snug text-zinc-800">{sugerencia.motivos.slice(0, 2).map((m) => <li key={m} className="flex gap-2"><span aria-hidden="true" className="text-[#007f89]">→</span>{m}</li>)}</ul>
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Plan">
      {PLANES.map((p) => <button key={p.id} type="button" role="radio" aria-checked={plan === p.id} onClick={() => { onPlan(p.id); trackAsistentePaso("plan", { plan: p.id }); }}
        className={`mi-press min-h-14 rounded-xl border px-1 py-1.5 text-center transition-colors ${plan === p.id ? "border-[#0d0d14] bg-white shadow-[3px_3px_0_#c4a882]" : "border-[#0d0d14]/20"}`}>
        <span className={`${display} block text-sm font-bold sm:text-base`}>{p.nombre}</span><span className="block text-xs text-zinc-600">{mxn(precios[p.id])}</span></button>)}
    </div>
    <p className="mt-4 flex flex-wrap items-baseline gap-x-2">{desc > 0 && <span className="text-base text-zinc-500 line-through decoration-[#c4a882] decoration-2">{mxn(PRECIO_LISTA[plan])}</span>}<span className="text-3xl font-bold">{mxn(precios[plan])}</span><span className="text-xs text-zinc-600">al mes, IVA incluido</span>{desc > 0 && <span className="rounded bg-[#c4a882] px-2 py-0.5 text-xs font-bold">−{desc}%</span>}</p>
    <ul className="mt-2 space-y-1 text-[13px] leading-snug text-zinc-800 sm:text-sm">{elegido.resumen.map((r) => <li key={r}>✓ {r}</li>)}<li>✓ {elegido.personas}. {elegido.soporte}</li></ul>
    {faltan.length > 0 && <p className="mt-1.5 text-xs text-zinc-600">Este plan no trae: {faltan.map((l) => textoLleva(l, perfil).nombre.toLowerCase()).join(", ")}.</p>}
    <button type="button" onClick={onWhatsapp} className="mi-tecla mi-cta mt-4 flex min-h-14 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-[15px] font-bold sm:text-base">Probar {elegido.nombre} 5 días gratis <span aria-hidden="true" className="mi-flecha">→</span></button>
    <p className="mt-3 text-center text-[11px] text-zinc-600">Sin tarjeta. Se abre WhatsApp y tu negocio ya llega cargado.</p>
    <p className="flex flex-wrap justify-center gap-x-5 text-sm font-semibold"><button type="button" onClick={onPagar} className="min-h-11 underline underline-offset-4">Contratarlo de una vez</button><Link href="/asistente/planes" className="grid min-h-11 place-items-center underline underline-offset-4">Comparar planes</Link></p>
  </section>;
}
