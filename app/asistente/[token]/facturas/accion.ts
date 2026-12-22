"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Llama a la API de facturas y refresca la pantalla. */
export function useAccion(token: string) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function hacer<T extends object = object>(clave: string, cuerpo: Record<string, unknown>): Promise<(T & { ok: true }) | null> {
    setOcupado(clave); setError(null);
    const r = await fetch(`/api/asistente/${token}/facturas`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as (T & { ok?: boolean; message?: string }) | null : null;
    setOcupado(null);
    if (!j?.ok) { setError(j?.message ?? "No se pudo. Revisa tu conexión."); return null; }
    router.refresh();
    return j as T & { ok: true };
  }
  return { hacer, ocupado, error, setError };
}
