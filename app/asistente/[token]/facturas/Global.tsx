"use client";

import { useState } from "react";
import { useAccion } from "./accion";

/** Hacer ahora la global de un mes ya cerrado (si la automática está apagada, falló o se encendió a medio mes). */
export default function Global({ token, mes, nombre, ventas, monto }: { token: string; mes: string; nombre: string; ventas: number; monto: string }) {
  const { hacer, ocupado, error } = useAccion(token);
  const [listo, setListo] = useState<string | null>(null);
  async function emitir() {
    if (!window.confirm(`¿Hacer la factura global de ${nombre} con ${ventas} ventas (${monto})? Si ya la hiciste por fuera, no la repitas aquí.`)) return;
    const r = await hacer<{ ventas: number }>("global", { accion: "global", mes });
    if (r) setListo(`Lista: ${r.ventas} ventas facturadas.`);
  }
  return <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#c4a882]/40 bg-[#c4a882]/5 p-4 text-sm">
    <p className="min-w-0 flex-1">Quedaron {ventas} ventas de {nombre} sin factura. Van juntas en la global de «público en general».</p>
    <button type="button" disabled={ocupado !== null} onClick={emitir} className="mi-press rounded-lg bg-[#c4a882] px-4 py-2 text-xs font-bold text-[#050508] disabled:opacity-50">{ocupado ? "Timbrando…" : "Hacer la global"}</button>
    {listo && <p className="w-full text-xs text-emerald-300" role="status">{listo}</p>}
    {error && <p className="w-full text-xs text-red-400" role="alert">{error}</p>}
  </div>;
}
