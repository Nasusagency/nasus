"use client";

import { useState } from "react";
import { useRouter } from "@/app/admin/(shell)/_ui/router";
import type { TranscripcionPendiente } from "@/lib/crm/bandeja";
import { Button } from "../_ui/Button";
import { InlineMessage } from "../_ui/InlineMessage";

const caja = "rounded-xl border border-zinc-200 bg-white p-4 space-y-3";

function fecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" });
}

export function Bandeja({ conectado, pendientes, leads, redirect }: {
  conectado: boolean;
  pendientes: TranscripcionPendiente[];
  leads: { id: string; etiqueta: string }[];
  redirect: string;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ tono: "success" | "error" | "info"; t: string } | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [eleccion, setEleccion] = useState<Record<string, string>>({});

  async function sincronizar() {
    setOcupado("sync"); setMsg(null);
    const res = await fetch("/api/admin/meet/sincronizar", { method: "POST" });
    const j = await res.json().catch(() => ({})) as { revisadas?: number; registradas?: number; pendientes?: number; sinTranscripcion?: number; message?: string };
    setOcupado(null);
    if (!res.ok) return setMsg({ tono: "error", t: j.message || "No se pudo sincronizar." });
    setMsg({ tono: "success", t: `Reuniones revisadas: ${j.revisadas}. Registradas en su lead: ${j.registradas}. Por asignar: ${j.pendientes}. Aún sin transcripción: ${j.sinTranscripcion}.` });
    router.refresh();
  }

  async function accion(id: string, body: Record<string, unknown>) {
    setOcupado(id); setMsg(null);
    const res = await fetch(`/api/admin/transcripciones/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({})) as { message?: string };
    setOcupado(null);
    if (!res.ok) return setMsg({ tono: "error", t: j.message || "No se pudo." });
    setMsg({ tono: "success", t: body.accion === "asignar" ? "Asignada. Haiku la está procesando; la verás en la ficha del lead." : "Descartada." });
    router.refresh();
  }

  return <div className="space-y-5">
    {msg && <InlineMessage tone={msg.tono}>{msg.t}</InlineMessage>}

    <section className={caja}>
      <p className="text-xs font-semibold tracking-widest text-[#8c6a3b]">GOOGLE MEET</p>
      {conectado ? <>
        <p>✅ Conectado. Se revisa cada 15 minutos (cuando el reloj esté activo) o con el botón.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={sincronizar} disabled={!!ocupado}>{ocupado === "sync" ? "Revisando…" : "Revisar reuniones ahora"}</Button>
          <Button variant="secondary" onClick={() => { window.location.href = "/api/admin/google/conectar"; }}>Reconectar</Button>
        </div>
      </> : <>
        <p>Sin conectar. Necesitas:</p>
        <ol className="list-decimal space-y-1 pl-5 text-xs text-zinc-600">
          <li>Google Workspace con transcripción en Meet (Business Standard o superior) y activar «Transcripción» en la reunión (o que se active sola desde el Admin de Workspace).</li>
          <li>En Google Cloud (el mismo proyecto del correo): habilitar <b>Google Meet REST API</b> y <b>Google Calendar API</b>, y agregar este redirect URI al cliente OAuth: <code className="break-all">{redirect}</code></li>
          <li>Dar clic en «Conectar Google» con la cuenta de Nasus que organiza las reuniones.</li>
        </ol>
        <div><Button onClick={() => { window.location.href = "/api/admin/google/conectar"; }}>Conectar Google</Button></div>
      </>}
    </section>

    <section className={caja}>
      <p className="text-xs font-semibold tracking-widest text-[#8c6a3b]">POR ASIGNAR ({pendientes.length})</p>
      {!pendientes.length && <p className="text-xs text-zinc-500">Nada pendiente. Para que se liguen solas, invita al cliente con el mismo correo que tiene en su lead.</p>}
      {pendientes.map(p => <article key={p.id} className="border-t border-zinc-100 pt-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong>{p.fuente === "google_meet" ? "🤝" : "📞"} {p.titulo || (p.fuente === "google_meet" ? "Reunión de Meet" : "Llamada de WhatsApp")}</strong>
          <span className="text-xs text-zinc-500">{fecha(p.ocurrio_at)}{p.duracion_min != null ? ` · ${p.duracion_min} min` : ""}</span>
        </div>
        {p.correos.length > 0 && <p className="text-xs text-zinc-500">Invitados: {p.correos.join(", ")}</p>}
        <details><summary className="cursor-pointer text-xs text-zinc-500">Ver transcripción ({p.texto.length.toLocaleString("es-MX")} caracteres)</summary>
          <p className="mt-1 max-h-64 overflow-y-auto whitespace-pre-wrap text-xs text-zinc-600">{p.texto}</p></details>
        <div className="flex flex-wrap items-center gap-2">
          <select value={eleccion[p.id] ?? ""} onChange={e => setEleccion({ ...eleccion, [p.id]: e.target.value })} className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm">
            <option value="">Elige el lead…</option>
            {leads.map(l => <option key={l.id} value={l.id}>{l.etiqueta}</option>)}
          </select>
          <Button onClick={() => accion(p.id, { accion: "asignar", contactId: eleccion[p.id], tipo: p.fuente === "google_meet" ? "reunion" : "llamada" })} disabled={!!ocupado || !eleccion[p.id]}>Asignar</Button>
          <Button variant="ghost" onClick={() => { if (confirm("¿Descartar? Se borra la transcripción.")) accion(p.id, { accion: "descartar" }); }} disabled={!!ocupado}>Descartar</Button>
        </div>
      </article>)}
    </section>
  </div>;
}
