"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const post = (token: string, body: unknown) => fetch(`/api/asistente/${token}/leads`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);

export function CorreoRespuesta({ token, actual, puedeCambiar }: { token: string; actual: string | null; puedeCambiar: boolean }) {
  const router = useRouter();
  const [correo, setCorreo] = useState(actual ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  async function guardar() {
    const r = await post(token, { accion: "correo_respuesta", correo });
    setMsg(r?.ok ? "Guardado." : "Revisa el correo e intenta de nuevo.");
    if (r?.ok) router.refresh();
  }
  return <div className="space-y-2 rounded-xl border border-white/10 p-4 text-sm">
    <p className="text-zinc-300">Los correos salen a nombre de tu negocio; cuando tus clientes contestan, la respuesta te llega a este correo.</p>
    <div className="flex flex-wrap gap-2">
      <input type="email" value={correo} maxLength={254} disabled={!puedeCambiar} onChange={(e) => setCorreo(e.target.value)} placeholder="tucorreo@negocio.com" aria-label="Correo de respuesta" className="min-w-0 flex-1 rounded border border-white/10 bg-transparent px-2 py-1.5" />
      {puedeCambiar && <button type="button" onClick={guardar} className="rounded bg-[#c4a882] px-3 py-1.5 font-semibold text-[#050508]">Guardar</button>}
    </div>
    {msg && <p className="text-xs text-zinc-400">{msg}</p>}
  </div>;
}

export function Campana({ token, suscritos, cupo, negocio }: { token: string; suscritos: number; cupo: number; negocio: string }) {
  const router = useRouter();
  const [asunto, setAsunto] = useState("");
  const [cuerpo, setCuerpo] = useState("");
  const [estado, setEstado] = useState<string | null>(null);
  async function enviar() {
    const n = Math.min(suscritos, cupo);
    if (!confirm(`Se enviará a ${n} persona${n === 1 ? "" : "s"} que aceptaron recibir novedades de ${negocio}. ¿Enviar?`)) return;
    setEstado("Enviando…");
    const r = await post(token, { accion: "campana", asunto, cuerpo });
    const j = r?.ok ? await r.json().catch(() => null) as { enviados?: number; pendientes?: number; motivo?: string } | null : null;
    if (!j) { setEstado("No se pudo enviar. Intenta de nuevo."); return; }
    setEstado(j.motivo === "sin_respuesta" ? "Primero guarda tu correo de respuesta." : `Listo: ${j.enviados ?? 0} enviados.${j.pendientes ? ` Quedan ${j.pendientes} por el límite del día; vuelve a enviarlo mañana.` : ""}`);
    if (j.enviados) { setAsunto(""); setCuerpo(""); router.refresh(); }
  }
  const deshabilitado = suscritos === 0 || cupo === 0;
  return <div className="space-y-2 rounded-xl border border-white/10 p-4 text-sm">
    <input value={asunto} maxLength={150} onChange={(e) => setAsunto(e.target.value)} placeholder="Asunto (ej. «Llegó la temporada de tamales»)" aria-label="Asunto" className="w-full rounded border border-white/10 bg-transparent px-2 py-1.5" />
    <textarea value={cuerpo} maxLength={5000} rows={7} onChange={(e) => setCuerpo(e.target.value)} placeholder="Escribe tu mensaje. Tip: pídele a tu asistente IA que te lo redacte y pégalo aquí." aria-label="Mensaje" className="w-full rounded border border-white/10 bg-transparent px-2 py-1.5" />
    <button type="button" disabled={deshabilitado || !asunto.trim() || !cuerpo.trim() || estado === "Enviando…"} onClick={enviar} className="rounded bg-[#c4a882] px-4 py-2 font-semibold text-[#050508] disabled:opacity-40">Enviar a {Math.min(suscritos, cupo)} suscrito{Math.min(suscritos, cupo) === 1 ? "" : "s"}</button>
    {suscritos === 0 && <p className="text-xs text-zinc-500">Aún nadie aceptó recibir novedades. La casilla del formulario nunca va marcada: cada persona decide.</p>}
    {estado && <p className="text-xs text-zinc-300" role="status">{estado}</p>}
    <p className="text-xs text-zinc-500">Cada correo lleva un enlace para darse de baja; quien se da de baja ya no recibe nada de tu negocio.</p>
  </div>;
}
