"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Pro Max: cuentas de anuncios del cliente (ya compartidas con el Business Manager / MCC de Nasus)
 * y artículos publicados, con «Retirar».
 */
export default function AnunciosArticulos({ id, meta, google, syncAt, error, articulos }: {
  id: string; meta: string | null; google: string | null; syncAt: string | null; error: string | null;
  articulos: Array<{ id: string; titulo: string | null; tema: string; estado: string; url: string | null }>;
}) {
  const router = useRouter();
  const [m, setM] = useState(meta ?? "");
  const [g, setG] = useState(google ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  async function enviar(body: Record<string, unknown>) {
    setOcupado(true); setAviso(null);
    const r = await fetch(`/api/admin/asistente/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const j = await r?.json().catch(() => null) as { error?: string | null; filas?: number } | null;
    setAviso(!r?.ok ? (j?.error === "cuenta_invalida" ? "Cuenta inválida: Meta = solo dígitos (con o sin act_), Google = 10 dígitos." : "No se pudo guardar.") : body.accion === "anuncios" ? (j?.error ? `Guardado, pero la sincronización falló: ${j.error}` : `Listo: ${j?.filas ?? 0} filas sincronizadas.`) : null);
    setOcupado(false);
    router.refresh();
  }
  const input = "w-36 rounded-lg border border-zinc-300 px-2 py-1 font-mono text-[11px]";
  return <div className="mt-2 space-y-2 rounded-lg bg-zinc-50 p-2.5">
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-medium text-zinc-600">Anuncios:</span>
      <input value={m} onChange={(e) => setM(e.target.value)} placeholder="Meta act_…" className={input} aria-label="Cuenta de Meta" />
      <input value={g} onChange={(e) => setG(e.target.value)} placeholder="Google 123-456-7890" className={input} aria-label="Cliente de Google Ads" />
      <button disabled={ocupado} onClick={() => enviar({ accion: "anuncios", meta: m, google: g })} className="rounded-lg border border-zinc-300 px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-white disabled:opacity-40">Guardar y sincronizar</button>
      <span className="text-[10px] text-zinc-500">{syncAt ? `última: ${new Date(syncAt).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}` : "sin sincronizar"}{error ? ` · error ${error}` : ""}</span>
    </div>
    {aviso && <p className="text-[11px] text-zinc-600">{aviso}</p>}
    {articulos.length > 0 && <ul className="space-y-1">{articulos.map((a) => <li key={a.id} className="flex flex-wrap items-center gap-2 text-[11px]">
      <span className="rounded-full bg-white px-2 py-0.5 text-zinc-500">{a.estado}</span>
      {a.url ? <a href={a.url} target="_blank" rel="noreferrer" className="text-zinc-800 underline-offset-2 hover:underline">{a.titulo ?? a.tema}</a> : <span className="text-zinc-700">{a.titulo ?? a.tema}</span>}
      {a.estado !== "generando" && <button disabled={ocupado} onClick={() => window.confirm("¿Retirar este artículo? Deja de mostrarse.") && enviar({ accion: "retirar_articulo", articulo: a.id })} className="text-red-600 hover:underline disabled:opacity-40">Retirar</button>}
    </li>)}</ul>}
  </div>;
}
