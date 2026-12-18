"use client";

import { useState } from "react";

/** Botón de copiar que cambia a «✓ Copiado» un par de segundos. Si el navegador no deja copiar, el texto sigue visible. */
export default function Copiar({ texto, etiqueta = "Copiar ticket" }: { texto: string; etiqueta?: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 1800); } catch { /* queda a la vista */ }
  }
  return <button type="button" onClick={copiar} aria-live="polite"
    className={`mi-press rounded border px-2 py-1 transition-colors ${copiado ? "border-emerald-400/50 text-emerald-300" : "border-white/10"}`}>
    {copiado ? <span key="ok" className="mi-pop">✓ Copiado</span> : etiqueta}
  </button>;
}
