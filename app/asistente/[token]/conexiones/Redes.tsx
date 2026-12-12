"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type RedVista = {
  id: string; nombre: string; icono: string; descripcion: string; requisito?: string; proveedor: string;
  /** Plan que la trae, si el del negocio no la incluye. */
  bloqueadaDesde: string | null;
  /** Ya se puede conectar sola (app aprobada y encendida). */
  disponible: boolean;
  /** Pidió «Avísame cuando esté». */
  avisame: boolean;
  cuentas: { id: string; nombre: string | null; estado: "conectada" | "con_error"; vence: string | null }[];
};

const boton = "rounded-lg bg-[#c4a882] px-3 py-1.5 text-xs font-semibold text-[#050508] disabled:opacity-40";

export default function Redes({ token, redes, puedeConectar }: { token: string; redes: RedVista[]; puedeConectar: boolean }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function accion(clave: string, body: Record<string, string>, confirmar?: string) {
    if (confirmar && !window.confirm(confirmar)) return;
    setOcupado(clave); setError(null);
    const r = await fetch(`/api/asistente/${token}/redes`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setOcupado(null);
    if (!r?.ok) { setError("No se pudo. Intenta de nuevo."); return; }
    router.refresh();
  }

  return <ul className="grid gap-3 sm:grid-cols-2">
    {redes.map((r) => {
      const conectada = r.cuentas.length > 0;
      const conError = r.cuentas.some((c) => c.estado === "con_error");
      const [txt, clase] = r.bloqueadaDesde ? [`🔒 ${r.bloqueadaDesde}`, "bg-white/10 text-zinc-400"]
        : conError ? ["Revisar", "bg-amber-500/15 text-amber-300"]
        : conectada ? ["Conectada", "bg-emerald-500/15 text-emerald-300"]
        : !r.disponible ? ["Muy pronto", "bg-white/10 text-zinc-400"]
        : ["Sin conectar", "bg-white/10 text-zinc-400"];
      return <li key={r.id} className="flex flex-col rounded-xl border border-white/10 p-4 text-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold"><span aria-hidden className="mr-1.5">{r.icono}</span>{r.nombre}</p>
            <p className="text-xs text-zinc-400">{r.descripcion}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${clase}`}>{txt}</span>
        </div>
        {conectada && <ul className="mt-3 space-y-1.5">{r.cuentas.map((c) => <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs">
          <span className="min-w-0 truncate">{c.nombre ?? "Cuenta conectada"}{c.estado === "con_error" && <span className="ml-1 text-amber-300">· vuelve a conectarla</span>}</span>
          {puedeConectar && <button type="button" disabled={ocupado === c.id} onClick={() => accion(c.id, { accion: "desconectar", id: c.id }, `¿Desconectar ${c.nombre ?? r.nombre}? Nasus dejará de poder publicar ahí.`)} className="shrink-0 text-zinc-500 underline">Desconectar</button>}
        </li>)}</ul>}
        {r.requisito && !r.bloqueadaDesde && !conectada && <p className="mt-2 text-[11px] text-zinc-500">{r.requisito}</p>}
        <div className="mt-auto pt-3">
          {r.bloqueadaDesde ? <Link href="/asistente/planes" className="text-xs text-[#c4a882] underline">Ver planes</Link>
            : !puedeConectar ? null
            : r.disponible ? <a href={`/api/asistente/${token}/redes/conectar?p=${r.proveedor}`} className={`inline-block ${boton}`}>{conectada ? "Agregar otra cuenta" : "Conectar"}</a>
            : r.avisame ? <p className="text-xs text-zinc-400">Te avisamos por WhatsApp en cuanto esté. <button type="button" disabled={ocupado === r.id} onClick={() => accion(r.id, { accion: "cancelar", red: r.id })} className="text-zinc-500 underline">Cancelar</button></p>
            : <button type="button" disabled={ocupado === r.id} onClick={() => accion(r.id, { accion: "avisame", red: r.id })} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-zinc-200">Avísame cuando esté</button>}
        </div>
      </li>;
    })}
    {error && <li className="text-xs text-red-400 sm:col-span-2" role="alert">{error}</li>}
  </ul>;
}
