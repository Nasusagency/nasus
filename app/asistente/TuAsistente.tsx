"use client";

import Link from "next/link";
import { useState } from "react";
import { trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import Escena from "@/app/_ui/Escena";
import { giroDe, incluidoEn, textoLleva, type Perfil, type Sugerencia } from "@/lib/asistente/perfil";
import { PLANES, PRECIO_LISTA, descuentoLanzamiento, mxn, type PlanId } from "@/lib/asistente/planes";
import Demo from "./Demo";

const display = "font-[family-name:var(--font-display)]";

/** Lo que Nasus Assistant lleva de ESTE negocio, su chat de prueba y el plan que le toca, con sus razones. */
export default function TuAsistente({ perfil, sugerencia, producto, precios, onWhatsapp, onPagar }: {
  perfil: Perfil; sugerencia: Sugerencia; producto: string | null; precios: Record<PlanId, number>; onWhatsapp: (p: PlanId, lugar: string) => void; onPagar: (p: PlanId) => void;
}) {
  const [plan, setPlan] = useState<PlanId>(sugerencia.id);
  const elegido = PLANES.find((p) => p.id === plan)!;
  const desc = descuentoLanzamiento(plan, precios[plan]);
  const faltan = perfil.lleva.filter((l) => !incluidoEn(l, plan));
  return <section aria-label="Tu asistente" className="space-y-6 pt-6">
    <header>
      <p className="text-sm text-[#c4a882]">Ahora, a llevarlo de verdad</p>
      <h2 className={`${display} mt-1 text-3xl font-bold leading-[1.05] text-balance sm:text-5xl`}><span className="mb-2 inline-block bg-[#00f2ff] px-2 py-1 text-[#050508]">{perfil.negocio}</span><br />llevado por WhatsApp</h2>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-300 sm:text-base">Le escribes o le mandas un audio como a un empleado. Lo anota, saca las cuentas y te avisa. Con lo que me contaste, quedaría así:</p>
    </header>

    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <ul className="grid content-start gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-1">
        {perfil.lleva.map((l) => { const t = textoLleva(l, perfil), si = incluidoEn(l, plan); return <li key={l} className="blog-entra group flex gap-3">
          <Escena dibujo={t.dibujo} clave={`lleva-${l}`} className={`h-16 w-16 shrink-0 rounded-xl ${si ? "" : "opacity-40"}`} />
          <div className="min-w-0"><h3 className={`${display} font-bold leading-snug`}>{t.nombre}</h3><p className="mt-0.5 text-sm leading-snug text-zinc-400">{t.detalle}</p>{!si && <p className="mt-1 text-xs text-[#c4a882]">Desde {PLANES.find((p) => p.id === t.desde)?.nombre}</p>}</div>
        </li>; })}
        {perfil.campos.length > 0 && <li className="text-sm text-zinc-400 sm:col-span-2 lg:col-span-1">Con tus propias columnas: <b className="text-[#f6f3ec]">{perfil.campos.map((c) => c.nombre).join(" y ")}</b>.</li>}
      </ul>
      <div className="h-[460px]"><Demo giro={giroDe(perfil)} negocio={perfil.negocio} frases={perfil.frases} producto={producto} onProbar={() => onWhatsapp(plan, "asistente_demo")} /></div>
    </div>

    <div className="rounded-2xl bg-[#f6f3ec] p-5 text-[#0d0d14] shadow-[6px_6px_0_#00f2ff] sm:p-8">
      <h2 className={`${display} text-2xl font-bold leading-tight sm:text-3xl`}>Te conviene {PLANES.find((p) => p.id === sugerencia.id)?.nombre}</h2>
      <ul className="mt-3 space-y-1 text-sm text-zinc-800">{sugerencia.motivos.map((m) => <li key={m} className="flex gap-2"><span aria-hidden="true" className="text-[#007f89]">→</span>{m}</li>)}</ul>
      <div className="mt-5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Plan">
        {PLANES.map((p) => <button key={p.id} type="button" role="radio" aria-checked={plan === p.id} onClick={() => { setPlan(p.id); trackAsistentePaso("plan", { plan: p.id }); }}
          className={`mi-press min-h-16 rounded-xl border px-2 py-2 text-center transition ${plan === p.id ? "border-[#0d0d14] bg-white shadow-[3px_3px_0_#c4a882]" : "border-[#0d0d14]/20 hover:border-[#0d0d14]/60"}`}>
          <span className={`${display} block text-sm font-bold sm:text-base`}>{p.nombre}</span><span className="block text-xs text-zinc-600">{mxn(precios[p.id])}</span></button>)}
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-[1.2fr_1fr] sm:items-end">
        <div>
          <p className="flex flex-wrap items-baseline gap-2">{desc > 0 && <span className="text-lg text-zinc-400 line-through decoration-[#c4a882] decoration-2">{mxn(PRECIO_LISTA[plan])}</span>}<span className="text-3xl font-bold">{mxn(precios[plan])}</span><span className="text-xs text-zinc-600">al mes, IVA incluido</span>{desc > 0 && <span className="rounded bg-[#c4a882] px-2 py-0.5 text-xs font-bold">−{desc}%</span>}</p>
          <ul className="mt-3 space-y-1.5 text-sm text-zinc-800">{elegido.resumen.map((r) => <li key={r}>✓ {r}</li>)}<li>✓ {elegido.personas}. {elegido.soporte}</li></ul>
          {faltan.length > 0 && <p className="mt-2 text-xs text-zinc-600">Este plan no trae: {faltan.map((l) => textoLleva(l, perfil).nombre.toLowerCase()).join(", ")}.</p>}
        </div>
        <div>
          <button type="button" onClick={() => onWhatsapp(plan, "asistente_simulador")} className="mi-cta mi-press flex w-full items-center justify-center gap-2 rounded-xl bg-[#0d0d14] px-5 py-4 font-bold text-[#f6f3ec] [--mi-brillo:rgba(0,242,255,.35)]">Probar {elegido.nombre} 5 días gratis <span aria-hidden="true" className="mi-flecha">→</span></button>
          <p className="mt-2 text-center text-[11px] text-zinc-600">Sin tarjeta. Se abre WhatsApp y tu negocio ya llega cargado.</p>
          <button type="button" onClick={() => onPagar(plan)} className="mi-press mt-2 min-h-11 w-full text-sm font-semibold underline underline-offset-4">Contratarlo de una vez</button>
        </div>
      </div>
    </div>
    <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm"><Link href="/asistente/planes" className="min-h-9 underline underline-offset-4">Comparar los planes completos</Link><Link href="/asistente/simulador" className="min-h-9 underline underline-offset-4">Cómo salieron estos datos</Link></p>
  </section>;
}
