"use client";

import { useEffect, useRef, useState } from "react";

type Linea = { de: "yo" | "ia"; texto: string };

const clave = (token: string) => `nasus_chat_${token.slice(0, 16)}`;

/** Muestra el texto con los enlaces de Nasus clicables; el resto, texto plano. */
function ConEnlaces({ texto }: { texto: string }) {
  const partes = texto.split(/(https:\/\/(?:www\.)?nasus\.(?:mx|lat)\/\S+)/g);
  return <>{partes.map((p, i) => i % 2 ? <a key={i} href={p} className="break-all text-[#c4a882] underline" rel="noreferrer">{p}</a> : <span key={i}>{p}</span>)}</>;
}

/**
 * Chat con el asistente dentro del tablero. La conversación vive solo en este navegador (sessionStorage);
 * el servidor no la guarda. Mismo motor que WhatsApp: registrar, consultar y el administrador IA.
 */
export default function Chat({ token, sugerencias, puedeEscribir, compacto = false }: { token: string; sugerencias: string[]; puedeEscribir: boolean; compacto?: boolean }) {
  // Solo corre en el navegador (se carga con ssr: false), así que puede leer sessionStorage al iniciar.
  const [lineas, setLineas] = useState<Linea[]>(() => {
    try { const g = sessionStorage.getItem(clave(token)); return g ? JSON.parse(g) as Linea[] : []; } catch { return []; }
  });
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { sessionStorage.setItem(clave(token), JSON.stringify(lineas.slice(-60))); } catch { /* sin almacenamiento */ }
    fin.current?.scrollIntoView({ block: "end" });
  }, [lineas, token]);

  async function enviar(t: string) {
    const limpio = t.trim();
    if (!limpio || ocupado) return;
    setTexto("");
    setLineas((l) => [...l, { de: "yo", texto: limpio }]);
    setOcupado(true);
    const r = await fetch(`/api/asistente/${token}/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texto: limpio.slice(0, 1500) }) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as { respuestas?: string[]; error?: string } | null : null;
    setOcupado(false);
    const respuesta = j?.respuestas?.length ? j.respuestas.join("\n\n")
      : r?.status === 401 ? "Tu sesión terminó. Recarga la página para entrar de nuevo."
      : j?.error === "apagado" ? "El asistente está en pausa en este momento. Intenta más tarde."
      : "No pude responder ahora. Intenta de nuevo en un momento.";
    setLineas((l) => [...l, { de: "ia", texto: respuesta }]);
  }

  return <div className={`flex flex-col rounded-xl border border-white/10 ${compacto ? "h-full" : "h-[calc(100dvh-14rem)] min-h-[420px]"}`}>
    <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
      {lineas.length === 0 && <div className="space-y-3 p-2 text-sm text-zinc-400">
        <p>Escríbele igual que en WhatsApp. Lo que registres aquí aparece al momento en tu tablero.</p>
        <div className="flex flex-wrap gap-2">
          {sugerencias.map((s) => <button key={s} type="button" disabled={!puedeEscribir} onClick={() => enviar(s)} className="rounded-full border border-white/15 px-3 py-1 text-xs text-zinc-300 hover:border-[#c4a882] disabled:opacity-40">{s}</button>)}
        </div>
      </div>}
      {lineas.map((l, i) => <div key={i} className={`flex ${l.de === "yo" ? "justify-end" : "justify-start"}`}>
        <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${l.de === "yo" ? "bg-[#c4a882] text-[#050508]" : "bg-white/5 text-zinc-100"}`}>
          {l.de === "ia" ? <ConEnlaces texto={l.texto} /> : l.texto}
        </p>
      </div>)}
      {ocupado && <p className="text-xs text-zinc-500">Escribiendo…</p>}
      <div ref={fin} />
    </div>
    <form className="flex gap-2 border-t border-white/10 p-2" onSubmit={(e) => { e.preventDefault(); void enviar(texto); }}>
      <label htmlFor="chat-texto" className="sr-only">Mensaje para tu asistente</label>
      <textarea id="chat-texto" rows={1} maxLength={1500} value={texto} disabled={!puedeEscribir} onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviar(texto); } }}
        placeholder={!puedeEscribir ? "La vista de soporte no escribe por el negocio." : compacto ? "Escríbele a tu asistente…" : "Ej. «Vendí 3 cajas de refresco a Don Juan, me quedó a deber»"}
        className="min-h-[44px] flex-1 resize-none rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#c4a882] disabled:opacity-50" />
      <button type="submit" disabled={!puedeEscribir || ocupado || !texto.trim()} className="rounded-lg bg-[#c4a882] px-4 text-sm font-semibold text-[#050508] disabled:opacity-40">Enviar</button>
    </form>
    {lineas.length > 0 && <button type="button" onClick={() => setLineas([])} className="self-end px-3 pb-2 text-[11px] text-zinc-500 hover:text-zinc-300">Limpiar pantalla</button>}
  </div>;
}
