"use client";

import { useState } from "react";
import type { Revision } from "@/lib/facturacion/conexion";
import { secundario } from "./FacturacionClient";

const MARCA: Record<Revision["estado"], [string, string]> = { bien: ["✓", "text-emerald-700"], mal: ["✕", "text-red-600"], duda: ["·", "text-zinc-500"] };

/** Pregunta a Facturama por la cuenta (usuario, RFC, sucursal, plan). No timbra nada. */
export function Conexion() {
  const [ocupado, setOcupado] = useState(false);
  const [r, setR] = useState<{ error: string } | { produccion: boolean; revision: Revision[] } | null>(null);
  async function probar() {
    setOcupado(true); setR(null);
    try {
      const res = await fetch("/api/admin/facturacion", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "probar" }) });
      const j = await res.json().catch(() => ({}));
      setR(res.ok ? { produccion: j.produccion, revision: j.revision } : { error: j.message ?? "No se pudo probar." });
    } catch { setR({ error: "Se cortó la conexión. Intenta de nuevo." }); }
    setOcupado(false);
  }
  return <div className="mt-3 text-xs">
    <button onClick={probar} disabled={ocupado} className={secundario}>{ocupado ? "Probando…" : "Probar conexión"}</button>
    <span className="ml-2 text-zinc-600">No timbra ni gasta folios.</span>
    <div aria-live="polite">
      {r && ("error" in r ? <p className="mt-2 text-red-600">{r.error}</p> : <ul className="mt-2 space-y-1">
        <li className={r.produccion ? "text-emerald-700" : "text-red-600"}>{r.produccion ? "✓ Conectado a la cuenta real." : "✕ Conectado a la cuenta de pruebas: falta FACTURAMA_ENV=produccion."}</li>
        {r.revision.map((x) => <li key={x.t} className={MARCA[x.estado][1]}>{MARCA[x.estado][0]} {x.t}</li>)}
      </ul>)}
    </div>
  </div>;
}
