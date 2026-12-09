"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function Responder({ token, contacto, abierta }: { token: string; contacto: string; abierta: boolean }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!abierta) return <p className="text-xs text-zinc-500">Pasaron más de 24 h desde su último mensaje: WhatsApp solo deja responder cuando el cliente vuelve a escribir.</p>;
  async function enviar() {
    if (!texto.trim()) return;
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${token}/whatsapp`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "responder", contacto, texto }) }).catch(() => null);
    setOcupado(false);
    if (r?.ok) { setTexto(""); router.refresh(); } else setError("No se pudo enviar. Inténtalo de nuevo.");
  }
  return <div className="flex gap-2">
    <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={4000} rows={2} placeholder="Escribe tu respuesta…" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm" />
    <button onClick={enviar} disabled={ocupado || !texto.trim()} className="rounded-lg bg-[#25D366] px-4 text-sm font-semibold text-[#050508] disabled:opacity-40">Enviar</button>
    {error && <p className="text-xs text-red-400">{error}</p>}
  </div>;
}
