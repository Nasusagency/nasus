"use client";

import { useEffect, useState } from "react";

const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const MAX_ESPERA_MS = 20 * 60_000;

/** Enlace (y QR) para que el cliente pida su factura. */
export interface FacturaTicket { enlace: string; qr: string | null }
export interface CobroPendiente { id: string; enlace: string; qr: string; monto: number }

/**
 * Espera el pago de un enlace de Mercado Pago: QR para que el cliente lo escanee, enlace para mandarlo y consulta
 * cada 4 s. Al pagarse la venta ya quedó registrada en el servidor (con folio); aquí solo se avisa.
 */
export default function CobroMp({ token, cobro, tel, onPagado, onCerrar }: { token: string; cobro: CobroPendiente; tel: string | null; onPagado: (folio: number | null, factura: FacturaTicket | null) => void; onCerrar: () => void }) {
  const [estado, setEstado] = useState<"pendiente" | "pagado" | "error" | "cancelado" | "vencido">("pendiente");
  const [cancelando, setCancelando] = useState(false);

  useEffect(() => {
    let vivo = true;
    const inicio = Date.now();
    let reloj: ReturnType<typeof setTimeout> | null = null;
    const revisar = async () => {
      if (!vivo) return;
      if (Date.now() - inicio > MAX_ESPERA_MS) { setEstado("vencido"); return; }
      if (document.visibilityState === "visible") {
        const r = await fetch(`/api/asistente/${token}/caja?cobro=${cobro.id}`, { cache: "no-store" }).catch(() => null);
        const j = r ? (await r.json().catch(() => null)) as { estado?: string; folio?: number | null; factura?: FacturaTicket | null } | null : null;
        if (!vivo) return;
        if (j?.estado === "pagado") { setEstado("pagado"); onPagado(j.folio ?? null, j.factura ?? null); return; }
        if (j?.estado === "error") { setEstado("error"); return; }
        if (j?.estado === "cancelado") { setEstado("cancelado"); return; }
      }
      reloj = setTimeout(revisar, 4_000);
    };
    reloj = setTimeout(revisar, 4_000);
    return () => { vivo = false; if (reloj) clearTimeout(reloj); };
  }, [token, cobro.id, onPagado]);

  async function cancelar() {
    setCancelando(true);
    await fetch(`/api/asistente/${token}/caja`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "cobro_mp_cancelar", id: cobro.id }) }).catch(() => null);
    setCancelando(false);
    onCerrar();
  }

  const texto = `Para pagar ${pesos(cobro.monto)} con Mercado Pago: ${cobro.enlace}`;
  return <div className="space-y-3 rounded-lg border border-sky-400/30 bg-sky-400/5 p-3">
    {estado === "pendiente" && <>
      <p className="text-sm text-sky-200">Esperando el pago de {pesos(cobro.monto)}…</p>
      {/* SVG generado en el servidor por la librería de QR con el enlace de Mercado Pago. */}
      <div className="mx-auto w-48 rounded bg-white p-2" aria-label="Código QR para pagar" dangerouslySetInnerHTML={{ __html: cobro.qr }} />
      <p className="text-xs text-zinc-400">Que el cliente escanee el código o mándale el enlace. La venta se registra sola cuando pague.</p>
      <div className="flex flex-wrap gap-2 text-xs">
        <button type="button" onClick={() => navigator.clipboard?.writeText(cobro.enlace)} className="rounded border border-white/10 px-2 py-1">Copiar enlace</button>
        <a href={`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer" className="rounded border border-white/10 px-2 py-1">Mandar por WhatsApp</a>
        <button type="button" disabled={cancelando} onClick={cancelar} className="rounded border border-white/10 px-2 py-1 text-zinc-400 disabled:opacity-50">Cancelar enlace</button>
      </div>
    </>}
    {estado === "error" && <p className="text-sm text-amber-300">Mercado Pago confirmó el pago, pero la venta no se pudo registrar (tu prueba o tus movimientos). Regístrala a mano con «Mercado Pago» como forma de pago o escríbenos.</p>}
    {estado === "cancelado" && <p className="text-sm text-zinc-400">Enlace cancelado.</p>}
    {estado === "vencido" && <p className="text-sm text-zinc-400">Dejé de revisar. Si el cliente paga después, la venta se registra sola y aparece en «Corte de hoy».</p>}
    {estado !== "pendiente" && <button type="button" onClick={onCerrar} className="text-xs text-zinc-500">Cerrar</button>}
  </div>;
}
