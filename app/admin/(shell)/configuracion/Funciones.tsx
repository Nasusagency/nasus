"use client";

import { useRouter } from "@/app/admin/(shell)/_ui/router";
import { useState } from "react";

export interface FuncionFila { id: string; nombre: string; faltan: string[]; afuera: string; prueba: string; probada: string | null }

/** Lo que en la página de planes dice «Pronto»: qué falta y el botón para quitarlo cuando ya se probó. */
export default function Funciones({ filas }: { filas: FuncionFila[] }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function marcar(id: string, probada: boolean) {
    setOcupado(id); setError(null);
    const r = await fetch("/api/admin/asistente/funciones", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, probada }) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as { ok?: boolean; message?: string } | null : null;
    setOcupado(null);
    if (!j?.ok) { setError(j?.message ?? "No se pudo guardar."); return; }
    router.refresh();
  }

  return <div className="divide-y rounded-xl border bg-white">
    {filas.map((f) => {
      const conLlaves = f.faltan.length === 0, lista = conLlaves && !!f.probada;
      return <details key={f.id} className="group px-5 py-3.5 text-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <span>{f.nombre}</span>
          <span className={lista ? "text-emerald-700" : "text-amber-800"}>{lista ? "✓ En los planes" : conLlaves ? "Falta probarla" : "Falta conectar"}</span>
        </summary>
        <div className="mt-3 space-y-2 text-xs text-zinc-600">
          {!conLlaves && <p><b>En Vercel:</b> {f.faltan.join(", ")}</p>}
          <p><b>Afuera:</b> {f.afuera}</p>
          <p><b>Cómo probarla:</b> {f.prueba}</p>
          <button type="button" disabled={ocupado === f.id || (!conLlaves && !lista)} onClick={() => marcar(f.id, !lista)}
            className="rounded-lg border px-3 py-1.5 font-semibold text-zinc-800 disabled:opacity-40">{lista ? "Volver a «Pronto»" : "Ya la probé: quitar «Pronto»"}</button>
        </div>
      </details>;
    })}
    {error && <p className="px-5 py-3 text-xs text-red-700" role="alert">{error}</p>}
  </div>;
}
