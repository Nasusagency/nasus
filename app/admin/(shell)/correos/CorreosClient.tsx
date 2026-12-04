"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "../_ui/Badge";

interface Plantilla { id: string; slug: string; nombre: string; categoria: "transaccional" | "marketing"; asunto: string; cuerpo: string; activa: boolean }

const campo = "w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200";

export function CorreosClient({ plantillas, firma }: { plantillas: Plantilla[]; firma: string }) {
  return <div className="space-y-4">
    <Firma inicial={firma} />
    <h2 className="text-sm font-bold text-zinc-300">Plantillas ({plantillas.length})</h2>
    {plantillas.map(p => <Editor key={p.id + p.asunto + p.cuerpo + p.activa} p={p} />)}
    <Nueva />
    <p className="text-[10px] text-zinc-600">Variables: {"{{nombre}}"} y {"{{empresa}}"}. La prueba se envía a tu correo de administrador.</p>
  </div>;
}

async function llamar(url: string, method: string, body: unknown) {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, json };
}

function Editor({ p }: { p: Plantilla }) {
  const router = useRouter();
  const [asunto, setAsunto] = useState(p.asunto);
  const [cuerpo, setCuerpo] = useState(p.cuerpo);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cambios = asunto !== p.asunto || cuerpo !== p.cuerpo;

  async function guardar() {
    setOcupado(true);
    const r = await llamar(`/api/admin/correos/plantillas/${p.slug}`, "PATCH", { asunto, cuerpo });
    setOcupado(false);
    if (!r.ok) return setMsg({ ok: false, t: r.json.message ?? "No se pudo guardar." });
    setMsg({ ok: true, t: "Guardada." });
    router.refresh();
  }
  async function alternar() {
    if (!p.activa && !confirm(p.categoria === "marketing"
      ? "Se enviará solo a contactos con permiso de correo. ¿Activar?"
      : "Empezará a enviarse automáticamente. ¿Activar?")) return;
    setOcupado(true);
    const r = await llamar(`/api/admin/correos/plantillas/${p.slug}`, "PATCH", { activa: !p.activa });
    setOcupado(false);
    if (!r.ok) return setMsg({ ok: false, t: r.json.message ?? "No se pudo cambiar." });
    router.refresh();
  }
  async function prueba() {
    setOcupado(true); setMsg(null);
    const r = await llamar("/api/admin/correos/prueba", "POST", { slug: p.slug });
    setOcupado(false);
    setMsg(r.ok ? { ok: true, t: "Prueba enviada a tu correo de administrador." } : { ok: false, t: `No se envió (${r.json.motivo ?? r.json.message ?? r.json.error}).` });
  }

  return <div className="rounded-xl border border-zinc-800 p-4 space-y-3 text-xs">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><strong className="text-sm text-zinc-200">{p.nombre}</strong><p className="text-[10px] text-zinc-600 break-all">{p.slug} · {p.categoria}</p></div>
      <Badge tone={p.activa ? "success" : "neutral"}>{p.activa ? "Activa" : "Apagada"}</Badge>
    </div>
    <label className="block">Asunto<input value={asunto} onChange={e => setAsunto(e.target.value)} maxLength={200} className={campo} /></label>
    <label className="block">Cuerpo<textarea value={cuerpo} onChange={e => setCuerpo(e.target.value)} rows={9} maxLength={8000} className={campo} /></label>
    {msg && <p className={msg.ok ? "text-emerald-400" : "text-red-400"}>{msg.t}</p>}
    <div className="flex flex-wrap gap-2">
      <button onClick={guardar} disabled={ocupado || !cambios} className="h-9 rounded-lg bg-[#c4a882] text-black px-4 disabled:opacity-40">Guardar</button>
      <button onClick={prueba} disabled={ocupado || cambios} title={cambios ? "Guarda primero" : ""} className="h-9 rounded-lg border border-zinc-700 px-4 disabled:opacity-40">Enviar prueba a mí</button>
      <button onClick={alternar} disabled={ocupado || cambios} className="h-9 rounded-lg border border-zinc-700 px-4 disabled:opacity-40">{p.activa ? "Apagar" : "Activar"}</button>
    </div>
  </div>;
}

function Nueva() {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const [f, setF] = useState({ slug: "", nombre: "", categoria: "transaccional", asunto: "", cuerpo: "" });
  const [msg, setMsg] = useState<string | null>(null);
  if (!abierta) return <button onClick={() => setAbierta(true)} className="w-full rounded-xl border border-dashed border-zinc-700 py-3 text-xs text-zinc-400">+ Nueva plantilla</button>;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  async function crear(e: React.FormEvent) {
    e.preventDefault();
    const r = await llamar("/api/admin/correos/plantillas", "POST", f);
    if (!r.ok) return setMsg(r.json.message ?? "No se pudo crear.");
    setAbierta(false); setF({ slug: "", nombre: "", categoria: "transaccional", asunto: "", cuerpo: "" }); router.refresh();
  }
  return <form onSubmit={crear} className="rounded-xl border border-zinc-800 p-4 space-y-3 text-xs">
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label>Identificador<input value={f.slug} onChange={set("slug")} placeholder="seguimiento_3_dias" className={campo} /></label><label>Nombre<input value={f.nombre} onChange={set("nombre")} className={campo} /></label></div>
    <label className="block">Categoría<select value={f.categoria} onChange={set("categoria")} className={campo}><option value="transaccional">Transaccional (respuesta a algo que pidió)</option><option value="marketing">Marketing (solo con permiso, con enlace de baja)</option></select></label>
    <label className="block">Asunto<input value={f.asunto} onChange={set("asunto")} className={campo} /></label>
    <label className="block">Cuerpo<textarea value={f.cuerpo} onChange={set("cuerpo")} rows={6} className={campo} /></label>
    {msg && <p className="text-red-400">{msg}</p>}
    <div className="flex gap-2"><button className="h-9 rounded-lg bg-[#c4a882] text-black px-4">Crear (apagada)</button><button type="button" onClick={() => setAbierta(false)} className="h-9 rounded-lg border border-zinc-700 px-4">Cancelar</button></div>
  </form>;
}

function Firma({ inicial }: { inicial: string }) {
  const router = useRouter();
  const [firma, setFirma] = useState(inicial);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  async function guardar() {
    setOcupado(true);
    const r = await llamar("/api/admin/correos/firma", "PUT", { firma });
    setOcupado(false);
    if (!r.ok) return setMsg({ ok: false, t: r.json.message ?? "No se pudo guardar." });
    setMsg({ ok: true, t: firma.trim() ? "Firma guardada." : "Sin firma." });
    router.refresh();
  }
  return <div className="rounded-xl border border-zinc-800 p-4 space-y-3 text-xs">
    <div><strong className="text-sm text-zinc-200">Firma</strong><p className="text-[10px] text-zinc-600">Se agrega al final de todos los correos. Déjala vacía para no usar firma.</p></div>
    <textarea value={firma} onChange={e => setFirma(e.target.value)} rows={4} maxLength={500} className={campo} />
    {msg && <p className={msg.ok ? "text-emerald-400" : "text-red-400"}>{msg.t}</p>}
    <button onClick={guardar} disabled={ocupado || firma === inicial} className="h-9 rounded-lg bg-[#c4a882] text-black px-4 disabled:opacity-40">Guardar firma</button>
  </div>;
}
