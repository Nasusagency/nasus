"use client";

import { useState } from "react";
import { IconoPago, TEXTO_PAGO, type Metodo } from "../../_ui/Pagos";

/** Pagar la membresía desde el tablero: tarjeta o Link en grande y, abajo, los íconos de las otras formas. */
export default function Membresia({ token, metodos, precio }: { token: string; metodos: Metodo[]; precio: string }) {
  const [correo, setCorreo] = useState("");
  const [pideCorreo, setPideCorreo] = useState(false);
  const [ocupado, setOcupado] = useState<Metodo | null>(null);
  const [error, setError] = useState("");
  const [principal, ...otros] = metodos;

  async function pagar(m: Metodo) {
    setError("");
    // Mercado Pago pide el correo: primero se muestra el campo y con él se continúa.
    if (m === "mercadopago" && !correo.trim()) {
      if (pideCorreo) setError("Escribe tu correo: Mercado Pago lo pide.");
      setPideCorreo(true);
      return;
    }
    setOcupado(m);
    try {
      const res = await fetch(`/api/asistente/${token}/pagar`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ proveedor: m, correo: correo.trim() }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && typeof d.url === "string") { window.location.assign(d.url); return; }
      setError(d.error === "correo_invalido" ? "Revisa tu correo: Mercado Pago lo pide." : d.error === "ya_activa" ? "Tu membresía ya está activa." : d.error === "limite" ? "Demasiados intentos. Prueba más tarde." : "No pudimos abrir el pago. Inténtalo de nuevo.");
    } catch { setError("Se cortó la conexión. Inténtalo de nuevo."); }
    setOcupado(null);
  }

  return (
    <div className="space-y-3 rounded-xl border border-white/10 p-4 text-sm">
      <p className="text-zinc-300">Activa el cobro mensual de tu plan: <b>{precio}</b> al mes, IVA incluido. El primer cobro es 5 días después de activarlo y cancelas cuando quieras escribiendo CANCELAR MEMBRESÍA.</p>
      <button type="button" disabled={!!ocupado} onClick={() => pagar(principal)} className="flex w-full max-w-sm items-center justify-center gap-3 rounded-lg bg-[#c4a882] px-4 py-3 font-semibold text-black disabled:opacity-50">
        <IconoPago m={principal} /> {ocupado === principal ? "Abriendo…" : `Pagar con ${principal === "stripe" ? "tarjeta o Link" : TEXTO_PAGO[principal]}`}</button>
      {otros.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span>{ocupado && ocupado !== principal ? `Abriendo ${TEXTO_PAGO[ocupado]}…` : "o paga con"}</span>
          {otros.map((m) => <button key={m} type="button" disabled={!!ocupado} onClick={() => pagar(m)} aria-label={`Pagar con ${TEXTO_PAGO[m]}`} title={TEXTO_PAGO[m]}
            className="flex h-11 w-14 items-center justify-center rounded-lg bg-white transition hover:opacity-90 disabled:opacity-50"><IconoPago m={m} className="h-6 w-auto" /></button>)}
        </div>
      )}
      {pideCorreo && (
        <form onSubmit={(e) => { e.preventDefault(); void pagar("mercadopago"); }} className="max-w-sm space-y-2">
          <label className="block"><span className="mb-1 block text-xs text-zinc-400">Tu correo (lo pide Mercado Pago)</span>
            <input autoFocus value={correo} onChange={(e) => setCorreo(e.target.value)} type="email" autoComplete="email" maxLength={120} placeholder="tu@correo.com" className="w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-base" /></label>
          <button disabled={!!ocupado} className="rounded-lg border border-white/25 px-4 py-2 font-semibold disabled:opacity-50">{ocupado === "mercadopago" ? "Abriendo…" : "Continuar con Mercado Pago"}</button>
        </form>
      )}
      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
