"use client";

import { useState } from "react";

export default function Nota({ token, id, nota, puede }: { token: string; id: string; nota: string | null; puede: boolean }) {
  const [texto, setTexto] = useState(nota ?? "");
  const [abierta, setAbierta] = useState(false);
  const [error, setError] = useState(false);
  async function guardar() {
    const r = await fetch(`/api/asistente/${token}/telefono`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "nota", id, nota: texto }) }).catch(() => null);
    if (r?.ok) { setAbierta(false); setError(false); } else setError(true);
  }
  if (!abierta) return texto ? <p className="text-xs text-zinc-400">{texto} {puede && <button type="button" onClick={() => setAbierta(true)} className="underline">Editar</button>}</p>
    : puede ? <button type="button" onClick={() => setAbierta(true)} className="text-xs text-zinc-500 underline">Agregar nota</button> : null;
  return <div className="flex gap-2">
    <input value={texto} maxLength={500} autoFocus onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === "Enter" && guardar()} aria-label="Nota de la llamada" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 px-3 py-1.5 text-xs" />
    <button type="button" onClick={guardar} className="text-xs font-semibold text-[#c4a882]">Guardar</button>
    {error && <span role="alert" className="text-xs text-red-400">No se guardó</span>}
  </div>;
}
