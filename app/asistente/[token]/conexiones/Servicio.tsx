"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  token: string; servicio: string; nombre: string; descripcion: string; pasos: string[];
  dato: { etiqueta: string; ejemplo: string } | null;
  estado: "conectada" | "con_error" | "solicitada" | "rechazada" | "sin_conectar";
  detalle: string | null; puedePedir: boolean;
};

const ETIQUETA: Record<Props["estado"], [string, string]> = {
  conectada: ["Vinculada", "bg-emerald-500/15 text-emerald-300"],
  con_error: ["Revisar", "bg-amber-500/15 text-amber-300"],
  solicitada: ["En revisión", "bg-sky-500/15 text-sky-300"],
  rechazada: ["No se pudo", "bg-red-500/15 text-red-300"],
  sin_conectar: ["Sin vincular", "bg-white/10 text-zinc-400"],
};

export default function Servicio(p: Props) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [dato, setDato] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  async function enviar(accion: "solicitar" | "cancelar") {
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${p.token}/conexiones`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion, servicio: p.servicio, dato, nota }) }).catch(() => null);
    setOcupado(false);
    if (!r?.ok) {
      const j = await r?.json().catch(() => null) as { error?: string } | null;
      setError(j?.error === "dato_invalido" ? `Revisa el dato: debe verse como ${p.dato?.ejemplo}.` : "No se pudo enviar. Intenta de nuevo.");
      return;
    }
    setAbierto(false); router.refresh();
  }
  const [txt, clase] = ETIQUETA[p.estado];
  return <li className="rounded-xl border border-white/10 p-4 text-sm">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold">{p.nombre}</p>
        <p className="text-xs text-zinc-400">{p.descripcion}</p>
      </div>
      <span className={`rounded-full px-2 py-0.5 text-[11px] ${clase}`}>{txt}</span>
    </div>
    {p.detalle && <p className="mt-2 text-xs text-zinc-400">{p.detalle}</p>}
    {p.puedePedir && (p.estado === "sin_conectar" || p.estado === "rechazada") && !abierto && <button type="button" onClick={() => setAbierto(true)} className="mt-3 rounded-lg bg-[#c4a882] px-3 py-1.5 text-xs font-semibold text-[#050508]">{p.dato ? "Vincular" : "Pedir vinculación"}</button>}
    {p.puedePedir && p.estado === "solicitada" && <button type="button" disabled={ocupado} onClick={() => enviar("cancelar")} className="mt-3 text-xs text-zinc-500 underline">Cancelar solicitud</button>}
    {abierto && <div className="mt-3 space-y-2">
      <ol className="list-decimal space-y-1 pl-4 text-xs text-zinc-300">{p.pasos.map((x) => <li key={x}>{x}</li>)}</ol>
      {p.dato && <label className="block text-xs text-zinc-400">{p.dato.etiqueta}
        <input value={dato} maxLength={40} onChange={(e) => setDato(e.target.value)} placeholder={p.dato.ejemplo} className="mt-1 w-full rounded border border-white/10 bg-transparent px-2 py-1.5 font-mono text-sm text-[#f6f3ec]" /></label>}
      <label className="block text-xs text-zinc-400">Algo que debamos saber (opcional)
        <input value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} className="mt-1 w-full rounded border border-white/10 bg-transparent px-2 py-1.5 text-sm text-[#f6f3ec]" /></label>
      <div className="flex gap-3">
        <button type="button" disabled={ocupado || (!!p.dato && !dato.trim())} onClick={() => enviar("solicitar")} className="rounded-lg bg-[#c4a882] px-3 py-1.5 text-xs font-semibold text-[#050508] disabled:opacity-40">Enviar</button>
        <button type="button" onClick={() => setAbierto(false)} className="text-xs text-zinc-500">Cancelar</button>
      </div>
      {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
    </div>}
  </li>;
}
