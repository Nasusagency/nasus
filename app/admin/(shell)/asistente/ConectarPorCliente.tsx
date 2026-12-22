"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const campo = "rounded border border-zinc-300 bg-white px-2 py-1 text-xs";

/**
 * Dejarle conectada su cuenta a un cliente que lo pidió. Lo escrito va directo a Vault: ni el panel ni nadie lo vuelve a
 * ver. La contraseña se escribe aquí con la persona en la llamada, nunca por chat, y después la cambia ella.
 */
export default function ConectarPorCliente({ id, servicio }: { id: string; servicio: "facturacion" | "telefono" }) {
  const router = useRouter();
  const [f, setF] = useState({ usuario: "", clave: "", iva: "0.16", produccion: false, numero: "" });
  const [numeros, setNumeros] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const fact = servicio === "facturacion";
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true); setMsg(null);
    const r = await fetch(`/api/admin/asistente/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: fact ? "conectar_facturama" : "conectar_twilio", ...f }) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as { ok?: boolean; message?: string; numeros?: string[] } | null : null;
    setOcupado(false);
    if (j?.numeros) { setNumeros(j.numeros); setF((x) => ({ ...x, numero: j.numeros?.[0] ?? "" })); }
    if (!j?.ok) { setMsg(j?.message ?? "No se pudo."); return; }
    router.refresh();
  }
  return <form onSubmit={guardar} className="mt-1 flex w-full flex-wrap items-center gap-1.5 rounded border border-sky-200 bg-white p-2">
    <span className="w-full text-[11px] text-zinc-600">{fact ? "Dejar conectada su cuenta de Facturama:" : "Dejar conectada su cuenta de Twilio:"}</span>
    <input required value={f.usuario} onChange={(e) => setF((x) => ({ ...x, usuario: e.target.value }))} placeholder={fact ? "Usuario" : "Account SID"} aria-label={fact ? "Usuario" : "Account SID"} autoComplete="off" className={campo} />
    <input required type="password" value={f.clave} onChange={(e) => setF((x) => ({ ...x, clave: e.target.value }))} placeholder={fact ? "Contraseña" : "Auth Token"} aria-label={fact ? "Contraseña" : "Auth Token"} autoComplete="new-password" className={campo} />
    {fact && <select value={f.iva} onChange={(e) => setF((x) => ({ ...x, iva: e.target.value }))} aria-label="IVA de sus precios" className={campo}><option value="0.16">IVA 16 %</option><option value="0.08">IVA 8 %</option><option value="0">IVA 0 %</option></select>}
    {fact && <label className="flex items-center gap-1 text-[11px]"><input type="checkbox" checked={f.produccion} onChange={(e) => setF((x) => ({ ...x, produccion: e.target.checked }))} />Facturas reales</label>}
    {numeros.length > 0 && <select value={f.numero} onChange={(e) => setF((x) => ({ ...x, numero: e.target.value }))} aria-label="Número" className={campo}>{numeros.map((n) => <option key={n}>{n}</option>)}</select>}
    <button disabled={ocupado} className="rounded bg-zinc-900 px-3 py-1 text-xs text-white disabled:opacity-50">{ocupado ? "Revisando…" : "Conectar"}</button>
    {msg && <span role="alert" className="w-full text-[11px] text-red-600">{msg}</span>}
  </form>;
}
