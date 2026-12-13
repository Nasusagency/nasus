"use client";

import { useEffect, useState } from "react";
import {
  ETIQUETA_MEDIO, ETIQUETA_RESULTADO, MEDIOS, RESULTADOS,
  type Interaccion, type MedioInteraccion, type ResultadoInteraccion, type TipoInteraccion,
} from "@/lib/crm/interacciones-core";
import { Button } from "../../_ui/Button";
import { InlineMessage } from "../../_ui/InlineMessage";
import { BotonLlamadaWhatsapp } from "../../_llamadas/Llamadas";
import { BotonLlamadaTelefono } from "../../_llamadas/Telefono";

const campo = "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900";

function fecha(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }) : "";
}

/** Valor para <input type="datetime-local"> en la hora local del navegador. */
function local(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function mañana10(): string {
  const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0);
  return local(d);
}

interface Borrador {
  tipo: TipoInteraccion;
  resultado: ResultadoInteraccion;
  medio: MedioInteraccion | "";
  ocurrio_at: string;
  duracion_min: string;
  notas: string;
  siguiente_paso: string;
  siguiente_at: string;
  fuente: "manual" | "archivo";
}

const ETIQUETA_LEAD: Record<string, string> = {
  nombre_contacto: "nombre", nombre_empresa: "empresa", sector: "sector", problema_descrito: "problema",
  servicio_probable: "servicio", resumen: "resumen vivo", stage: "etapa",
};

const VACIO = (tipo: TipoInteraccion): Borrador => ({
  tipo, resultado: "realizada", medio: tipo === "llamada" ? "telefono" : "meet", ocurrio_at: local(new Date()),
  duracion_min: "", notas: "", siguiente_paso: "", siguiente_at: "", fuente: "manual",
});

/**
 * Llamadas y reuniones del contacto. «Llamar» abre el marcador del teléfono y arranca
 * un cronómetro; al colgar se registra con la duración y las notas.
 */
