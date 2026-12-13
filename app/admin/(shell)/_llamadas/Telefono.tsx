"use client";

import { useEffect, useState } from "react";
import { Button } from "../_ui/Button";
import { ESTADOS_ABIERTOS, ETIQUETA_ESTADO, type EstadoTel } from "@/lib/telefono/twilio-core";

/** «📞 Llamar por teléfono» (Twilio, fase 1): suena tu celular y al contestar se marca al contacto. */
export function BotonLlamadaTelefono({ contactId }: { contactId: string }) {
  const [id, setId] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoTel | null>(null);
  const [dur, setDur] = useState<number | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!id || (estado && !ESTADOS_ABIERTOS.includes(estado))) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/admin/telefono?id=${id}`, { cache: "no-store" }).catch(() => null);
      const j = r?.ok ? await r.json().catch(() => null) as { estado: EstadoTel; duracion_seg: number | null } | null : null;
      if (j) { setEstado(j.estado); setDur(j.duracion_seg); }
    }, 2000);
    return () => clearInterval(t);
  }, [id, estado]);

  async function post(cuerpo: Record<string, unknown>) {
    const r = await fetch("/api/admin/telefono", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    return { ok: !!r?.ok, j: r ? await r.json().catch(() => null) as { id?: string; estado?: EstadoTel; message?: string } | null : null };
  }
  async function llamar() {
    setOcupado(true); setFalla(null); setDur(null);
    const { ok, j } = await post({ accion: "llamar", contactId });
    setOcupado(false);
    if (!ok || !j?.id) { setFalla(j?.message ?? "No se pudo llamar."); return; }
    setId(j.id); setEstado(j.estado ?? "llamando_a_ti");
  }

  const abierta = !!estado && ESTADOS_ABIERTOS.includes(estado);
  return <div className="space-y-1">
    <div className="flex flex-wrap items-center gap-2">
      {!abierta && <Button size="sm" variant="secondary" onClick={llamar} disabled={ocupado}>{ocupado ? "Llamando…" : "📞 Llamar por teléfono"}</Button>}
      {abierta && id && <Button size="sm" variant="ghost" onClick={() => post({ accion: "colgar", id })}>Colgar</Button>}
      {estado && <span className="text-xs text-zinc-600">{ETIQUETA_ESTADO[estado]}{dur ? ` · ${Math.max(1, Math.round(dur / 60))} min` : ""}</span>}
    </div>
    {estado === "llamando_a_ti" && <p className="text-[11px] text-zinc-500">Contesta tu celular: al hacerlo, marcamos al contacto con el número de Twilio.</p>}
    {estado && !abierta && estado !== "cancelada" && estado !== "fallida" && <p className="text-[11px] text-zinc-500">Quedó en «Llamadas y reuniones». Agrega tus notas para que la IA actualice el lead.</p>}
    {falla && <p className="text-xs text-red-700">{falla}</p>}
  </div>;
}
