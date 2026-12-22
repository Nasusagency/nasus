"use client";

import { useState } from "react";
import { useRouter } from "@/app/admin/(shell)/_ui/router";
import { Button } from "../_ui/Button";

type Clave = "activo" | "diario" | "plantilla";

/** Interruptores del noticiero y el botón para pedir la plantilla a Meta. */
export default function Controles({ ajustes, plantilla }: { ajustes: Record<Clave, boolean>; plantilla: string | null }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function mandar(cuerpo: object) {
    setOcupado(true); setError(null);
    const r = await fetch("/api/admin/noticiero", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as { ok?: boolean; message?: string } | null : null;
    setOcupado(false);
    if (!j?.ok) { setError(j?.message ?? "No se pudo guardar."); return; }
    router.refresh();
  }

  const estado = plantilla === "APPROVED" ? "Meta ya la aprobó." : plantilla === "REJECTED" ? "Meta la rechazó: revísala en Plantillas." : plantilla === null ? "Todavía no se le pide a Meta." : plantilla === "?" ? "No se pudo consultar a Meta." : "Meta la está revisando.";
  const filas: { clave: Clave; titulo: string; texto: string; bloqueado?: boolean }[] = [
    { clave: "activo", titulo: "Contestar a quien pide la noticia", texto: "El 1602 manda la nota y los pasos, y registra a la persona." },
    { clave: "diario", titulo: "Resumen diario, 8:20 a. m.", texto: "Manda la nota nueva a quien escribió en las últimas 24 horas. Sin nota nueva no sale nada." },
    { clave: "plantilla", titulo: "Resumen diario a toda la lista", texto: `A quien no ha escrito en 24 horas solo se le puede mandar una plantilla de Meta, y Meta cobra cada mensaje entregado. ${estado}`, bloqueado: plantilla !== "APPROVED" && !ajustes.plantilla },
  ];

  return <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
    {filas.map((f) => <div key={f.clave} className="flex items-start justify-between gap-4 p-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-900">{f.titulo}</p>
        <p className="mt-1 text-xs text-zinc-500">{f.texto}</p>
        {f.clave === "plantilla" && plantilla === null && <Button size="sm" className="mt-3" disabled={ocupado} onClick={() => mandar({ accion: "plantilla" })}>Pedir la plantilla a Meta</Button>}
      </div>
      <Button size="sm" variant={ajustes[f.clave] ? "secondary" : "primary"} disabled={ocupado || f.bloqueado} aria-pressed={ajustes[f.clave]} onClick={() => mandar({ accion: "ajuste", clave: f.clave, valor: !ajustes[f.clave] })}>{ajustes[f.clave] ? "✓ Encendido" : "Encender"}</Button>
    </div>)}
    {error && <p className="p-4 text-xs text-red-700" role="alert">{error}</p>}
  </div>;
}

export function Copiar({ texto }: { texto: string }) {
  const [listo, setListo] = useState(false);
  return <Button size="sm" onClick={async () => { try { await navigator.clipboard.writeText(texto); setListo(true); setTimeout(() => setListo(false), 2000); } catch { setListo(false); } }}>{listo ? "✓ Copiado" : "Copiar enlace"}</Button>;
}
