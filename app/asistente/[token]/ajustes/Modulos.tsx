"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Fila = { id: string; nombre: string; descripcion: string; incluido: boolean; encendido: boolean; desde: string };

/** Encender o apagar módulos. Solo con el tablero protegido por contraseña (la API lo vuelve a revisar). */
export default function Modulos({ token, modulos, protegido }: { token: string; modulos: Fila[]; protegido: boolean }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function cambiar(id: string, encendido: boolean) {
    setOcupado(id); setError(null);
    const r = await fetch(`/api/asistente/${token}/modulos`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ modulo: id, encendido }) }).catch(() => null);
    setOcupado(null);
    if (!r?.ok) { setError("No se pudo guardar. Intenta de nuevo."); return; }
    router.refresh();
  }
  return <div className="space-y-2">
    {!protegido && <p className="rounded-lg border border-amber-400/30 p-3 text-sm text-amber-300">Para cambiar módulos desde aquí, protege tu tablero: escríbele a tu asistente CONTRASEÑA y la clave que quieras. También puedes pedírselo directo: «apaga inventario».</p>}
    <ul className="divide-y divide-white/5 rounded-lg border border-white/10 text-sm">
      {modulos.map((m) => <li key={m.id} className="flex items-center justify-between gap-3 px-3 py-3">
        <div className="min-w-0">
          <p className={m.incluido ? "" : "text-zinc-500"}>{m.incluido ? "" : "🔒 "}{m.nombre}</p>
          <p className="text-xs text-zinc-500">{m.descripcion}</p>
        </div>
        {m.incluido
          ? <button type="button" role="switch" aria-checked={m.encendido} aria-label={m.nombre} disabled={!protegido || ocupado !== null} onClick={() => cambiar(m.id, !m.encendido)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-40 ${m.encendido ? "bg-[#c4a882]" : "bg-white/15"}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#050508] transition-all ${m.encendido ? "left-[22px]" : "left-0.5"}`} />
            </button>
          : <Link href="/asistente/planes" className="shrink-0 rounded border border-zinc-700 px-2 py-0.5 text-[11px] text-zinc-400">{m.desde}</Link>}
      </li>)}
    </ul>
    {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
  </div>;
}
