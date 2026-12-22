"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type EstadoPedido = "solicitada" | "atendida" | "rechazada" | null;
const opcion = "mi-press w-full rounded-lg border border-white/10 px-3 py-2.5 text-left text-sm text-zinc-200 transition-colors hover:border-[#c4a882]/60 disabled:opacity-50";

/** «¿Ya tienes cuenta?»: nos la pide, la abrimos o la conectamos nosotros, o la conecta la persona (`yo`). */
export default function HazloPorMi({ token, servicio, estado, motivo, puede, crear, tengo, yo, children }: {
  token: string; servicio: "facturacion" | "telefono"; estado: EstadoPedido; motivo?: string | null; puede: boolean; crear: string; tengo: string; yo: () => void; children?: React.ReactNode;
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(false);
  async function enviar(cuerpo: object) {
    setOcupado(true); setError(false);
    const r = await fetch(`/api/asistente/${token}/conexiones`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ servicio, ...cuerpo }) }).catch(() => null);
    setOcupado(false);
    if (r?.ok) router.refresh(); else setError(true);
  }
  if (estado === "solicitada") return <div className="mt-3 rounded-lg bg-sky-500/10 p-3 text-xs leading-relaxed text-sky-200">
    <p>✓ Lo estamos haciendo. Te escribimos por WhatsApp para terminarlo contigo.</p>
    <p className="mt-1 flex flex-wrap gap-3">{puede && <button type="button" onClick={yo} className="underline">Mejor lo conecto yo</button>}{puede && <button type="button" disabled={ocupado} onClick={() => enviar({ accion: "cancelar" })} className="underline">Cancelar</button>}</p>
  </div>;
  return <div className="mt-3 space-y-2">
    {estado === "rechazada" && <p className="text-xs text-amber-200">{motivo || "No pudimos terminarlo."} Puedes intentarlo de nuevo.</p>}
    <div className="grid gap-2 sm:grid-cols-3">
      <button type="button" disabled={ocupado || !puede} onClick={() => enviar({ accion: "solicitar", opcion: "crear" })} className={opcion}>✨ {crear}</button>
      <button type="button" disabled={ocupado || !puede} onClick={() => enviar({ accion: "solicitar", opcion: "tengo" })} className={opcion}>🤝 {tengo}</button>
      <button type="button" disabled={!puede} onClick={yo} className={opcion}>🔌 Conectarla yo</button>
    </div>
    {children}
    {error && <p role="alert" className="text-xs text-red-400">No se pudo enviar. Intenta de nuevo.</p>}
  </div>;
}
