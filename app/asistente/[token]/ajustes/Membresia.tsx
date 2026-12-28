"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { OpcionMembresia } from "@/lib/asistente/membresia-store";
import { WA_ASISTENTE_NUMERO } from "@/lib/asistente/giro";
import { IconoPago, TEXTO_PAGO, type Metodo } from "../../_ui/Pagos";

const ERRORES: Record<string, string> = {
  correo_invalido: "Revisa tu correo: Mercado Pago lo pide.", ya_activa: "Ese plan ya lo tienes pagado.", ya_pagada: "Tu pago ya quedó. Actualiza la página.",
  limite: "Demasiados intentos. Prueba más tarde.", sin_prueba: "Tu prueba ya terminó: escoge tu plan y paga para seguir.", administrada: "Tu plan lo lleva directamente el equipo de Nasus.",
};

/** Escoger plan, ver cuándo es el primer cobro y pagar; o cancelar. Los días y el precio los calcula el servidor. */
export default function Membresia({ token, estado, opciones, inicial, puedeProbar, puedeCancelar, aviso }: { token: string; estado: string; opciones: OpcionMembresia[]; inicial: string; puedeProbar: boolean; puedeCancelar: boolean; aviso: "ok" | "espera" | null }) {
  const router = useRouter();
  const [plan, setPlan] = useState(inicial);
  const [correo, setCorreo] = useState("");
  const [pideCorreo, setPideCorreo] = useState(false);
  const [ocupado, setOcupado] = useState<Metodo | "probar" | null>(null);
  const [error, setError] = useState("");
  const elegida = opciones.find((o) => o.id === plan) ?? opciones[0];
  const [principal, ...otros] = elegida?.metodos ?? [];

  async function mandar(cuerpo: Record<string, unknown>): Promise<{ ok: boolean; url?: string }> {
    const res = await fetch(`/api/asistente/${token}/pagar`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) setError(ERRORES[d.error] ?? "No pudimos hacerlo ahora. Inténtalo de nuevo.");
    return { ok: res.ok, url: typeof d.url === "string" ? d.url : undefined };
  }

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
      const r = await mandar({ plan: elegida.id, proveedor: m, correo: correo.trim() });
      if (r.url) { window.location.assign(r.url); return; }
    } catch { setError("Se cortó la conexión. Inténtalo de nuevo."); }
    setOcupado(null);
  }

  async function probar() {
    setError(""); setOcupado("probar");
    try { if ((await mandar({ accion: "probar", plan: elegida.id })).ok) router.refresh(); } catch { setError("Se cortó la conexión. Inténtalo de nuevo."); }
    setOcupado(null);
  }

  return (
    <div className="space-y-4 rounded-xl border border-white/10 p-4 text-sm">
      {aviso === "ok" && <p role="status" className="rounded-lg bg-emerald-400/10 px-3 py-2 text-emerald-200">🎉 Tu pago quedó registrado. Ya puedes seguir usando tu asistente.</p>}
      {aviso === "espera" && <p role="status" className="rounded-lg bg-amber-400/10 px-3 py-2 text-amber-200">Estamos esperando la confirmación de tu pago; puede tardar unos minutos. Si ya pagaste, no pagues otra vez: te avisamos por WhatsApp.</p>}
      <p className="text-zinc-300">{estado}</p>
      {elegida && <>
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Plan">
          {opciones.map((o) => <button key={o.id} type="button" role="radio" aria-checked={o.id === elegida.id} onClick={() => { setPlan(o.id); setError(""); }}
            className={`rounded-lg border p-3 text-left transition-colors ${o.id === elegida.id ? "border-[#c4a882] bg-[#c4a882]/10" : "border-white/10 hover:border-white/30"}`}>
            <span className="flex items-baseline justify-between gap-2"><b>{o.nombre}</b>{o.actual && <span className="text-[11px] text-[#7fe9f0]">tu plan</span>}</span>
            <span className="mt-1 block text-zinc-300">{o.precio} <span className="text-xs text-zinc-500">al mes</span></span>
          </button>)}
        </div>
        <p className="text-zinc-300">{elegida.nota} <a href="/asistente/planes" target="_blank" rel="noopener" className="text-zinc-400 underline">Qué trae cada plan</a></p>
        {principal && <button type="button" disabled={!!ocupado} onClick={() => pagar(principal)} className="flex w-full max-w-sm items-center justify-center gap-3 rounded-lg bg-[#c4a882] px-4 py-3 font-semibold text-black disabled:opacity-50">
          <IconoPago m={principal} /> {ocupado === principal ? "Abriendo…" : `${elegida.boton} con ${principal === "stripe" ? "tarjeta o Link" : TEXTO_PAGO[principal]}`}</button>}
        {otros.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span>{ocupado && ocupado !== principal && ocupado !== "probar" ? `Abriendo ${TEXTO_PAGO[ocupado]}…` : "o paga con"}</span>
            {otros.map((m) => <button key={m} type="button" disabled={!!ocupado} onClick={() => pagar(m)} aria-label={`Pagar con ${TEXTO_PAGO[m]}`} title={TEXTO_PAGO[m]}
              className="flex h-11 w-14 items-center justify-center rounded-lg bg-white transition hover:opacity-90 disabled:opacity-50"><IconoPago m={m} className="h-6 w-auto" /></button>)}
            {otros.includes("paypal") && elegida.dias !== 5 && <span>Con PayPal el primer cobro es en 5 días.</span>}
          </div>
        )}
        {pideCorreo && otros.concat(principal ?? []).includes("mercadopago") && (
          <form onSubmit={(e) => { e.preventDefault(); void pagar("mercadopago"); }} className="max-w-sm space-y-2">
            <label className="block"><span className="mb-1 block text-xs text-zinc-400">Tu correo (lo pide Mercado Pago)</span>
              <input autoFocus value={correo} onChange={(e) => setCorreo(e.target.value)} type="email" autoComplete="email" maxLength={120} placeholder="tu@correo.com" className="w-full rounded-lg border border-white/15 bg-transparent px-3 py-2 text-base" /></label>
            <button disabled={!!ocupado} className="rounded-lg border border-white/25 px-4 py-2 font-semibold disabled:opacity-50">{ocupado === "mercadopago" ? "Abriendo…" : "Continuar con Mercado Pago"}</button>
          </form>
        )}
        {puedeProbar && !elegida.actual && <button type="button" disabled={!!ocupado} onClick={probar} className="rounded-lg border border-white/25 px-4 py-2 font-semibold disabled:opacity-50">{ocupado === "probar" ? "Cambiando…" : `Solo probar ${elegida.nombre} lo que queda de mi prueba`}</button>}
      </>}
      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
      <p className="text-xs text-zinc-500">Precios en pesos, IVA incluido. {puedeCancelar && <>Cancelas cuando quieras y lo que ya pagaste se respeta: <a href={`https://wa.me/${WA_ASISTENTE_NUMERO}?text=${encodeURIComponent("CANCELAR MEMBRESÍA")}`} target="_blank" rel="noopener noreferrer" className="underline">cancelar por WhatsApp</a>.</>}</p>
    </div>
  );
}
