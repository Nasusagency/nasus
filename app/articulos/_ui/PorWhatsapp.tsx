"use client";

import { trackNoticiero } from "@/app/_components/AcquisitionTracker";

/**
 * Del blog al noticiero. Usa api.whatsapp.com y no wa.me a propósito: AcquisitionTracker cuenta los wa.me
 * como contacto comercial y cambiaría el texto del que depende el registro.
 */
export default function PorWhatsapp({ href }: { href: string }) {
  const u = new URL(href);
  const destino = `https://api.whatsapp.com/send?phone=${u.pathname.slice(1)}&text=${encodeURIComponent(u.searchParams.get("text") ?? "")}`;
  return <section aria-labelledby="por-whatsapp" className="mt-14 rounded-2xl border border-[#c4a882]/40 p-5 sm:p-6">
    <h2 id="por-whatsapp" className="font-display text-xl font-bold text-zinc-100">Aplícala en tu negocio</h2>
    <p className="mt-2 text-sm leading-6 text-zinc-400">Te mandamos esta nota por WhatsApp con tres pasos para tu giro y quedas en la lista del noticiero. Es gratis y sales cuando quieras escribiendo SALIR.</p>
    <a href={destino} target="_blank" rel="noopener noreferrer" onClick={trackNoticiero} className="mi-cta mi-press mt-4 inline-flex min-h-12 items-center gap-2 rounded-lg bg-[#c4a882] px-5 text-sm font-bold text-[#0d0d14]">Recibirla por WhatsApp <span className="mi-flecha" aria-hidden="true">→</span></a>
  </section>;
}
