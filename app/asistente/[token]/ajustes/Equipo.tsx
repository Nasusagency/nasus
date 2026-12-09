"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Persona = { id: string; nombre: string | null; numero: string; rol: string; yo: boolean };

/** Equipo: roles (solo el dueño) y cerrar sesiones. El número va oculto salvo los últimos 4 dígitos. */
export default function Equipo({ token, personas, roles, nombres, esDueno, puedeCerrarPropia }: {
  token: string; personas: Persona[]; roles: string[]; nombres: Record<string, string>; esDueno: boolean; puedeCerrarPropia: boolean;
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function enviar(body: Record<string, string>, confirmar?: string) {
    if (confirmar && !window.confirm(confirmar)) return;
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${token}/equipo`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setOcupado(false);
    const j = r ? await r.json().catch(() => ({})) as { error?: string } : {};
    if (!r?.ok) { setError(j.error === "ultimo_dueno" ? "Tiene que quedar al menos un dueño." : "No se pudo guardar."); return; }
    router.refresh();
  }
  return <div className="space-y-2">
    <ul className="divide-y divide-white/5 rounded-lg border border-white/10 text-sm">
      {personas.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
        <span>{p.nombre ?? "Sin nombre"} <span className="font-mono text-zinc-500">•••• {p.numero.slice(-4)}</span>{p.yo && <span className="ml-1 text-xs text-[#c4a882]">(tú)</span>}</span>
        <span className="flex items-center gap-2">
          {esDueno ? <select value={p.rol} disabled={ocupado} onChange={(e) => enviar({ accion: "rol", miembro: p.id, rol: e.target.value }, `¿Cambiar a ${nombres[e.target.value]}? Tendrá que volver a entrar.`)}
            aria-label={`Rol de ${p.nombre ?? "la persona"}`} className="rounded-lg border border-white/15 bg-[#050508] px-2 py-1 text-xs">
            {roles.map((r) => <option key={r} value={r}>{nombres[r]}</option>)}
          </select> : <span className="text-zinc-400">{nombres[p.rol] ?? p.rol}</span>}
          {(esDueno || (p.yo && puedeCerrarPropia)) && <button disabled={ocupado} onClick={() => enviar({ accion: "cerrar", miembro: p.id }, "¿Cerrar sus sesiones del tablero?")} className="text-xs text-zinc-500 underline-offset-2 hover:underline">Cerrar sesiones</button>}
        </span>
      </li>)}
    </ul>
    {esDueno && <button disabled={ocupado} onClick={() => enviar({ accion: "cerrar", miembro: "todos" }, "¿Cerrar las sesiones de todo el equipo, incluida la tuya?")} className="text-xs text-zinc-400 underline-offset-2 hover:underline">Cerrar sesiones de todos</button>}
    {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
  </div>;
}
