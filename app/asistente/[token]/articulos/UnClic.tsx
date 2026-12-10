"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const post = (token: string, body: object) => fetch(`/api/asistente/${token}/articulos`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  .then(async (r) => ({ ok: r.ok, ...(await r.json().catch(() => ({}))) as { mensaje?: string } })).catch(() => ({ ok: false, mensaje: "Sin conexión." }));

/** «✨ Escribe uno por mí»: un clic y el tema lo elige el asistente. Opcional: escribir el tema. */
export function PedirArticulo({ token, ocupado: enCurso }: { token: string; ocupado: boolean }) {
  const router = useRouter();
  const [tema, setTema] = useState("");
  const [conTema, setConTema] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  async function pedir() {
    setOcupado(true); setMensaje(null);
    const r = await post(token, { accion: "pedir", tema: conTema ? tema : "" });
    setOcupado(false); setMensaje(r.mensaje ?? (r.ok ? "Listo." : "No se pudo."));
    if (r.ok) { setTema(""); setConTema(false); router.refresh(); }
  }
  return <div className="space-y-3 rounded-2xl border border-[#c4a882]/30 bg-[#c4a882]/[.04] p-4 text-sm">
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={ocupado || enCurso} onClick={pedir} className="rounded-lg bg-[#c4a882] px-4 py-2 font-semibold text-[#0d0d14] disabled:opacity-50">
        {ocupado ? "Pidiendo…" : enCurso ? "✍️ Escribiendo uno…" : conTema ? "Escríbelo" : "✨ Escribe uno por mí"}
      </button>
      {!conTema && <button type="button" onClick={() => setConTema(true)} className="text-xs text-zinc-400 underline">Prefiero elegir el tema</button>}
    </div>
    {conTema && <input value={tema} onChange={(e) => setTema(e.target.value)} maxLength={300} autoFocus placeholder="Ej. Cómo elegir el mejor café para tu negocio" className="w-full rounded-lg border border-white/10 bg-transparent px-3 py-2 text-[#f6f3ec]" />}
    <p className="text-xs text-zinc-400">Elijo el tema con lo que vende tu negocio y lo escribo en unos minutos. Te llega la vista previa aquí y por WhatsApp; nada se publica hasta que tú lo apruebes.</p>
    {mensaje && <p className="text-xs text-zinc-200">{mensaje}</p>}
  </div>;
}

/** Publicar o descartar un borrador desde el tablero. */
export function RevisarArticulo({ token, id }: { token: string; id: string }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  async function hacer(accion: "publicar" | "descartar") {
    if (accion === "descartar" && !window.confirm("¿Descartar este borrador?")) return;
    setOcupado(true);
    const r = await post(token, { accion, id });
    setOcupado(false);
    if (!r.ok) { setMensaje(r.mensaje ?? "No se pudo."); return; }
    router.refresh();
  }
  return <span className="inline-flex items-center gap-3">
    <button type="button" disabled={ocupado} onClick={() => hacer("publicar")} className="rounded bg-emerald-500/20 px-2 py-1 text-xs font-semibold text-emerald-200 disabled:opacity-50">Publicar</button>
    <button type="button" disabled={ocupado} onClick={() => hacer("descartar")} className="text-xs text-zinc-500 underline disabled:opacity-50">Descartar</button>
    {mensaje && <span className="text-xs text-red-300">{mensaje}</span>}
  </span>;
}
