"use client";

import { useState } from "react";

type Metodo = "mercadopago" | "paypal" | "stripe";
const NOMBRE: Record<Metodo, string> = { mercadopago: "Tarjeta (Mercado Pago)", paypal: "PayPal", stripe: "Tarjeta o Link (Stripe)" };

/** Pagar la membresía desde el tablero: el dueño elige cómo y va al pago del proveedor. */
export default function Membresia({ token, metodos, precio }: { token: string; metodos: Metodo[]; precio: string }) {
  const [correo, setCorreo] = useState("");
  const [ocupado, setOcupado] = useState<Metodo | null>(null);
  const [error, setError] = useState("");

  async function pagar(m: Metodo) {
    setError("");
    setOcupado(m);
    try {
      const res = await fetch(`/api/asistente/${token}/pagar`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ proveedor: m, correo: correo.trim() }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && typeof d.url === "string") { window.location.assign(d.url); return; }
      setError(d.error === "correo_invalido" ? "Escribe tu correo: Mercado Pago lo pide." : d.error === "ya_activa" ? "Tu membresía ya está activa." : d.error === "limite" ? "Demasiados intentos. Prueba más tarde." : "No pudimos abrir el pago. Inténtalo de nuevo.");
    } catch { setError("Se cortó la conexión. Inténtalo de nuevo."); }
    setOcupado(null);
  }

  return (
    <div className="space-y-3 rounded-xl border border-white/10 p-4 text-sm">
      <p className="text-zinc-300">Activa el cobro mensual de tu plan: <b>{precio}</b> al mes, IVA incluido. El primer cobro es 5 días después de activarlo y cancelas cuando quieras escribiendo CANCELAR MEMBRESÍA.</p>
      {metodos.includes("mercadopago") && (
        <label className="block"><span className="mb-1 block text-xs text-zinc-400">Tu correo (lo pide Mercado Pago)</span>
          <input value={correo} onChange={(e) => setCorreo(e.target.value)} type="email" autoComplete="email" maxLength={120} placeholder="tu@correo.com" className="w-full max-w-sm rounded-lg border border-white/15 bg-transparent px-3 py-2" /></label>
      )}
      <div className="flex flex-wrap gap-2">
        {metodos.map((m) => <button key={m} type="button" disabled={!!ocupado} onClick={() => pagar(m)} className="rounded-lg bg-[#c4a882] px-4 py-2 font-semibold text-black disabled:opacity-50">{ocupado === m ? "Abriendo…" : `Pagar con ${NOMBRE[m]}`}</button>)}
      </div>
      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
