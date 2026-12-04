"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { validarPlantilla, variables, type PlantillaInput } from "@/lib/whatsapp/templates";

type Props = { modo: "borrar"; name: string } | { modo: "crear"; sugerirAviso: boolean; aviso: PlantillaInput };

const input = "w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200";

export function PlantillasClient(props: Props) {
  return props.modo === "borrar" ? <Borrar name={props.name} /> : <Crear sugerirAviso={props.sugerirAviso} aviso={props.aviso} />;
}

function Borrar({ name }: { name: string }) {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState(false);
  const [estado, setEstado] = useState<string | null>(null);
  async function borrar() {
    setEstado("Borrando…");
    const res = await fetch(`/api/admin/whatsapp/plantillas/${encodeURIComponent(name)}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) { setEstado(json.message ?? "No se pudo borrar."); return; }
    router.refresh();
  }
  return <div className="mt-2 flex items-center gap-2 text-[10px]">
    {!confirmar ? <button onClick={() => setConfirmar(true)} className="text-zinc-600 hover:text-red-400">Borrar</button>
      : <><span className="text-zinc-400">¿Borrar en Meta? El nombre no se puede reusar en 30 días.</span><button onClick={borrar} className="text-red-400">Sí, borrar</button><button onClick={() => setConfirmar(false)} className="text-zinc-500">Cancelar</button></>}
    {estado && <span className="text-zinc-500">{estado}</span>}
  </div>;
}

function Crear({ sugerirAviso, aviso }: { sugerirAviso: boolean; aviso: PlantillaInput }) {
  const router = useRouter();
  const vacio: { name: string; category: PlantillaInput["category"]; language: string; header: string; headerExample: string; body: string; footer: string; bodyExamples: string[]; quickReplies: string; urlText: string; url: string } = { name: "", category: "UTILITY", language: "es_MX", header: "", headerExample: "", body: "", footer: "", bodyExamples: [], quickReplies: "", urlText: "", url: "" };
  const [f, setF] = useState(vacio);
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  const nVars = variables(f.body).length;
  const ejemplos = Array.from({ length: nVars }, (_, i) => f.bodyExamples[i] ?? "");
  const plantilla: PlantillaInput = {
    name: f.name.trim(), category: f.category, language: f.language,
    header: f.header || undefined, headerExample: f.headerExample || undefined,
    body: f.body, footer: f.footer || undefined, bodyExamples: ejemplos,
    quickReplies: f.quickReplies.split("\n").map(s => s.trim()).filter(Boolean),
    urlButton: f.urlText.trim() ? { text: f.urlText, url: f.url } : undefined,
  };
  const errores = useMemo(() => (f.body || f.name ? validarPlantilla(plantilla) : []), [f]); // eslint-disable-line react-hooks/exhaustive-deps
  const vista = ejemplos.reduce((t, e, i) => t.replaceAll(`{{${i + 1}}}`, e || `{{${i + 1}}}`), f.body);

  function usarAviso() {
    setF({ ...vacio, name: aviso.name, category: aviso.category, language: aviso.language, body: aviso.body, bodyExamples: aviso.bodyExamples });
    setEstado(null);
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    if (errores.length) return;
    setEnviando(true);
    setEstado(null);
    const res = await fetch("/api/admin/whatsapp/plantillas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(plantilla) });
    const json = await res.json().catch(() => ({}));
    setEnviando(false);
    if (!res.ok) { setEstado({ ok: false, texto: json.message ?? "Meta no aceptó la plantilla." }); return; }
    setEstado({ ok: true, texto: `Enviada a revisión (${json.status}). Meta suele responder en minutos.` });
    setF(vacio);
    router.refresh();
  }

  const set = (k: keyof typeof vacio) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  return <form onSubmit={crear} className="rounded-xl border border-zinc-800 p-4 space-y-3 text-xs">
    {sugerirAviso && <button type="button" onClick={usarAviso} className="w-full rounded-lg border border-[#c4a882]/50 px-3 py-2 text-left text-[#c4a882]">Usar la plantilla de avisos al admin (aviso_contacto) →</button>}
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto]">
      <label className="block">Nombre<input value={f.name} onChange={set("name")} placeholder="seguimiento_propuesta" className={input} /></label>
      <label className="block">Categoría<select value={f.category} onChange={set("category")} className={input}><option value="UTILITY">Utilidad</option><option value="MARKETING">Marketing</option></select></label>
      <label className="block">Idioma<select value={f.language} onChange={set("language")} className={input}><option value="es_MX">Español (MX)</option><option value="es">Español</option><option value="en_US">Inglés (EE. UU.)</option></select></label>
    </div>
    <p className="text-[10px] text-zinc-600">Utilidad: avisos sobre algo que la persona ya pidió (citas, pagos, seguimiento). Marketing: promociones o reactivar contactos; cuesta más y exige su permiso.</p>
    <label className="block">Encabezado (opcional)<input value={f.header} onChange={set("header")} maxLength={60} className={input} /></label>
    {variables(f.header).length > 0 && <label className="block">Ejemplo del encabezado<input value={f.headerExample} onChange={set("headerExample")} className={input} /></label>}
    <label className="block">Cuerpo · usa {"{{1}}"}, {"{{2}}"}… para datos variables<textarea value={f.body} onChange={set("body")} rows={5} maxLength={1024} className={input} /></label>
    {ejemplos.map((ej, i) => <label key={i} className="block">Ejemplo de {`{{${i + 1}}}`}<input value={ej} onChange={e => { const b = [...ejemplos]; b[i] = e.target.value; setF({ ...f, bodyExamples: b }); }} className={input} /></label>)}
    <label className="block">Pie (opcional)<input value={f.footer} onChange={set("footer")} maxLength={60} className={input} /></label>
    <label className="block">Respuestas rápidas (opcional, una por línea, máx. 3)<textarea value={f.quickReplies} onChange={set("quickReplies")} rows={2} className={input} /></label>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label className="block">Botón de enlace (texto)<input value={f.urlText} onChange={set("urlText")} maxLength={25} className={input} /></label><label className="block">URL<input value={f.url} onChange={set("url")} placeholder="https://nasus.mx" className={input} /></label></div>

    {f.body && <div className="rounded-lg bg-[#0b141a] p-3"><div className="ml-auto max-w-[85%] rounded-lg bg-[#005c4b] p-3 text-[13px] text-white font-sans">
      {f.header && <p className="font-bold mb-1">{f.header.replace("{{1}}", f.headerExample || "{{1}}")}</p>}
      <p className="whitespace-pre-wrap">{vista}</p>
      {f.footer && <p className="mt-1 text-[11px] text-white/60">{f.footer}</p>}
      {[...plantilla.quickReplies ?? [], ...(plantilla.urlButton ? [`↗ ${plantilla.urlButton.text}`] : [])].map(b => <p key={b} className="mt-2 border-t border-white/15 pt-2 text-center text-[#53bdeb]">{b}</p>)}
    </div></div>}

    {errores.length > 0 && <ul className="text-[11px] text-amber-400 list-disc pl-4">{errores.map(e => <li key={e}>{e}</li>)}</ul>}
    {estado && <p className={estado.ok ? "text-emerald-400" : "text-red-400"}>{estado.texto}</p>}
    <button disabled={enviando || errores.length > 0 || !f.body || !f.name} className="h-10 w-full rounded-lg bg-[#c4a882] text-black disabled:opacity-40">{enviando ? "Enviando…" : "Enviar a revisión de Meta"}</button>
  </form>;
}
