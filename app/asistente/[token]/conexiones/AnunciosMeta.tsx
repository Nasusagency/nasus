"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type CuentaAnunciosVista = { id: string; nombre: string | null; cuenta: string; moneda: string | null; estado: string; ok: boolean; conError: boolean };

const boton = "inline-block rounded-lg bg-[#c4a882] px-3 py-1.5 text-xs font-semibold text-[#050508]";

/** «Lanzar anuncios desde Nasus» (fase 1): conectar la cuenta publicitaria de Meta con el permiso del propio negocio. */
export default function AnunciosMeta({ token, disponible, cuentas, puedeConectar }: { token: string; disponible: boolean; cuentas: CuentaAnunciosVista[]; puedeConectar: boolean }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function desconectar(c: CuentaAnunciosVista) {
    if (!window.confirm(`¿Desconectar ${c.nombre ?? "esta cuenta"}? Nasus dejará de poder preparar anuncios ahí.`)) return;
    setOcupado(c.id); setError(null);
    const r = await fetch(`/api/asistente/${token}/anuncios/cuentas`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "desconectar", id: c.id }) }).catch(() => null);
    setOcupado(null);
    if (!r?.ok) { setError("No se pudo. Intenta de nuevo."); return; }
    router.refresh();
  }

  const [txt, clase] = cuentas.some((c) => c.conError) ? ["Revisar", "bg-amber-500/15 text-amber-300"]
    : cuentas.length ? ["Conectada", "bg-emerald-500/15 text-emerald-300"]
    : disponible ? ["Sin conectar", "bg-white/10 text-zinc-400"] : ["Muy pronto", "bg-white/10 text-zinc-400"];

  return <li className="rounded-xl border border-white/10 p-4 text-sm">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold"><span aria-hidden className="mr-1.5">🚀</span>Lanzar anuncios desde Nasus (Meta)</p>
        <p className="text-xs text-zinc-400">Conecta tu cuenta publicitaria con tu propio permiso de Meta. Cada anuncio se prepara en pausa y solo se enciende cuando tú respondes ANUNCIAR. Meta cobra directo a tu tarjeta.</p>
      </div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${clase}`}>{txt}</span>
    </div>
    {cuentas.length > 0 && <ul className="mt-3 space-y-1.5">{cuentas.map((c) => <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs">
      <span className="min-w-0 truncate">{c.nombre ?? "Cuenta publicitaria"} · {c.cuenta}{c.moneda ? ` · ${c.moneda}` : ""} · <span className={c.ok && !c.conError ? "text-emerald-300" : "text-amber-300"}>{c.conError ? "vuelve a conectarla" : c.estado}</span></span>
      {puedeConectar && <button type="button" disabled={ocupado === c.id} onClick={() => desconectar(c)} className="shrink-0 text-zinc-500 underline">Desconectar</button>}
    </li>)}</ul>}
    {cuentas.length > 0 && <p className="mt-2 text-[11px] text-zinc-500">Lista. Prepara tu anuncio en <a href={`/asistente/${token}/anuncios`} className="underline">Anuncios → Promocionar</a>; nada se gasta hasta que escribas ANUNCIAR.</p>}
    {!cuentas.length && <p className="mt-2 text-[11px] text-zinc-500">Necesitas una cuenta publicitaria en Meta con método de pago.</p>}
    {puedeConectar && disponible && <div className="pt-3"><a href={`/api/asistente/${token}/anuncios/conectar`} className={boton}>{cuentas.length ? "Agregar otra cuenta" : "Conectar mi cuenta"}</a></div>}
    {error && <p className="mt-2 text-xs text-red-400" role="alert">{error}</p>}
  </li>;
}
