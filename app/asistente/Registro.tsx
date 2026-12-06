"use client";

import { useState } from "react";

const WA = "https://wa.me/523329621602?text=demo%20inventario";
type Fase = { t: "form" } | { t: "listo"; pago: string | null; yaRegistrado: boolean };

/** Registro en 2 pasos dentro de un panel: número + privacidad → prueba lista (tarjeta, si está configurada, y WhatsApp). */
export default function Registro({ onCerrar }: { onCerrar: () => void }) {
  const [numero, setNumero] = useState("");
  const [acepto, setAcepto] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [fase, setFase] = useState<Fase>({ t: "form" });

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setError("");
    setEnviando(true);
    try {
      const res = await fetch("/api/asistente/registro", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ numero, acepto }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) setFase({ t: "listo", pago: data.pago ?? null, yaRegistrado: !!data.yaRegistrado });
      else if (data.error === "numero_invalido") setError("Revisa tu número: 10 dígitos, con lada.");
      else if (res.status === 429) setError("Demasiados intentos. Prueba más tarde.");
      else setError("No pudimos registrarte ahora. Inténtalo de nuevo.");
    } catch {
      setError("Se cortó la conexión. Inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0d0d14]/70 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="Registro">
      <div className="asi-in w-full max-w-md rounded-2xl bg-[#f6f3ec] p-5 text-[#0d0d14] shadow-[6px_6px_0_#c4a882]">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold">{fase.t === "form" ? "Registra tu WhatsApp" : "Tu prueba está lista"}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="text-2xl leading-none text-zinc-500">×</button>
        </div>
        {fase.t === "form" ? (
          <form onSubmit={registrar} className="space-y-3 text-sm">
            <p className="text-zinc-600">Es el número con el que hablarás con Nasus Assistant. 5 días gratis, hasta 50 movimientos.</p>
            <label className="block"><span className="mb-1 block text-xs uppercase tracking-widest text-[#94702f]">Tu WhatsApp</span>
              <input value={numero} onChange={(e) => setNumero(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="33 1234 5678" maxLength={20} className="w-full rounded-lg border border-[#0d0d14]/25 bg-white px-3 py-3 text-base focus:border-[#007f89] focus:outline-none" />
            </label>
            <label className="flex items-start gap-2 text-xs text-zinc-600">
              <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#007f89]" />
              <span>Acepto el <a href="/privacidad#asistente" target="_blank" rel="noopener" className="underline">aviso de privacidad</a>: Nasus usará mi número y lo que registre solo para operar mi prueba y mi inventario.</span>
            </label>
            {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
            <button disabled={!acepto || numero.replace(/\D/g, "").length < 10 || enviando} className="w-full rounded-lg bg-[#0d0d14] px-4 py-3 font-semibold text-[#f6f3ec] disabled:opacity-40">{enviando ? "Registrando…" : "Registrar y empezar"}</button>
          </form>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="text-zinc-600">{fase.yaRegistrado ? "Ese número ya tiene un espacio. Escríbele al asistente y seguimos." : "Número registrado. Tienes 5 días y hasta 50 movimientos. Cuando termines puedes cancelar cuando quieras."}</p>
            {fase.pago ? (
              <>
                <a href={fase.pago} className="block rounded-lg bg-[#c4a882] px-4 py-3 text-center font-semibold text-[#0d0d14]">1 · Agregar tarjeta (no se cobra hoy)</a>
                <a href={WA} className="block rounded-lg bg-[#0d0d14] px-4 py-3 text-center font-semibold text-[#f6f3ec]">2 · Abrir WhatsApp</a>
              </>
            ) : (
              <>
                <a href={WA} className="block rounded-lg bg-[#0d0d14] px-4 py-3 text-center font-semibold text-[#f6f3ec]">Abrir WhatsApp y empezar</a>
                <p className="text-xs text-zinc-500">Al terminar los 5 días te escribimos para activar tu membresía.</p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
