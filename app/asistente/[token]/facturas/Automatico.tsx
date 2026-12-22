"use client";

import { useAccion } from "./accion";

type Cual = "enlace" | "auto_clientes" | "auto_global";
const PARTES: Array<{ id: Cual; icono: string; titulo: string; texto: string }> = [
  { id: "enlace", icono: "📲", titulo: "Tu cliente la pide solo", texto: "El ticket trae un enlace y un QR. Escribe sus datos y le llega a su correo; tú no haces nada." },
  { id: "auto_clientes", icono: "🔁", titulo: "A tus clientes de siempre", texto: "Al cobrarle a alguien marcado como «Siempre», su factura sale en ese momento." },
  { id: "auto_global", icono: "🌎", titulo: "La global del mes", texto: "El día 1 se factura a «público en general» todo lo de la Caja que nadie pidió, desde hoy en adelante." },
];

export default function Automatico({ token, puede, estado, frecuentes }: { token: string; puede: boolean; estado: Record<Cual, boolean>; frecuentes: number }) {
  const { hacer, ocupado, error } = useAccion(token);
  return <div className="space-y-2">
    <ul className="grid gap-3 md:grid-cols-3">{PARTES.map((p) => {
      const on = estado[p.id];
      return <li key={p.id} className={`flex flex-col rounded-2xl border p-4 transition-colors ${on ? "border-emerald-400/40 bg-emerald-400/[.04]" : "border-white/[.08] bg-white/[.02]"}`}>
        <div className="flex items-start justify-between gap-3">
          <span aria-hidden className="text-2xl">{p.icono}</span>
          <button type="button" role="switch" aria-checked={on} aria-label={p.titulo} disabled={!puede || ocupado !== null} onClick={() => hacer(p.id, { accion: "auto", cual: p.id, encendido: !on })}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${on ? "bg-emerald-500" : "bg-white/15"}`}>
            <span aria-hidden className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform ${on ? "translate-x-5" : ""}`} />
          </button>
        </div>
        <p className="mt-3 font-semibold">{p.titulo}</p>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400">{p.texto}</p>
        {p.id === "auto_clientes" && on && <p className="mt-2 text-xs text-zinc-500">{frecuentes ? `${frecuentes} ${frecuentes === 1 ? "cliente" : "clientes"} en «Siempre»` : "Falta marcar a alguien como «Siempre», abajo."}</p>}
      </li>;
    })}</ul>
    {!puede && <p className="text-xs text-zinc-500">Solo el dueño lo enciende o apaga.</p>}
    {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
  </div>;
}
