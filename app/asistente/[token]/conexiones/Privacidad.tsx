"use client";

import Link from "next/link";
import { useState } from "react";

/** Privacidad y permisos: lo que hace falta para poder mandar correos, y que ya viene incluido. */
export default function Privacidad({ aviso, correoListo, correos }: { aviso: string; correoListo: boolean; correos: string | null }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try { await navigator.clipboard.writeText(aviso); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { /* el enlace queda visible */ }
  }
  const listo = correoListo;
  return <li className="rounded-xl border border-white/10 p-4 text-sm">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold"><span aria-hidden>🔒</span> Privacidad y permisos</p>
        <p className="text-xs text-zinc-400">Lo que la ley pide para mandar correos a tus clientes. Ya viene incluido.</p>
      </div>
      <span className={`rounded-full px-2 py-0.5 text-[11px] ${listo ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>{listo ? "Listo" : "Falta algo"}</span>
    </div>
    <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-300">
      <li>✓ <b>Tu aviso de privacidad ya está publicado.</b> Pon este enlace en el pie de tu página, donde dice «Aviso de privacidad». Si ya tienes uno, agrégale que recibes y respondes mensajes con Nasus Assistant.
        <span className="mt-1 flex flex-wrap items-center gap-3"><button type="button" onClick={copiar} className={`mi-press rounded-lg px-3 py-1.5 text-xs font-semibold text-[#050508] transition-colors ${copiado ? "bg-emerald-400" : "bg-[#c4a882]"}`}>{copiado ? <span className="mi-pop">✓ Copiado</span> : "Copiar enlace"}</button><a href={aviso} target="_blank" rel="noopener" className="underline">Verlo</a></span>
      </li>
      <li>✓ <b>La casilla de permiso</b> viene en tu formulario y en el botón «Contáctanos», siempre sin marcar.</li>
      <li>{correoListo ? "✓" : "⚠️"} <b>Un correo para que te pidan sus datos o su baja.</b> {correoListo ? "Ya aparece en tu aviso." : correos ? <>Ponlo en <Link href={correos} className="underline">Correos</Link> y aparece solo en tu aviso.</> : "Escríbenos por WhatsApp y lo agregamos."}</li>
    </ul>
    <div className="mt-3 rounded-lg bg-white/[.03] p-3 text-xs leading-relaxed text-zinc-400">
      <p><b className="text-zinc-200">Bienvenida, respuestas y avisos</b> de lo que te pidieron: a quien te escribió.</p>
      <p><b className="text-zinc-200">Promociones o prospección:</b> solo a quien marcó la casilla. Nunca a listas compradas ni a contactos que subiste en Excel: el sistema no lo permite.</p>
      <p>Todos tus correos llevan un enlace para darse de baja y se respeta solo.</p>
    </div>
  </li>;
}
