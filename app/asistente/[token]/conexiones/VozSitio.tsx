"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const MAX = 1500;

/** Asistente de voz para el sitio del negocio: se enciende, se le dice qué puede contar y se comparte el enlace. */
export default function VozSitio({ token, config, enlace, minutos, tope, puede, enBoton }: { token: string; config: { activa: boolean; instrucciones: string | null; precios: boolean }; enlace: string | null; minutos: number; tope: number; puede: boolean; enBoton: boolean }) {
  const router = useRouter();
  const [info, setInfo] = useState(config.instrucciones ?? "");
  const [precios, setPrecios] = useState(config.precios);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; txt: string } | null>(null);

  async function guardar(activa: boolean) {
    setOcupado(true); setAviso(null);
    const r = await fetch(`/api/asistente/${token}/voz`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ activa, instrucciones: info, precios }) }).catch(() => null);
    setOcupado(false);
    setAviso(r?.ok ? { ok: true, txt: activa ? "Listo: ya puedes hablar con él." : "Apagado." } : { ok: false, txt: "No se pudo guardar. Intenta de nuevo." });
    if (r?.ok) router.refresh();
  }

  return <li id="voz" className="scroll-mt-20 rounded-xl border border-white/10 p-4 text-sm">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold"><span aria-hidden className="mr-1.5">🎙️</span>Asistente de voz en tu sitio</p>
        <p className="text-xs text-zinc-400">Tus clientes le hablan y contesta con tus productos y la información que escribas aquí. No vende ni cobra: si no sabe algo, les pide dejar sus datos.</p>
      </div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${config.activa ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-zinc-400"}`}>{config.activa ? "Encendido" : "Apagado"}</span>
    </div>
    {config.activa && enlace && <div className="mt-3 rounded-lg bg-white/5 px-3 py-2 text-xs text-zinc-300">
      <p>Tu enlace: <a href={enlace} target="_blank" rel="noopener noreferrer" className="break-all text-[#c4a882] underline">{enlace}</a></p>
      <p className="mt-1 text-zinc-500">{enBoton ? "En tu página aparece solo junto al botón «Contáctanos»." : "Compártelo en tus redes o ponlo en tu página."} Este mes: {minutos} de {tope} minutos.</p>
    </div>}
    {puede && <>
      <label className="mt-3 block text-xs text-zinc-400">Qué puede contar (horario, dirección, entregas, formas de pago…)
        <textarea value={info} onChange={(e) => setInfo(e.target.value)} maxLength={MAX} rows={4} placeholder="Abrimos de lunes a sábado de 9 a 7. Entregamos a domicilio en compras de más de $300." className="mt-1 w-full rounded-lg border border-white/10 bg-[#0d0d14] p-3 text-[#f6f3ec]" /></label>
      <label className="mt-2 flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={precios} onChange={(e) => setPrecios(e.target.checked)} />Puede decir los precios de mis productos</label>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" disabled={ocupado} onClick={() => guardar(true)} className="rounded-lg bg-[#c4a882] px-3 py-1.5 text-xs font-semibold text-[#050508] disabled:opacity-40">{config.activa ? "Guardar" : "Encender"}</button>
        {config.activa && <button type="button" disabled={ocupado} onClick={() => guardar(false)} className="text-xs text-zinc-500 underline disabled:opacity-50">Apagar</button>}
      </div>
    </>}
    {aviso && <p role="status" className={`mt-2 text-xs ${aviso.ok ? "text-emerald-300" : "text-red-400"}`}>{aviso.txt}</p>}
  </li>;
}
