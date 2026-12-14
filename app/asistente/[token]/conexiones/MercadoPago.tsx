"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const boton = "inline-block rounded-lg bg-[#c4a882] px-3 py-1.5 text-xs font-semibold text-[#050508]";

/** Cobrar con Mercado Pago en la caja: el dueño conecta SU cuenta; el dinero llega directo a ella. */
export default function MercadoPago({ token, disponible, cuenta, esDueno, aviso }: { token: string; disponible: boolean; cuenta: { nombre: string | null; conError: boolean } | null; esDueno: boolean; aviso: { ok: boolean; txt: string } | null }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function desconectar() {
    if (!window.confirm("¿Desconectar Mercado Pago? La caja ya no podrá crear enlaces de pago. Los enlaces que ya mandaste dejan de registrarse solos.")) return;
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${token}/caja`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "mp_desconectar" }) }).catch(() => null);
    setOcupado(false);
    if (!r?.ok) { setError("No se pudo. Intenta de nuevo."); return; }
    router.refresh();
  }

  const [txt, clase] = cuenta?.conError ? ["Revisar", "bg-amber-500/15 text-amber-300"] : cuenta ? ["Conectada", "bg-emerald-500/15 text-emerald-300"]
    : disponible ? ["Sin conectar", "bg-white/10 text-zinc-400"] : ["Muy pronto", "bg-white/10 text-zinc-400"];
  return <li id="mercadopago" className="scroll-mt-20 rounded-xl border border-white/10 p-4 text-sm">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold"><span aria-hidden className="mr-1.5">💳</span>Cobrar con Mercado Pago</p>
        <p className="text-xs text-zinc-400">Conecta tu cuenta de Mercado Pago y en la Caja crea un enlace o un código QR por el total. El dinero llega directo a tu cuenta (Nasus no cobra comisión ni toca tu dinero) y la venta se registra sola al pagarse.</p>
      </div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${clase}`}>{txt}</span>
    </div>
    {aviso && <p role="status" className={`mt-2 rounded-lg px-3 py-2 text-xs ${aviso.ok ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-300"}`}>{aviso.txt}</p>}
    {cuenta && <p className="mt-2 text-xs text-zinc-400">Cuenta: {cuenta.nombre ?? "Mercado Pago"}{cuenta.conError ? " · vuelve a conectarla" : ""}</p>}
    <div className="mt-3 flex flex-wrap items-center gap-3">
      {disponible && esDueno && (!cuenta || cuenta.conError) && <a href={`/api/asistente/${token}/mercadopago/conectar`} className={boton}>Conectar Mercado Pago</a>}
      {cuenta && esDueno && <button type="button" disabled={ocupado} onClick={desconectar} className="text-xs text-zinc-500 underline disabled:opacity-50">Desconectar</button>}
      {!esDueno && !cuenta && disponible && <p className="text-xs text-zinc-500">Solo el dueño la conecta.</p>}
    </div>
    {error && <p className="mt-2 text-xs text-red-400" role="alert">{error}</p>}
  </li>;
}