export function LlamadasReuniones({ contactId, numero, iniciales, telefono = false }: { contactId: string; numero: string | null; iniciales: Interaccion[]; telefono?: boolean }) {
  const [lista, setLista] = useState(iniciales);
  const [form, setForm] = useState<Borrador | null>(null);
  const [inicio, setInicio] = useState<number | null>(null);
  const [seg, setSeg] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ tono: "success" | "error" | "info"; t: string } | null>(null);
  const [resumiendo, setResumiendo] = useState<string[]>([]);

  useEffect(() => {
    if (inicio === null) return;
    const t = setInterval(() => setSeg(Math.floor((Date.now() - inicio) / 1000)), 1000);
    return () => clearInterval(t);
  }, [inicio]);

  // Mientras la IA resume, se recarga la lista cada 4 s (máx. ~1 min).
  const esperando = resumiendo.length > 0;
  useEffect(() => {
    if (!esperando) return;
    let vueltas = 0;
    const t = setInterval(async () => {
      vueltas++;
      const r = await fetch(`/api/admin/leads/${contactId}/interacciones`).then(x => x.json()).catch(() => null) as { interacciones?: Interaccion[] } | null;
      if (r?.interacciones) {
        const nuevas = r.interacciones;
        setLista(nuevas);
        setResumiendo(ids => ids.filter(id => !nuevas.some(i => i.id === id && i.resumen)));
      }
      if (vueltas > 15) setResumiendo([]);
    }, 4000);
    return () => clearInterval(t);
  }, [esperando, contactId]);

  function llamar() {
    setForm({ ...VACIO("llamada"), ocurrio_at: local(new Date()) });
    setInicio(Date.now()); setSeg(0); setMsg(null);
    if (numero) window.location.href = `tel:+${numero}`;
  }

  function colgar() {
    if (inicio === null || !form) return;
    const min = Math.max(1, Math.round((Date.now() - inicio) / 60_000));
    setForm({ ...form, duracion_min: String(min) });
    setInicio(null);
  }

  async function guardar() {
    if (!form) return;
    setOcupado(true); setMsg(null);
    const res = await fetch(`/api/admin/leads/${contactId}/interacciones`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...form,
        medio: form.medio || null,
        duracion_min: form.duracion_min === "" ? null : Number(form.duracion_min),
        ocurrio_at: new Date(form.ocurrio_at).toISOString(),
        siguiente_at: form.siguiente_at ? new Date(form.siguiente_at).toISOString() : null,
      }),
    });
    const j = await res.json().catch(() => ({})) as { interaccion?: Interaccion; resumiendo?: boolean; message?: string };
    setOcupado(false);
    if (!res.ok || !j.interaccion) return setMsg({ tono: "error", t: j.message || "No se pudo guardar." });
    setLista([j.interaccion, ...lista]);
    setForm(null); setInicio(null);
    if (j.resumiendo) setResumiendo(ids => [...ids, j.interaccion!.id]);
    setMsg({ tono: "success", t: j.resumiendo ? "Guardada. La IA está resumiendo y actualizando el lead…" : "Guardada." });
  }

  async function patch(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/interacciones/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({})) as { interaccion?: Interaccion; message?: string };
    if (res.ok && j.interaccion) setLista(lista.map(i => i.id === id ? j.interaccion! : i));
    else setMsg({ tono: "error", t: j.message || "No se pudo guardar." });
  }

  async function borrar(id: string) {
    if (!confirm("¿Borrar este registro? No se puede deshacer.")) return;
    const res = await fetch(`/api/admin/interacciones/${id}`, { method: "DELETE" });
    if (res.ok) setLista(lista.filter(i => i.id !== id));
  }

  async function resumir(id: string) {
    setResumiendo(ids => [...ids, id]);
    await fetch(`/api/admin/interacciones/${id}/resumir`, { method: "POST" });
  }

  const f = form;
  return <section className="border border-zinc-800 rounded-xl p-5 mt-5">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <h2 className="text-xs text-zinc-500 tracking-widest">LLAMADAS Y REUNIONES</h2>
      {!f && <div className="flex flex-wrap gap-2">
        {numero && <Button size="sm" variant="secondary" onClick={llamar}>📞 Llamar (teléfono)</Button>}
        <Button size="sm" variant="secondary" onClick={() => { setForm(VACIO("llamada")); setMsg(null); }}>Registrar llamada</Button>
        <Button size="sm" variant="secondary" onClick={() => { setForm(VACIO("reunion")); setMsg(null); }}>Registrar reunión</Button>
      </div>}
    </div>

    {numero && !f && <div className="mb-4 space-y-2"><BotonLlamadaWhatsapp contactId={contactId} />{telefono && <BotonLlamadaTelefono contactId={contactId} />}</div>}

    {msg && <div className="mb-3"><InlineMessage tone={msg.tono}>{msg.t}</InlineMessage></div>}

    {f && <div className="mb-5 rounded-lg border border-zinc-200 bg-zinc-50 p-4 space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{f.tipo === "reunion" ? "Nueva reunión" : "Nueva llamada"}</strong>
        {inicio !== null && <span className="flex items-center gap-2 text-xs text-emerald-700">● En llamada {Math.floor(seg / 60)}:{String(seg % 60).padStart(2, "0")}
          <Button size="sm" variant="secondary" onClick={colgar}>Colgué</Button></span>}
      </div>
      <div className="grid sm:grid-cols-4 gap-3">
        {f.tipo === "llamada" && <label className="block text-xs text-zinc-600">Resultado
          <select value={f.resultado} onChange={e => setForm({ ...f, resultado: e.target.value as ResultadoInteraccion })} className={campo}>
            {RESULTADOS.map(r => <option key={r} value={r}>{ETIQUETA_RESULTADO[r]}</option>)}
          </select></label>}
        <label className="block text-xs text-zinc-600">Medio
          <select value={f.medio} onChange={e => setForm({ ...f, medio: e.target.value as MedioInteraccion })} className={campo}>
            {MEDIOS.map(m => <option key={m} value={m}>{ETIQUETA_MEDIO[m]}</option>)}
          </select></label>
        <label className="block text-xs text-zinc-600">Cuándo
          <input type="datetime-local" value={f.ocurrio_at} onChange={e => setForm({ ...f, ocurrio_at: e.target.value })} className={campo} /></label>
        <label className="block text-xs text-zinc-600">Duración (min)
          <input type="number" min={0} max={600} value={f.duracion_min} onChange={e => setForm({ ...f, duracion_min: e.target.value })} className={campo} /></label>
      </div>
      {f.resultado === "realizada" && <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600">
        <label className="cursor-pointer rounded-lg border border-dashed border-zinc-400 bg-white px-3 py-2 hover:border-[#8c6a3b]">📄 Subir transcripción (.txt, .vtt, .srt)
          <input type="file" accept=".txt,.vtt,.srt,text/plain,text/vtt" className="hidden" onChange={async e => {
            const archivo = e.target.files?.[0];
            if (!archivo) return;
            if (archivo.size > 1_000_000) return setMsg({ tono: "error", t: "El archivo pasa de 1 MB." });
            setForm({ ...f, notas: await archivo.text(), fuente: "archivo" });
          }} /></label>
        {f.fuente === "archivo" && <span>Transcripción cargada ({f.notas.length.toLocaleString("es-MX")} caracteres). La IA actualiza el lead y, si quedaron en cotizar, arranca la cotización.</span>}
      </div>}
      {f.resultado === "realizada" && <label className="block text-xs text-zinc-600">De qué hablaron <span className="text-zinc-400">(notas sueltas o pega la transcripción de Meet/Zoom; la IA resume, actualiza el lead y, si quedaron en cotizar, arranca la cotización)</span>
        <textarea value={f.notas} onChange={e => setForm({ ...f, notas: e.target.value })} rows={f.tipo === "reunion" ? 10 : 6} className={campo}
          placeholder="Ej.: Tienen 3 sucursales, contestan ~200 WhatsApps al día a mano. Le interesa el asistente + agenda. Decide con su socio. Quiere precio esta semana." /></label>}
      <div className="grid sm:grid-cols-[1fr_auto] gap-3">
        <label className="block text-xs text-zinc-600">Siguiente paso <span className="text-zinc-400">(opcional; si lo dejas vacío lo propone la IA)</span>
          <input value={f.siguiente_paso} onChange={e => setForm({ ...f, siguiente_paso: e.target.value })} className={campo} placeholder="Enviar cotización / volver a llamar" /></label>
        <label className="block text-xs text-zinc-600">Recordármelo
          <div className="flex gap-1"><input type="datetime-local" value={f.siguiente_at} onChange={e => setForm({ ...f, siguiente_at: e.target.value })} className={campo} />
            {!f.siguiente_at && <button type="button" onClick={() => setForm({ ...f, siguiente_at: mañana10() })} className="mt-1 whitespace-nowrap rounded-lg border border-zinc-300 px-2 text-xs">Mañana 10</button>}</div></label>
      </div>
      <div className="flex gap-2">
        <Button onClick={guardar} disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar"}</Button>
        <Button variant="ghost" onClick={() => { setForm(null); setInicio(null); }} disabled={ocupado}>Cancelar</Button>
      </div>
    </div>}

    {!lista.length && !f && <p className="text-xs text-zinc-500">Sin llamadas ni reuniones. Lo que registres aquí lo usa el cotizador y el asistente de WhatsApp como contexto.</p>}

    <div className="space-y-3">{lista.map(i => <article key={i.id} className="border-t border-zinc-200 pt-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-zinc-800">{i.tipo === "reunion" ? "🤝 Reunión" : "📞 Llamada"}{i.resultado !== "realizada" ? ` · ${ETIQUETA_RESULTADO[i.resultado]}` : ""}
          <span className="font-normal text-zinc-500"> · {fecha(i.ocurrio_at)}{i.duracion_min != null ? ` · ${i.duracion_min} min` : ""}{i.medio ? ` · ${ETIQUETA_MEDIO[i.medio]}` : ""}{i.fuente === "google_meet" ? " · transcripción de Meet" : i.fuente === "whatsapp_llamada" ? " · grabada en WhatsApp" : i.fuente === "archivo" ? " · transcripción" : i.fuente === "telefono" ? " · por Twilio" : ""}</span></strong>
        <button onClick={() => borrar(i.id)} className="text-zinc-400 hover:text-red-600">Borrar</button>
      </div>
      {i.resumen ? <p className="mt-1 whitespace-pre-wrap text-zinc-700">{i.resumen}</p>
        : resumiendo.includes(i.id) ? <p className="mt-1 text-zinc-500">Resumiendo…</p> : null}
      {i.lead_actualizado && <p className="mt-1 text-zinc-500">Lead actualizado: {Object.keys(i.lead_actualizado).map(k => k === "stage" ? `etapa → ${String(i.lead_actualizado![k])}` : ETIQUETA_LEAD[k] ?? k).join(", ")}</p>}
      {i.cotizacion_id && <a href={`/admin/cotizaciones/${i.cotizacion_id}`} className="mt-1 block text-[#76582f]">📝 Cotización generada a partir de esta {i.tipo === "reunion" ? "reunión" : "llamada"} →</a>}
      {i.acuerdos.length > 0 && <ul className="mt-1 list-disc pl-5 text-zinc-600">{i.acuerdos.map((a, n) => <li key={n}>{a}</li>)}</ul>}
      {i.siguiente_paso && <p className="mt-1 text-[#76582f]">→ {i.siguiente_paso}{i.siguiente_at ? ` · ${i.recordatorio_enviado_at ? "avisado" : "recordatorio"} ${fecha(i.siguiente_at)}` : ""}
        {i.siguiente_at && <button onClick={() => patch(i.id, { siguiente_at: null })} className="ml-2 text-zinc-400 hover:text-zinc-700">✓ Hecho</button>}</p>}
      {i.notas && <details className="mt-1"><summary className="cursor-pointer text-zinc-400">Notas originales</summary><p className="mt-1 whitespace-pre-wrap text-zinc-600">{i.notas}</p>
        {i.resultado === "realizada" && i.notas.length >= 60 && <button onClick={() => resumir(i.id)} className="mt-1 text-[#76582f]">{i.resumen ? "Procesar de nuevo" : "Procesar con IA"}</button>}</details>}
    </article>)}</div>
  </section>;
}
