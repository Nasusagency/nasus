"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

/** Reloj de un segundo (sin setState en efectos). */
function suscribir(aviso: () => void) {
  const id = window.setInterval(aviso, 1000);
  return () => window.clearInterval(id);
}
const ahoraSeg = () => Math.floor(Date.now() / 1000);
const dos = (n: number) => String(n).padStart(2, "0");

export interface BandaPromoProps {
  emoji: string;
  etiqueta: string;
  /** ISO con zona: fin de la promoción. */
  hasta: string;
  hastaTexto: string;
  descuento: number;
  precio: string;
}

/**
 * Banda de promoción arriba de todo el sitio (tipo marquesina). Los datos vienen del servidor
 * (la página se regenera cada hora); el contador corre en el navegador. Al terminar se oculta sola.
 */
export default function BandaPromo({ emoji, etiqueta, hasta, hastaTexto, descuento, precio }: BandaPromoProps) {
  const seg = useSyncExternalStore(suscribir, ahoraSeg, () => null);
  const fin = Math.floor(Date.parse(hasta) / 1000);
  if (seg !== null && seg > fin) return null;

  let reloj = `hasta el ${hastaTexto}`;
  if (seg !== null) {
    const r = fin - seg;
    const d = Math.floor(r / 86400), h = Math.floor((r % 86400) / 3600), m = Math.floor((r % 3600) / 60), s = r % 60;
    reloj = `termina en ${d}d ${dos(h)}h ${dos(m)}m ${dos(s)}s`;
  }

  const items = [
    <b key="p" className="text-[#050508]">{emoji} {etiqueta}{descuento > 0 ? ` −${descuento}%` : ""}</b>,
    <span key="d">Nasus Assistant desde <b className="text-[#050508]">{precio}</b> al mes</span>,
    <span key="r" className="tabular-nums">{reloj}</span>,
    "5 días de prueba gratis",
    "Conservas tu precio mientras sigas activo",
    "Cancelas cuando quieras",
  ];
  const fila = (copia: boolean) => (
    <span aria-hidden={copia || undefined} className="flex shrink-0 items-center">
      {items.map((it, i) => (
        <span key={i} className="flex items-center whitespace-nowrap">
          <span className="px-5">{it}</span>
          <span aria-hidden="true" className="text-[#050508]/40">✦</span>
        </span>
      ))}
    </span>
  );

  return (
    <Link
      href="/asistente"
      data-cta-location="banda_promo"
      aria-label={`${etiqueta}: Nasus Assistant desde ${precio} al mes, ${reloj}. Probar 5 días gratis`}
      className="banda-promo relative z-[55] block overflow-hidden bg-[#c4a882] py-2 font-mono text-[12px] text-[#050508]/80 transition-colors hover:bg-[#d6bd97] max-md:text-[11px]"
    >
      <span className="banda-promo__pista flex w-max">
        {fila(false)}
        {fila(true)}
      </span>
    </Link>
  );
}
