"use client";

import { useRouter } from "@/app/admin/(shell)/_ui/router";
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
  const btn = "ad-btn ad-btn-secondary ad-btn-sm";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select value={elegido} onChange={(e) => setElegido(e.target.value)} className="h-9 rounded-lg border border-zinc-300 bg-white px-2 text-xs" aria-label="Plan">
        <option value="basica">Básica</option><option value="pro">Pro</option><option value="promax">Pro Max</option>
      </select>
      {elegido !== plan && <button disabled={ocupado} onClick={() => enviar("plan")} className="ad-btn ad-btn-primary ad-btn-sm">Guardar plan{estado === "prueba" ? " (sigue en prueba)" : ""}</button>}
      {estado !== "activo" && <button disabled={ocupado} onClick={() => enviar("activar", "¿Activar este plan sin cobro automático?")} className={btn}>Activar plan</button>}
      <button disabled={ocupado} onClick={() => enviar("extender")} className={btn}>+5 días</button>
      <button disabled={ocupado} onClick={() => enviar("vencer", "¿Cerrar este espacio (y cancelar su suscripción si tiene)?")} className={btn}>Cerrar</button>
    </div>
  );
}
