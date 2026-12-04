"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  faltantesParaAprobar, mxn, totalOpcion,
  type ContenidoCotizacion, type Cotizacion, type Opcion, type Punto,
} from "@/lib/cotizaciones/core";
import { Badge } from "../../_ui/Badge";
import { Button } from "../../_ui/Button";
import { InlineMessage } from "../../_ui/InlineMessage";
import { ESTADOS } from "../estados";
import { PanelEnvio, type DestinoVisible } from "./PanelEnvio";
import type { MensajesEnvio } from "@/lib/cotizaciones/core";

const campo = "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900";
const caja = "rounded-xl border border-zinc-200 bg-white p-4 space-y-3";
const titulo = "text-xs font-semibold tracking-widest text-[#8c6a3b]";
const lineas = (t: string) => t.split("\n").map(x => x.trim()).filter(Boolean);
const CLAVES = ["A", "B", "C"];

async function llamar(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, json: json as Record<string, unknown> };
}

export function EditorCotizacion({ inicial, enlace, destino, mensajes }: { inicial: Cotizacion; enlace: string; destino: DestinoVisible; mensajes: MensajesEnvio }) {
  const router = useRouter();
  const [cot, setCot] = useState(inicial);
  const [d, setD] = useState<ContenidoCotizacion>(inicial.contenido);
  const [cliente, setCliente] = useState(inicial.cliente);
  const [vigencia, setVigencia] = useState(inicial.vigencia_dias);
  const [iva, setIva] = useState(inicial.iva_pct);
  const [sucio, setSucio] = useState(false);
  const [msg, setMsg] = useState<{ tono: "success" | "error" | "info"; t: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [instruccion, setInstruccion] = useState("");
  const [copiado, setCopiado] = useState(false);

  // Mientras Claude redacta, se consulta cada 4 s.
  useEffect(() => {
    if (cot.estado !== "generando") return;
    const t = setInterval(async () => {
      const r = await llamar(`/api/admin/cotizaciones/${cot.id}`, "GET");
      if (r.ok && r.json.estado !== "generando") {
        const nueva = r.json as unknown as Cotizacion;
        setCot(nueva); setD(nueva.contenido); setSucio(false);
        setMsg(nueva.error_generacion ? { tono: "error", t: `Claude no pudo terminar (${nueva.error_generacion}). Intenta de nuevo.` } : { tono: "success", t: "Borrador listo. Revisa precios y textos." });
      }
    }, 4000);
    return () => clearInterval(t);
  }, [cot.estado, cot.id]);

  const editable = cot.estado === "borrador" || cot.estado === "error";
  const set = (cambio: Partial<ContenidoCotizacion>) => { setD(prev => ({ ...prev, ...cambio })); setSucio(true); };
  const setOpcion = (i: number, cambio: Partial<Opcion>) => set({ opciones: d.opciones.map((o, j) => j === i ? { ...o, ...cambio } : o) });

  async function guardar(): Promise<boolean> {
    setOcupado(true);
    const r = await llamar(`/api/admin/cotizaciones/${cot.id}`, "PATCH", { contenido: d, cliente, vigencia_dias: vigencia, iva_pct: iva });
    setOcupado(false);
    if (!r.ok) { setMsg({ tono: "error", t: String(r.json.message ?? "No se pudo guardar.") }); return false; }
    const nueva = r.json as unknown as Cotizacion;
    setCot(nueva); setD(nueva.contenido); setSucio(false); setMsg({ tono: "success", t: "Guardada." });
    return true;
  }

  async function ajustar() {
    if (sucio && !(await guardar())) return;
    if (!instruccion.trim() && !confirm("Sin indicación, Claude redacta todo de nuevo desde el contexto. ¿Seguir?")) return;
    setOcupado(true);
    const r = await llamar(`/api/admin/cotizaciones/${cot.id}/ajustar`, "POST", { instruccion });
    setOcupado(false);
    if (!r.ok) return setMsg({ tono: "error", t: String(r.json.message ?? "No se pudo pedir el ajuste.") });
    setInstruccion(""); setCot({ ...cot, estado: "generando" }); setMsg({ tono: "info", t: "Claude está ajustando la cotización…" });
  }

  async function estado(accion: "aprobar" | "editar") {
    if (accion === "aprobar") {
      if (sucio && !(await guardar())) return;
      if (!confirm("Al aprobar, la cotización queda publicada en su enlace y ya no se edita (puedes volver a borrador mientras no se envíe). ¿Aprobar?")) return;
    }
    setOcupado(true);
    const r = await llamar(`/api/admin/cotizaciones/${cot.id}/estado`, "POST", { accion });
    setOcupado(false);
    if (!r.ok) return setMsg({ tono: "error", t: String(r.json.message ?? "No se pudo.") });
    const nueva = r.json as unknown as Cotizacion;
    setCot(nueva); setD(nueva.contenido);
    setMsg({ tono: "success", t: accion === "aprobar" ? "Aprobada. Ya puedes compartir el enlace." : "De vuelta en borrador (nueva versión)." });
    router.refresh();
  }

  // Una redacción que pasa de GENERANDO_CADUCA_MS (6 min) se da por perdida.
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const colgada = cot.estado === "generando" && ahora - new Date(cot.updated_at).getTime() > 6 * 60_000;

  async function reintentar() {
    setOcupado(true);
    const r = await llamar(`/api/admin/cotizaciones/${cot.id}/ajustar`, "POST", {});
    setOcupado(false);
    if (!r.ok) return setMsg({ tono: "error", t: String(r.json.message ?? "No se pudo reintentar.") });
    setCot({ ...cot, estado: "generando", updated_at: new Date().toISOString() }); setMsg({ tono: "info", t: "Claude está redactando de nuevo…" });
  }

  const faltan = faltantesParaAprobar(d);
  const e = ESTADOS[cot.estado];

  return <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-5 text-sm text-zinc-800">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><Link href="/admin/cotizaciones" className="text-xs text-zinc-500">← Cotizaciones</Link>
        <h1 className="text-2xl font-semibold text-zinc-950 break-words">{cot.cliente}</h1>
        <p className="text-xs text-zinc-500">v{cot.version} · {cot.origen === "whatsapp" ? "desde WhatsApp" : "manual"}{cot.modelo ? ` · redactó ${cot.modelo}` : ""}</p></div>
      <div className="flex flex-wrap items-center gap-2"><Badge tone={e.tone}>{e.label}</Badge>
        <Link href={`/admin/cotizaciones/${cot.id}/vista`} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs text-zinc-700">Vista previa</Link></div>
    </div>

    {msg && <InlineMessage tone={msg.tono}>{msg.t}</InlineMessage>}

    {cot.estado === "generando" && <div className={caja}><p className="font-medium">Claude está redactando…</p><p className="text-xs text-zinc-500">Lee el contexto del lead y arma las opciones. Suele tardar entre 30 segundos y 2 minutos; esta página se actualiza sola.</p>
      {colgada && <><p className="text-xs text-amber-700">Lleva demasiado tiempo; probablemente se interrumpió.</p><Button variant="secondary" onClick={reintentar} disabled={ocupado}>Reintentar</Button></>}</div>}

    {cot.contexto && <details className={caja}><summary className={`${titulo} cursor-pointer`}>{cot.origen === "whatsapp" ? "LO QUE DETECTÓ EL ASISTENTE" : "CONTEXTO QUE RECIBIÓ CLAUDE"}</summary>
      <p className="whitespace-pre-wrap text-xs text-zinc-600">{cot.contexto}</p>
      {cot.contact_id && <Link href={`/admin/leads/${cot.contact_id}`} className="text-xs text-[#8c6a3b]">Ver lead y conversación →</Link>}</details>}

    {cot.estado === "error" && !d.opciones.length && <div className={caja}><p>Claude no pudo redactar el borrador{cot.error_generacion ? ` (${cot.error_generacion})` : ""}.</p><Button onClick={ajustar} disabled={ocupado}>Intentar de nuevo</Button></div>}

    {!editable && cot.estado !== "generando" && <div className={caja}>
      <p className="font-medium">Enlace para el cliente</p>
      <div className="flex flex-wrap gap-2"><input readOnly value={enlace} className={`${campo} mt-0 flex-1 min-w-0`} />
        <Button variant="secondary" onClick={async () => { await navigator.clipboard.writeText(enlace); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}>{copiado ? "Copiado" : "Copiar"}</Button>
        <a href={enlace} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-zinc-300 px-4 py-2 text-xs text-zinc-700">Abrir</a></div>
      {cot.estado === "aprobada" && <Button variant="secondary" onClick={() => estado("editar")} disabled={ocupado}>Editar de nuevo</Button>}
    </div>}

    {["aprobada", "enviada", "aceptada", "rechazada"].includes(cot.estado) &&
      <PanelEnvio cot={cot} destino={destino} iniciales={mensajes} enlace={enlace} onCambio={c => { setCot(c); router.refresh(); }} />}

    {editable && d.opciones.length > 0 && <div key={`${cot.updated_at}-${cot.version}`} className="space-y-5">
      <section className={caja}>
        <p className={titulo}>DATOS</p>
        <div className="grid gap-3 sm:grid-cols-[1fr_120px_120px]">
          <label className="text-xs">Cliente<input value={cliente} onChange={x => { setCliente(x.target.value); setSucio(true); }} className={campo} /></label>
          <label className="text-xs">Vigencia (días)<input type="number" min={1} max={90} value={vigencia} onChange={x => { setVigencia(Number(x.target.value)); setSucio(true); }} className={campo} /></label>
          <label className="text-xs">IVA %<input type="number" min={0} max={30} value={iva} onChange={x => { setIva(Number(x.target.value)); setSucio(true); }} className={campo} /></label>
        </div>
        <label className="block text-xs">Título<input value={d.titulo} onChange={x => set({ titulo: x.target.value })} className={campo} /></label>
        <label className="block text-xs">Introducción<textarea value={d.intro} onChange={x => set({ intro: x.target.value })} rows={3} className={campo} /></label>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between"><p className={titulo}>OPCIONES Y PRECIOS (SIN IVA)</p>
          {d.opciones.length < 3 && <Button size="sm" variant="secondary" onClick={() => set({ opciones: [...d.opciones, { clave: CLAVES[d.opciones.length], nombre: "", resumen: "", incluye: [], conceptos: [{ nombre: "", precio: 0 }] }] })}>+ Opción</Button>}</div>
        <div className={`grid gap-3 ${d.opciones.length > 1 ? "lg:grid-cols-2" : ""}`}>
          {d.opciones.map((o, i) => <div key={i} className={caja}>
            <div className="flex items-center justify-between"><strong>Opción {o.clave} · {mxn(totalOpcion(o))} + IVA</strong>
              {d.opciones.length > 1 && <button onClick={() => confirm(`¿Quitar la opción ${o.clave}?`) && set({ opciones: d.opciones.filter((_, j) => j !== i).map((x, j) => ({ ...x, clave: CLAVES[j] })) })} className="text-xs text-red-700">Quitar</button>}</div>
            <label className="block text-xs">Nombre<input value={o.nombre} onChange={x => setOpcion(i, { nombre: x.target.value })} className={campo} /></label>
            <label className="block text-xs">Resumen corto<input value={o.resumen} onChange={x => setOpcion(i, { resumen: x.target.value })} className={campo} /></label>
            <label className="block text-xs">Qué incluye (una por línea)<textarea defaultValue={o.incluye.join("\n")} onBlur={x => setOpcion(i, { incluye: lineas(x.target.value) })} onChange={() => setSucio(true)} rows={5} className={campo} /></label>
            <div className="space-y-2"><p className="text-xs">Conceptos</p>
              {o.conceptos.map((c, k) => <div key={k} className="flex gap-2">
                <input value={c.nombre} onChange={x => setOpcion(i, { conceptos: o.conceptos.map((y, m) => m === k ? { ...y, nombre: x.target.value } : y) })} placeholder="Concepto" className={`${campo} mt-0 flex-1 min-w-0`} />
                <input type="number" min={0} step={100} value={c.precio || ""} onChange={x => setOpcion(i, { conceptos: o.conceptos.map((y, m) => m === k ? { ...y, precio: Math.max(0, Math.round(Number(x.target.value))) } : y) })} placeholder="$" className={`${campo} mt-0 w-28`} />
                <button onClick={() => setOpcion(i, { conceptos: o.conceptos.filter((_, m) => m !== k) })} className="text-zinc-400 px-1" aria-label="Quitar concepto">×</button>
              </div>)}
              <button onClick={() => setOpcion(i, { conceptos: [...o.conceptos, { nombre: "", precio: 0 }] })} className="text-xs text-[#8c6a3b]">+ Concepto</button>
            </div>
          </div>)}
        </div>
      </section>

      {d.opciones.length > 1 && <section className={caja}>
        <p className={titulo}>QUÉ INCLUYE CADA OPCIÓN (TABLA)</p>
        {d.comparativa.map((f, i) => <div key={i} className="flex flex-wrap items-center gap-3">
          <input value={f.concepto} onChange={x => set({ comparativa: d.comparativa.map((y, j) => j === i ? { ...y, concepto: x.target.value } : y) })} className={`${campo} mt-0 flex-1 min-w-[12rem]`} />
          {d.opciones.map(o => <label key={o.clave} className="text-xs flex items-center gap-1"><input type="checkbox" checked={f.incluidoEn.includes(o.clave)} onChange={x => set({ comparativa: d.comparativa.map((y, j) => j === i ? { ...y, incluidoEn: x.target.checked ? [...y.incluidoEn, o.clave] : y.incluidoEn.filter(c => c !== o.clave) } : y) })} />{o.clave}</label>)}
          <button onClick={() => set({ comparativa: d.comparativa.filter((_, j) => j !== i) })} className="text-zinc-400" aria-label="Quitar fila">×</button>
        </div>)}
        <button onClick={() => set({ comparativa: [...d.comparativa, { concepto: "", incluidoEn: [] }] })} className="text-xs text-[#8c6a3b]">+ Fila</button>
      </section>}

      <section className={caja}>
        <p className={titulo}>RECOMENDACIÓN</p>
        <textarea value={d.recomendacion.texto} onChange={x => set({ recomendacion: { ...d.recomendacion, texto: x.target.value } })} rows={3} className={campo} />
        <Puntos items={d.recomendacion.puntos} onChange={puntos => set({ recomendacion: { ...d.recomendacion, puntos } })} etiqueta="+ Punto" />
      </section>

      <section className={caja}>
        <p className={titulo}>AVISOS Y NOTAS</p>
        <Puntos items={d.avisos} onChange={avisos => set({ avisos })} etiqueta="+ Aviso (p. ej. Dominio no incluido)" />
        <label className="block text-xs">Notas bajo los precios (una por línea)<textarea defaultValue={d.notas.join("\n")} onBlur={x => set({ notas: lineas(x.target.value) })} onChange={() => setSucio(true)} rows={2} className={campo} /></label>
      </section>

      <section className={caja}>
        <p className={titulo}>DEMO Y SIGUIENTE PASO</p>
        {d.demos.map((m, i) => <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto] items-start">
          <input value={m.titulo} onChange={x => set({ demos: d.demos.map((y, j) => j === i ? { ...y, titulo: x.target.value } : y) })} placeholder="Título" className={`${campo} mt-0`} />
          <input value={m.url} onChange={x => set({ demos: d.demos.map((y, j) => j === i ? { ...y, url: x.target.value.trim() } : y) })} placeholder="https://…" className={`${campo} mt-0`} />
          <button onClick={() => set({ demos: d.demos.filter((_, j) => j !== i) })} className="text-zinc-400 px-1 py-2" aria-label="Quitar demo">×</button>
          <input value={m.descripcion} onChange={x => set({ demos: d.demos.map((y, j) => j === i ? { ...y, descripcion: x.target.value } : y) })} placeholder="Qué muestra" className={`${campo} mt-0 sm:col-span-3`} />
        </div>)}
        <button onClick={() => set({ demos: [...d.demos, { titulo: "", url: "", descripcion: "" }] })} className="text-xs text-[#8c6a3b]">+ Demo (enlace https)</button>
        <label className="block text-xs">Siguiente paso (fecha, reunión, qué sigue)<textarea value={d.siguientePaso} onChange={x => set({ siguientePaso: x.target.value })} rows={2} className={campo} /></label>
      </section>

      <details className={caja}>
        <summary className={`${titulo} cursor-pointer`}>TÉRMINOS (PAGO, AJUSTES, ACEPTACIÓN)</summary>
        <label className="block text-xs">Ajustes incluidos<textarea value={d.terminos.ajustes} onChange={x => set({ terminos: { ...d.terminos, ajustes: x.target.value } })} rows={2} className={campo} /></label>
        <label className="block text-xs">Se cotiza aparte (una por línea)<textarea defaultValue={d.terminos.adicionales.join("\n")} onBlur={x => set({ terminos: { ...d.terminos, adicionales: lineas(x.target.value) } })} onChange={() => setSucio(true)} rows={3} className={campo} /></label>
        <label className="block text-xs">Cambios<textarea value={d.terminos.cambios} onChange={x => set({ terminos: { ...d.terminos, cambios: x.target.value } })} rows={2} className={campo} /></label>
        <label className="block text-xs">Pago y facturación (una por línea; la vigencia se agrega sola)<textarea defaultValue={d.terminos.pago.join("\n")} onBlur={x => set({ terminos: { ...d.terminos, pago: lineas(x.target.value) } })} onChange={() => setSucio(true)} rows={4} className={campo} /></label>
        <label className="block text-xs">Para aceptar<textarea value={d.terminos.aceptar} onChange={x => set({ terminos: { ...d.terminos, aceptar: x.target.value } })} rows={2} className={campo} /></label>
      </details>

      <section className={caja}>
        <p className={titulo}>PEDIRLE UN CAMBIO A CLAUDE</p>
        <textarea value={instruccion} onChange={x => setInstruccion(x.target.value)} rows={2} maxLength={2000} placeholder="Ej.: agrega una opción C solo con el agente en la página web; baja el tono de la recomendación." className={campo} />
        <Button variant="secondary" onClick={ajustar} disabled={ocupado}>{instruccion.trim() ? "Ajustar con Claude" : "Redactar de nuevo"}</Button>
      </section>

      <div className="sticky bottom-0 -mx-2 flex flex-wrap items-center gap-2 border-t border-zinc-200 bg-white/95 px-2 py-3 backdrop-blur">
        <Button onClick={guardar} disabled={ocupado || !sucio}>{sucio ? "Guardar" : "Guardado"}</Button>
        <Button variant="secondary" onClick={() => estado("aprobar")} disabled={ocupado || faltan.length > 0} title={faltan.join(" ")}>Aprobar</Button>
        {faltan.length > 0 && <span className="text-xs text-amber-700">{faltan[0]}</span>}
      </div>
    </div>}
  </div>;
}

function Puntos({ items, onChange, etiqueta }: { items: Punto[]; onChange: (p: Punto[]) => void; etiqueta: string }) {
  return <div className="space-y-2">
    {items.map((p, i) => <div key={i} className="grid gap-2 sm:grid-cols-[180px_1fr_auto] items-start">
      <input value={p.titulo} onChange={x => onChange(items.map((y, j) => j === i ? { ...y, titulo: x.target.value } : y))} placeholder="Título" className={`${campo} mt-0`} />
      <textarea value={p.texto} onChange={x => onChange(items.map((y, j) => j === i ? { ...y, texto: x.target.value } : y))} rows={2} className={`${campo} mt-0`} />
      <button onClick={() => onChange(items.filter((_, j) => j !== i))} className="text-zinc-400 px-1 py-2" aria-label="Quitar">×</button>
    </div>)}
    <button onClick={() => onChange([...items, { titulo: "", texto: "" }])} className="text-xs text-[#8c6a3b]">{etiqueta}</button>
  </div>;
}
