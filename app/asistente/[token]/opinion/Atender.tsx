"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Abrir la conversación y marcarla como atendida. */
export default function Atender({ token, id, contacto, bloqueado }: { token: string; id: string; contacto: string | null; bloqueado: boolean }) {
  const [estado, setEstado] = useState<"" | "guardando" | "error">("");
  const router = useRouter();
  return <div className="flex items-center gap-2">
    {contacto && <Link href={`/asistente/${token}/whatsapp?c=${contacto}`} className="mi-press grid min-h-11 place-items-center rounded-lg bg-[#c4a882] px-4 font-semibold text-black">Abrir chat</Link>}
    {!bloqueado && <button type="button" disabled={estado === "guardando"} onClick={async () => {
      setEstado("guardando");
      const r = await fetch(`/api/asistente/${token}/opinion`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "atendida", id }) }).catch(() => null);
      if (r?.ok) router.refresh(); else setEstado("error");
    }} className="mi-press min-h-11 rounded-lg border border-white/20 px-4 font-semibold disabled:opacity-50">{estado === "error" ? "Otra vez" : "Listo"}</button>}
  </div>;
}
