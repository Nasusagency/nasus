"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Botones por espacio: cambiar plan, activar, +5 días o cerrar (cancela también la suscripción). */
export default function Acciones({ id, plan, estado }: { id: string; plan: string; estado: string }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [elegido, setElegido] = useState(plan);
  async function enviar(accion: string, confirmar?: string) {
    if (confirmar && !window.confirm(confirmar)) return;
    setOcupado(true);
    await fetch(`/api/admin/asistente/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion, plan: elegido }) }).catch(() => null);
    setOcupado(false);
    router.refresh();
  }
  const btn = "rounded-lg border border-zinc-300 px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select value={elegido} onChange={(e) => setElegido(e.target.value)} className="rounded-lg border border-zinc-300 px-2 py-1 text-[11px]" aria-label="Plan">
        <option value="basica">Básica</option><option value="pro">Pro</option><option value="promax">Pro Max</option>
      </select>
      {elegido !== plan && <button disabled={ocupado} onClick={() => enviar("plan")} className={`${btn} border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-700`}>Guardar plan{estado === "prueba" ? " (sigue en prueba)" : ""}</button>}
      {estado !== "activo" && <button disabled={ocupado} onClick={() => enviar("activar", "¿Activar este plan sin cobro automático?")} className={btn}>Activar plan</button>}
      <button disabled={ocupado} onClick={() => enviar("extender")} className={btn}>+5 días</button>
      <button disabled={ocupado} onClick={() => enviar("vencer", "¿Cerrar este espacio (y cancelar su suscripción si tiene)?")} className={btn}>Cerrar</button>
    </div>
  );
}
