"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ASISTENTES, INTENCIONES, RESULTADOS, type Prueba } from "@/lib/guia/pruebas";

async function enviar(cuerpo: Record<string, unknown>): Promise<boolean> {
  const r = await fetch("/api/admin/laberinto/pruebas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
  return !!r?.ok;
}

const campo = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900";

/** Formulario para iniciar una prueba: se guarda la hora en que empieza. */
export function NuevaPrueba({ abierta }: { abierta: boolean }) {
  const router = useRouter();
  const [pendiente, start] = useTransition();
  const [error, setError] = useState("");
  return <form className="grid gap-3 sm:grid-cols-[10rem_10rem_1fr_auto] sm:items-end" onSubmit={(e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const form = e.currentTarget;
    setError("");
    start(async () => {
      const ok = await enviar({ accion: "iniciar", asistente: f.get("asistente"), intencion: f.get("intencion"), guion: f.get("guion") });
      if (!ok) { setError("No se pudo iniciar. Revisa el guion (máx. 500 caracteres)."); return; }
      form.reset();
      router.refresh();
    });
  }}>
    <label className="text-xs text-zinc-600">Asistente<select name="asistente" className={`${campo} mt-1`}>{ASISTENTES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    <label className="text-xs text-zinc-600">Intención<select name="intencion" className={`${campo} mt-1`}>{INTENCIONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    <label className="text-xs text-zinc-600">Guion (lo que le vas a escribir, igual cada vez)<input name="guion" required maxLength={500} placeholder="¿Cuánto cuesta un agente de WhatsApp en México?" className={`${campo} mt-1`} /></label>
    <button disabled={pendiente} className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{pendiente ? "Iniciando…" : "Iniciar prueba"}</button>
    {abierta && <p className="text-[11px] text-zinc-500 sm:col-span-4">Iniciar otra cierra la que está abierta.</p>}
    {error && <p className="text-xs text-red-600 sm:col-span-4">{error}</p>}
  </form>;
}

/** Terminar y anotar el resultado de una prueba. */
export function ControlPrueba({ prueba }: { prueba: Prueba }) {
  const router = useRouter();
  const [pendiente, start] = useTransition();
  const accion = (cuerpo: Record<string, unknown>) => start(async () => { await enviar({ id: prueba.id, ...cuerpo }); router.refresh(); });
  return <div className="flex flex-wrap items-center gap-2">
    {!prueba.fin && <button disabled={pendiente} onClick={() => accion({ accion: "terminar" })} className="rounded-lg bg-[#94702f] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Terminar</button>}
    <select aria-label="Resultado" disabled={pendiente} defaultValue={prueba.resultado ?? ""} onChange={(e) => accion({ accion: "anotar", resultado: e.target.value })} className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-800">
      <option value="">Resultado…</option>
      {RESULTADOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </div>;
}

/** Qué respondió el asistente (resumen en texto, lo escribe el equipo). */
export function NotasPrueba({ prueba }: { prueba: Prueba }) {
  const router = useRouter();
  const [pendiente, start] = useTransition();
  const [texto, setTexto] = useState(prueba.notas ?? "");
  const [guardado, setGuardado] = useState(false);
  return <form className="mt-3" onSubmit={(e) => {
    e.preventDefault();
    start(async () => { setGuardado(await enviar({ id: prueba.id, accion: "anotar", resultado: prueba.resultado ?? "", notas: texto })); router.refresh(); });
  }}>
    <label className="text-[11px] text-zinc-500">Qué respondió (precio, contacto o datos que dio; así se ve si salió del índice y de qué versión)
      <textarea value={texto} onChange={(e) => { setTexto(e.target.value); setGuardado(false); }} maxLength={8000} rows={4} className={`${campo} mt-1 text-xs`} />
    </label>
    <button disabled={pendiente} className="mt-1 rounded-lg border border-zinc-300 px-3 py-1 text-xs text-zinc-700 disabled:opacity-50">{pendiente ? "Guardando…" : guardado ? "Guardado" : "Guardar respuesta"}</button>
  </form>;
}
