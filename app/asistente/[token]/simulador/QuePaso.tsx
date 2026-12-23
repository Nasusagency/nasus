"use client";

import { useState } from "react";
import { REALES } from "@/lib/simulador/planes";

/** Lo que pasó en la vida real con lo que se simuló. */
export default function QuePaso({ token, id, dos, real, bloqueado }: { token: string; id: string; dos: boolean; real: string | null; bloqueado: boolean }) {
  const [valor, setValor] = useState(real ?? "");
  const [estado, setEstado] = useState<"" | "guardando" | "listo" | "error">("");
  return <span className="flex items-center gap-2">
    <select aria-label="Qué pasó de verdad" value={valor} disabled={bloqueado || estado === "guardando"} className="min-h-10 rounded-lg border border-white/15 bg-[#0d0d14] px-2 text-sm text-[#f6f3ec]"
      onChange={async (e) => {
        const nuevo = e.target.value, antes = valor;
        setValor(nuevo); setEstado("guardando");
        const r = await fetch(`/api/asistente/${token}/simulador`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "real", id, real: nuevo || null }) }).catch(() => null);
        if (r?.ok) setEstado("listo"); else { setValor(antes); setEstado("error"); }
      }}>
      <option value="">Aún no lo pruebo</option>
      {(dos ? REALES.dos : REALES.una).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
    </select>
    <span role="status" className="text-xs text-zinc-400">{estado === "listo" ? "✓" : estado === "error" ? "No se guardó" : ""}</span>
  </span>;
}
