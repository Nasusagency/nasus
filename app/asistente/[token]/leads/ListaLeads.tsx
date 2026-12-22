"use client";

import { useState } from "react";
import { destinoPermitido } from "@/lib/asistente/telefono";
import LlamarTel from "../_tablero/LlamarTel";

type Estado = "nuevo" | "contactado" | "ganado" | "perdido";
export type LeadVista = { id: string; nombre: string | null; telefono: string | null; wa: string | null; correo: string | null; mensaje: string | null; origen: string; fecha: string; estado: Estado; acepta: boolean; baja: boolean };

const ESTADOS: Array<[Estado, string]> = [["nuevo", "Nuevo"], ["contactado", "Contactado"], ["ganado", "Ganado"], ["perdido", "Perdido"]];
const ERRORES: Record<string, string> = {
  sin_respuesta: "Primero pon tu correo de respuesta en «Correos».",
  baja: "Esta persona pidió no recibir correos.",
  sin_correo: "No dejó un correo válido.",
  tope: "Llegaste al límite de correos de hoy.",
  no_configurado: "Los correos no están disponibles por ahora.",
};

function Responder({ token, lead, negocio, alTerminar }: { token: string; lead: LeadVista; negocio: string; alTerminar: () => void }) {
  const [asunto, setAsunto] = useState(`Respuesta de ${negocio}`);
  const [cuerpo, setCuerpo] = useState(`Hola${lead.nombre ? ` ${lead.nombre.split(" ")[0]}` : ""}, gracias por escribirnos.\n\n`);
  const [idem] = useState(() => crypto.randomUUID());
  const [estado, setEstado] = useState<string | null>(null);
  async function enviar() {
    setEstado("enviando");
    const r = await fetch(`/api/asistente/${token}/leads`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "responder", lead: lead.id, asunto, cuerpo, idem }) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as { resultado?: string } | null : null;
    if (j?.resultado === "enviado") { setEstado("ok"); setTimeout(alTerminar, 1200); return; }
    setEstado(ERRORES[j?.resultado ?? ""] ?? "No se pudo enviar. Intenta de nuevo.");
  }
  return <div className="mt-2 space-y-2 rounded-lg border border-white/10 p-3">
    <input value={asunto} maxLength={150} onChange={(e) => setAsunto(e.target.value)} aria-label="Asunto" className="w-full rounded border border-white/10 bg-transparent px-2 py-1.5 text-sm" />
    <textarea value={cuerpo} maxLength={5000} rows={5} onChange={(e) => setCuerpo(e.target.value)} aria-label="Mensaje" className="w-full rounded border border-white/10 bg-transparent px-2 py-1.5 text-sm" />
    <div className="flex items-center gap-3">
      <button type="button" disabled={estado === "enviando" || estado === "ok" || !asunto.trim() || !cuerpo.trim()} onClick={enviar} className="rounded bg-[#c4a882] px-3 py-1.5 text-sm font-semibold text-[#050508] disabled:opacity-50">{estado === "ok" ? "¡Enviado!" : estado === "enviando" ? "Enviando…" : "Enviar correo"}</button>
      <button type="button" onClick={alTerminar} className="text-xs text-zinc-500">Cancelar</button>
    </div>
    {estado && !["enviando", "ok"].includes(estado) && <p className="text-xs text-red-400" role="alert">{estado}</p>}
  </div>;
}

/** Lista de leads con estado editable, contacto directo y respuesta por correo (si el módulo está encendido). */
export default function ListaLeads({ token, leads: iniciales, correos, soloLectura, negocio, llama = false }: { token: string; leads: LeadVista[]; correos: boolean; soloLectura: boolean; negocio: string; llama?: boolean }) {
  const [leads, setLeads] = useState(iniciales);
  const [filtro, setFiltro] = useState<Estado | "todos">("todos");
  const [abierto, setAbierto] = useState<string | null>(null);
  async function cambiar(id: string, estado: Estado) {
    const antes = leads;
    setLeads((l) => l.map((x) => x.id === id ? { ...x, estado } : x));
    const r = await fetch(`/api/asistente/${token}/leads`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "estado", lead: id, estado }) }).catch(() => null);
    if (!r?.ok) setLeads(antes);
  }
  const visibles = filtro === "todos" ? leads : leads.filter((l) => l.estado === filtro);
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2 text-xs">
      {([["todos", "Todos"], ...ESTADOS] as Array<[Estado | "todos", string]>).map(([id, n]) => <button key={id} type="button" onClick={() => setFiltro(id)}
        className={`rounded-full border px-3 py-1 ${filtro === id ? "border-[#c4a882] text-[#f6f3ec]" : "border-white/10 text-zinc-400"}`}>{n} ({id === "todos" ? leads.length : leads.filter((l) => l.estado === id).length})</button>)}
    </div>
    <ul className="divide-y divide-white/5 rounded-lg border border-white/10">
      {visibles.map((l) => <li key={l.id} className="p-3 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold">{l.nombre ?? "Sin nombre"} {l.estado === "nuevo" && <span className="ml-1 rounded bg-[#c4a882]/20 px-1.5 py-0.5 text-[10px] text-[#c4a882]">NUEVO</span>}</p>
            <p className="text-xs text-zinc-500">{l.fecha} · {l.origen}{l.acepta ? " · ✉️ acepta novedades" : ""}{l.baja ? " · dio de baja correos" : ""}</p>
          </div>
          <select value={l.estado} disabled={soloLectura} onChange={(e) => cambiar(l.id, e.target.value as Estado)} aria-label="Estado" className="rounded border border-white/10 bg-[#050508] px-2 py-1 text-xs">
            {ESTADOS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
          </select>
        </div>
        {l.mensaje && <p className="mt-2 whitespace-pre-wrap break-words text-zinc-300">{l.mensaje}</p>}
        <div className="mt-2 flex flex-wrap gap-3 text-xs">
          {l.wa && <a href={`https://wa.me/${l.wa}`} target="_blank" rel="noreferrer" className="text-[#25d366] underline">WhatsApp</a>}
          {l.telefono && <a href={`tel:${l.telefono}`} className="text-zinc-300 underline">{l.telefono}</a>}
          {llama && l.telefono && destinoPermitido(l.telefono) && <LlamarTel token={token} numero={l.telefono} nombre={l.nombre} />}
          {l.correo && <span className="text-zinc-300">{l.correo}</span>}
          {correos && l.correo && !l.baja && !soloLectura && abierto !== l.id && <button type="button" onClick={() => setAbierto(l.id)} className="text-[#c4a882] underline">Responder por correo</button>}
        </div>
        {abierto === l.id && <Responder token={token} lead={l} negocio={negocio} alTerminar={() => { setAbierto(null); setLeads((x) => x.map((y) => y.id === l.id && y.estado === "nuevo" ? { ...y, estado: "contactado" } : y)); }} />}
      </li>)}
    </ul>
  </div>;
}
