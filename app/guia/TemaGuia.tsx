"use client";

import { CLAVE_TEMA } from "@/lib/guia/tema";

/**
 * Botón Día / Noche de la guía y la investigación. Noche (fondo negro) es el
 * default de la marca; Día pone fondo blanco reutilizando `.theme-light`
 * (globals.css) más `.guia-blanco`. La preferencia vive en localStorage del
 * visitante (solo comodidad: si falla, se queda en noche). Sin estado de
 * React: el DOM manda y el CSS muestra la etiqueta correcta.
 */
const CLASES_DIA = ["theme-light", "guia-blanco"];

function cambiar() {
  const el = document.querySelector<HTMLElement>("[data-guia-marco]");
  if (!el) return;
  const dia = !el.classList.contains("guia-blanco");
  for (const c of CLASES_DIA) el.classList.toggle(c, dia);
  try { localStorage.setItem(CLAVE_TEMA, dia ? "dia" : "noche"); } catch { /* sin almacenamiento */ }
}

export default function TemaGuia() {
  return <button
    type="button"
    onClick={cambiar}
    aria-label="Cambiar entre fondo negro y fondo blanco"
    className="shrink-0 whitespace-nowrap rounded-md border border-zinc-800 px-2 py-1 font-mono text-xs text-zinc-400 transition-colors hover:text-white"
  ><span className="guia-solo-noche">☀ Día</span><span className="guia-solo-dia">☾ Noche</span></button>;
}
