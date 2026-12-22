"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const ERR: Record<string, string> = { nombre: "Escribe su nombre.", otro_telefono: "Ese cliente ya tiene otro teléfono en su ficha. Usa un nombre distinto.", no_encontrado: "No encontramos ese chat.", limite: "Espera un momento e intenta de nuevo." };

/** Chats que llegaron de un anuncio y aún no tienen ficha: al ponerles nombre, sus compras cuentan para el anuncio. */
export default function SinLigar({ token, gente }: { token: string; gente: Array<{ id: string; nombre: string | null; termina: string }> }) {
  const router = useRouter();
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function guardar(id: string, omision: string | null) {
    setOcupado(id); setError(null);
    const r = await fetch(`/api/asistente/${token}/anuncios/clientes`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, nombre: nombres[id] ?? omision ?? "" }) }).catch(() => null);
    const j = r && !r.ok ? await r.json().catch(() => null) as { error?: string } | null : null;
    setOcupado(null);
    if (!r?.ok) { setError(ERR[j?.error ?? ""] ?? "No se pudo. Intenta de nuevo."); return; }
    router.refresh();
  }

  return <details className="rounded-xl border border-white/10 p-4 text-sm">
    <summary className="cursor-pointer text-zinc-300">{gente.length === 1 ? "1 persona escribió desde un anuncio y no está en tus clientes" : `${gente.length} personas escribieron desde un anuncio y no están en tus clientes`}</summary>
    <p className="mt-2 text-xs text-zinc-500">Guárdalas con el mismo nombre que usas al registrar sus compras y Nasus las cuenta solo.</p>
    <ul className="mt-3 space-y-2">{gente.map((g) => <li key={g.id} className="flex flex-wrap items-center gap-2">
      <span className="w-20 font-mono text-xs text-zinc-400">…{g.termina}</span>
      <input aria-label={`Nombre de quien termina en ${g.termina}`} value={nombres[g.id] ?? g.nombre ?? ""} maxLength={80} onChange={(e) => setNombres((x) => ({ ...x, [g.id]: e.target.value }))} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0d0d14] px-3 py-1.5 text-sm" />
      <button type="button" disabled={ocupado === g.id} onClick={() => guardar(g.id, g.nombre)} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs disabled:opacity-40">Guardar cliente</button>
    </li>)}</ul>
    {error && <p role="alert" className="mt-2 text-xs text-red-400">{error}</p>}
  </details>;
}
