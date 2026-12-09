"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Turno = { role: "user" | "assistant"; content: string };
const CLAVE = "nasus_admin_ia";

const SUGERENCIAS = [
  "¿Qué tengo pendiente hoy?",
  "¿Cómo van los anuncios esta semana? Costo por lead por plataforma",
  "¿Qué leads de alta intención no he atendido?",
  "¿Cuánto llevo gastado en IA este mes y en qué?",
  "¿Cómo van los clientes de Nasus Assistant?",
  "¿Qué agentes de IA visitaron la guía esta semana?",
];

/** Texto con enlaces internos del panel (/admin/…) clicables. */
function ConEnlaces({ texto }: { texto: string }) {
  const partes = texto.split(/((?:https:\/\/nasus\.mx)?\/admin\/[\w\-/?=&]+)/g);
  return <>{partes.map((p, i) => i % 2 ? <Link key={i} href={p.replace(/^https:\/\/nasus\.mx/, "")} className="text-[#8c6a3b] underline">{p.replace(/^https:\/\/nasus\.mx/, "")}</Link> : <span key={i}>{p}</span>)}</>;
}

/** Chat de Nasus IA. La conversación vive solo en esta pestaña (sessionStorage); el servidor no la guarda. */
export default function Chat() {
  const [turnos, setTurnos] = useState<Turno[]>(() => {
    try { const g = sessionStorage.getItem(CLAVE); return g ? JSON.parse(g) as Turno[] : []; } catch { return []; }
  });
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try { sessionStorage.setItem(CLAVE, JSON.stringify(turnos.slice(-40))); } catch { /* sin almacenamiento */ }
    fin.current?.scrollIntoView({ block: "end" });
  }, [turnos]);

  async function enviar(t: string) {
    const limpio = t.trim();
    if (!limpio || ocupado) return;
    const nuevos: Turno[] = [...turnos, { role: "user", content: limpio.slice(0, 4000) }];
    setTurnos(nuevos); setTexto(""); setOcupado(true); setError(null);
    const r = await fetch("/api/admin/ia", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mensajes: nuevos.slice(-20) }) }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) as { texto?: string } | null : null;
    setOcupado(false);
    if (!j?.texto) { setError(r?.status === 404 ? "Tu sesión terminó: vuelve a entrar." : "No pude responder. Intenta de nuevo."); setTurnos(turnos); setTexto(limpio); return; }
    setTurnos([...nuevos, { role: "assistant", content: j.texto }]);
  }

  return <div className="flex h-[calc(100dvh-11rem)] min-h-[460px] flex-col rounded-2xl border border-zinc-200 bg-white">
    <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
      {turnos.length === 0 && <div className="space-y-3 text-sm text-zinc-600">
        <p>Pregúntame por tus leads, anuncios, cotizaciones, consumo de IA, clientes de Nasus Assistant o el Laberinto. Leo los datos del panel; no envío mensajes ni cambio nada (solo puedo pedir un borrador de cotización si me lo pides).</p>
        <div className="flex flex-wrap gap-2">{SUGERENCIAS.map((s) => <button key={s} type="button" onClick={() => enviar(s)} className="rounded-full border border-zinc-200 px-3 py-1 text-xs text-zinc-700 hover:border-[#8c6a3b]">{s}</button>)}</div>
      </div>}
      {turnos.map((t, i) => <div key={i} className={`flex ${t.role === "user" ? "justify-end" : "justify-start"}`}>
        <p className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm ${t.role === "user" ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-900"}`}>
          {t.role === "assistant" ? <ConEnlaces texto={t.content} /> : t.content}
        </p>
      </div>)}
      {ocupado && <p className="text-xs text-zinc-500">Revisando el panel…</p>}
      <div ref={fin} />
    </div>
    {error && <p className="px-4 pb-1 text-xs text-red-600" role="alert">{error}</p>}
    <form className="flex gap-2 border-t border-zinc-200 p-3" onSubmit={(e) => { e.preventDefault(); void enviar(texto); }}>
      <label htmlFor="ia-texto" className="sr-only">Pregunta para Nasus IA</label>
      <textarea id="ia-texto" rows={1} maxLength={4000} value={texto} onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviar(texto); } }}
        placeholder="Ej. «¿A quién le doy seguimiento primero?»" className="min-h-[44px] flex-1 resize-none rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900" />
      <button type="submit" disabled={ocupado || !texto.trim()} className="rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-40">Enviar</button>
    </form>
    {turnos.length > 0 && <button type="button" onClick={() => setTurnos([])} className="self-end px-4 pb-2 text-[11px] text-zinc-500 hover:text-zinc-800">Nueva conversación</button>}
  </div>;
}
