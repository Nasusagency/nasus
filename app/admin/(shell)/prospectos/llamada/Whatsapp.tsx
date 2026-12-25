"use client";

import { useState } from "react";
import { Button } from "../../_ui/Button";
import { useRouter } from "../../_ui/router";

/** Botón que pide algo a la API de llamadas y refresca: la plantilla a Meta o el WhatsApp de una llamada. */
export default function Pedir({ cuerpo, texto, espera }: { cuerpo: { accion: "plantilla" } | { accion: "whatsapp"; llamada: string }; texto: string; espera: string }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  return <div className="mt-2"><Button size="sm" loading={ocupado} loadingText={espera} onClick={async () => {
    setOcupado(true); setError("");
    const r = await fetch("/api/admin/llamada-ia", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const j = await r?.json().catch(() => null) as { mensaje?: string } | null;
    setOcupado(false);
    if (!r?.ok) setError(j?.mensaje ?? "No se pudo. Intenta otra vez.");
    router.refresh();
  }}>{texto}</Button>{error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}</div>;
}
