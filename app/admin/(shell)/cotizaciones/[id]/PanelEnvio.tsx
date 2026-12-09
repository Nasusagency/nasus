"use client";

import { useState } from "react";
import type { CanalEnvio, Cotizacion, MensajesEnvio } from "@/lib/cotizaciones/core";
import { Button } from "../../_ui/Button";
import { InlineMessage } from "../../_ui/InlineMessage";

const campo = "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900";
const caja = "rounded-xl border border-zinc-200 bg-white p-4 space-y-3";
const titulo = "text-xs font-semibold tracking-widest text-[#8c6a3b]";

export interface DestinoVisible {
  nombre: string;
  correo: string | null;
  numeroVisible: string | null;
  ventanaWhatsapp: boolean;
  correoPorGmail: boolean;
}

function fecha(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }) : "";
}

async function post(url: string, body?: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { ok: res.ok, json: await res.json().catch(() => ({})) as Record<string, unknown> };
}

const NOMBRE_CANAL: Record<string, string> = { correo: "correo", whatsapp: "WhatsApp", manual: "por su cuenta" };

/** Envío (correo / WhatsApp / «lo envío yo»), seguimiento y cierre de una cotización aprobada. */
export function PanelEnvio({ cot, destino, iniciales, enlace, onCambio }: {
  cot: Cotizacion;
  destino: DestinoVisible;
  iniciales: MensajesEnvio;
  enlace: string;
  onCambio: (c: Cotizacion) => void;
}) {
  const [m, setM] = useState(iniciales);
  const [correo, setCorreo] = useState(destino.correo ?? "");
  const [msg, setMsg] = useState<{ tono: "success" | "error" | "info"; t: string } | null>(null);
  const [ocupado, setOcupado] = useState<null | "ia" | "envio" | "cierre" | "revisar">(null);
  const [opcion, setOpcion] = useState(cot.contenido.opciones[0]?.clave ?? "A");
  const [copiado, setCopiado] = useState(false);
  const enviada = cot.estado === "enviada";
  const cerrada = cot.estado === "aceptada" || cot.estado === "rechazada";

  async function mejorar() {
    setOcupado("ia"); setMsg(null);
    const r = await post(`/api/admin/cotizaciones/${cot.id}/mensajes`, { mensajes: m });
    setOcupado(null);
    if (r.ok) { setM(r.json.mensajes as MensajesEnvio); setMsg({ tono: "info", t: "Redactado con IA. Revísalo antes de enviar." }); }
    else setMsg({ tono: "error", t: String(r.json.message || "No se pudo redactar.") });
  }

  async function enviar(canales: CanalEnvio[]) {
    const quien = canales.map(c => NOMBRE_CANAL[c]).join(" y ");
    if (!confirm(canales[0] === "manual" ? "¿Marcar como enviada? (la mandaste tú por tu cuenta)" : `¿Enviar la cotización por ${quien}?`)) return;
    setOcupado("envio"); setMsg(null);
    const r = await post(`/api/admin/cotizaciones/${cot.id}/enviar`, { canales, correo, mensajes: m });
    setOcupado(null);
    const fallidos = ((r.json.canales as { canal: string; ok: boolean }[] | undefined) ?? []).filter(c => !c.ok).map(c => NOMBRE_CANAL[c.canal]);
    if (r.ok) {
      onCambio(r.json.cotizacion as Cotizacion);
      setMsg(fallidos.length
        ? { tono: "error", t: `Se envió, pero falló por ${fallidos.join(" y ")}.` }
        : { tono: "success", t: canales[0] === "manual" ? "Marcada como enviada." : `Enviada por ${quien}.` });
    } else setMsg({ tono: "error", t: String(r.json.message || "No se pudo enviar.") });
  }

  async function cerrar(resultado: "aceptada" | "rechazada") {
    if (!confirm(resultado === "aceptada" ? `¿Marcar como aceptada la Opción ${opcion}? El lead pasa a «ganado».` : "¿Marcar como rechazada?")) return;
    setOcupado("cierre"); setMsg(null);
    const r = await post(`/api/admin/cotizaciones/${cot.id}/cerrar`, { resultado, opcion });
    setOcupado(null);
    if (r.ok) onCambio(r.json as unknown as Cotizacion);
    else setMsg({ tono: "error", t: String(r.json.message || "No se pudo cerrar.") });
  }

  async function revisarCorreo() {
    setOcupado("revisar"); setMsg(null);
    const r = await post(`/api/admin/cotizaciones/${cot.id}/respuesta-correo`);
    setOcupado(null);
    if (!r.ok) return setMsg({ tono: "error", t: String(r.json.message || "No se pudo revisar.") });
    if (r.json.opcion) setOpcion(String(r.json.opcion));
    setMsg(r.json.respondio
      ? { tono: "success", t: r.json.opcion ? `Respondió por correo: acepta la Opción ${r.json.opcion}.` : "Respondió por correo. Revisa tu Gmail." }
      : { tono: "info", t: "Aún no hay respuesta por correo." });
  }

  return <div className="space-y-5">
    {msg && <InlineMessage tone={msg.tono}>{msg.t}</InlineMessage>}

    {(enviada || cerrada) && <section className={caja}>
      <p className={titulo}>SEGUIMIENTO</p>
      <ul className="space-y-1 text-sm">
        <li>📤 Enviada {fecha(cot.enviada_at)} {cot.canales_envio.length ? `(${cot.canales_envio.map(c => NOMBRE_CANAL[c] ?? c).join(", ")})` : ""}</li>
        <li>{cot.vista_at ? `👀 La abrió ${fecha(cot.vista_at)}${cot.vistas > 1 ? ` · ${cot.vistas} vistas` : ""}` : "👀 Aún no la abre"}</li>
        <li>{cot.respondio_at ? `💬 Respondió ${fecha(cot.respondio_at)}` : "💬 Sin respuesta todavía"}</li>
        {cerrada && <li className="font-medium">{cot.estado === "aceptada" ? `✅ Aceptada: Opción ${cot.aceptada_opcion}` : "❌ Rechazada"} {fecha(cot.cerrada_at)}</li>}
      </ul>
      {enviada && <p className="text-xs text-zinc-500">Si responde por WhatsApp te aviso al 1602; si escribe «Acepto Opción X», el aviso lo dice.</p>}
      {enviada && cot.canales_envio.includes("correo") && destino.correoPorGmail &&
        <Button variant="secondary" size="sm" onClick={revisarCorreo} disabled={!!ocupado}>{ocupado === "revisar" ? "Revisando…" : "¿Respondió por correo?"}</Button>}
      {enviada && <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
        <select value={opcion} onChange={e => setOpcion(e.target.value)} className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm">
          {cot.contenido.opciones.map(o => <option key={o.clave} value={o.clave}>Opción {o.clave}</option>)}
        </select>
        <Button onClick={() => cerrar("aceptada")} disabled={!!ocupado}>Marcar aceptada</Button>
        <Button variant="ghost" onClick={() => cerrar("rechazada")} disabled={!!ocupado}>Rechazada</Button>
      </div>}
    </section>}

    {!cerrada && <section className={caja}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={titulo}>{enviada ? "REENVIAR" : "ENVIAR AL CLIENTE"}</p>
        <Button variant="secondary" size="sm" onClick={mejorar} disabled={!!ocupado}>{ocupado === "ia" ? "Redactando…" : "✨ Redactar con IA"}</Button>
      </div>

      <label className="block text-xs text-zinc-600">Correo del cliente
        <input value={correo} onChange={e => setCorreo(e.target.value)} placeholder="cliente@empresa.com" className={campo} type="email" /></label>
      <label className="block text-xs text-zinc-600">Asunto
        <input value={m.asunto} onChange={e => setM({ ...m, asunto: e.target.value })} className={campo} /></label>
      <label className="block text-xs text-zinc-600">Correo <span className="text-zinc-400">(la firma se agrega sola)</span>
        <textarea value={m.correo} onChange={e => setM({ ...m, correo: e.target.value })} rows={8} className={campo} /></label>
      <label className="block text-xs text-zinc-600">WhatsApp {destino.numeroVisible ? <span className="text-zinc-400">({destino.numeroVisible})</span> : null}
        <textarea value={m.whatsapp} onChange={e => setM({ ...m, whatsapp: e.target.value })} rows={4} className={campo} /></label>
      {destino.numeroVisible && !destino.ventanaWhatsapp && <p className="text-xs text-amber-700">Su último mensaje fue hace más de 24 h: WhatsApp no deja escribirle sin plantilla. Mándala por correo o cópiala y envíala tú.</p>}

      <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-3">
        {destino.numeroVisible && destino.ventanaWhatsapp &&
          <Button onClick={() => enviar(["correo", "whatsapp"])} disabled={!!ocupado || !correo}>Correo + WhatsApp</Button>}
        <Button variant={destino.ventanaWhatsapp && destino.numeroVisible ? "secondary" : "primary"} onClick={() => enviar(["correo"])} disabled={!!ocupado || !correo}>Solo correo</Button>
        {destino.numeroVisible && destino.ventanaWhatsapp &&
          <Button variant="secondary" onClick={() => enviar(["whatsapp"])} disabled={!!ocupado}>Solo WhatsApp</Button>}
        {!enviada && <Button variant="ghost" onClick={() => enviar(["manual"])} disabled={!!ocupado}>Lo envío yo</Button>}
        <Button variant="ghost" onClick={async () => { await navigator.clipboard.writeText(m.whatsapp || enlace); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}>{copiado ? "Copiado" : "Copiar mensaje"}</Button>
      </div>
      {ocupado === "envio" && <p className="text-xs text-zinc-500">Enviando…</p>}
    </section>}
  </div>;
}
