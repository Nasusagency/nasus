"use client";

import { useState } from "react";
import { useRouter } from "@/app/admin/(shell)/_ui/router";
import { Button } from "../../_ui/Button";
import { InlineMessage } from "../../_ui/InlineMessage";

const campo = "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900";

export function NuevaCotizacion({ contactos, leadInicial }: { contactos: Array<{ id: string; nombre: string; detalle: string }>; leadInicial: string }) {
  const router = useRouter();
  const [contactId, setContactId] = useState(contactos.some(c => c.id === leadInicial) ? leadInicial : "");
  const [cliente, setCliente] = useState("");
  const [contexto, setContexto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await fetch("/api/admin/cotizaciones", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contactId: contactId || null, cliente, contexto }) });
    const json = await res.json().catch(() => ({})) as { id?: string; message?: string };
    if (res.ok && json.id) return router.push(`/admin/cotizaciones/${json.id}`);
    setBusy(false); setError(json.message ?? "No se pudo crear.");
  }

  return <form onSubmit={crear} className="p-6 lg:p-8 max-w-3xl mx-auto space-y-5">
    <div><p className="text-[10px] tracking-[.18em] text-[#8c6a3b]">NUEVA</p><h1 className="text-2xl font-semibold text-zinc-950">Cotización con Claude</h1>
      <p className="text-sm text-zinc-600">Claude lee la conversación de WhatsApp y los datos del lead, más lo que le cuentes aquí, y redacta un borrador con el formato de Baldo. Tarda alrededor de un minuto.</p></div>
    <label className="block text-xs text-zinc-700">Lead del CRM (opcional)
      <select value={contactId} onChange={e => setContactId(e.target.value)} className={campo}>
        <option value="">— Sin lead: lo describo abajo —</option>
        {contactos.map(c => <option key={c.id} value={c.id}>{c.nombre}{c.detalle ? ` (${c.detalle})` : ""}</option>)}
      </select></label>
    <label className="block text-xs text-zinc-700">Nombre del cliente en la cotización {contactId ? "(si lo dejas vacío, se usa el del lead)" : ""}
      <input value={cliente} onChange={e => setCliente(e.target.value)} maxLength={160} placeholder="Baldo" className={campo} /></label>
    <label className="block text-xs text-zinc-700">Contexto para Claude
      <textarea value={contexto} onChange={e => setContexto(e.target.value)} rows={9} maxLength={8000} className={campo}
        placeholder="Lo que sabes y no está en el chat: qué platicaron en la llamada o reunión, qué opciones quieres ofrecer, precios que ya mencionaste, si habrá demo…" /></label>
    {error && <InlineMessage tone="error">{error}</InlineMessage>}
    <Button type="submit" disabled={busy}>{busy ? "Creando…" : "Generar borrador"}</Button>
  </form>;
}
