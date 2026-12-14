"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const post = (token: string, cuerpo: Record<string, unknown>) =>
  fetch(`/api/asistente/${token}/whatsapp`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);

/** Fase 2: encender al asistente que contesta a tus clientes y decirle lo que debe saber. Dueño o encargado. */
export function AjustesIa({ token, activa, instrucciones, precios }: { token: string; activa: boolean; instrucciones: string | null; precios: boolean }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [on, setOn] = useState(activa);
  const [texto, setTexto] = useState(instrucciones ?? "");
  const [conPrecios, setConPrecios] = useState(precios);
  const [estado, setEstado] = useState<"" | "guardando" | "listo" | "error">("");
  async function guardar() {
    setEstado("guardando");
    const r = await post(token, { accion: "ia", activa: on, instrucciones: texto, precios: conPrecios });
    setEstado(r?.ok ? "listo" : "error");
    if (r?.ok) router.refresh();
  }
  return <div className="rounded-lg border border-white/10 p-3 text-sm">
    <button type="button" onClick={() => setAbierto(!abierto)} className="flex w-full items-center justify-between gap-2 text-left">
      <span>🤖 Asistente que contesta: <b className={activa ? "text-[#25D366]" : "text-zinc-400"}>{activa ? "encendido" : "apagado"}</b></span>
      <span className="text-xs text-zinc-500">{abierto ? "Cerrar" : "Ajustar"}</span>
    </button>
    {abierto && <div className="mt-3 space-y-3">
      <p className="text-xs text-zinc-400">Contesta a tus clientes con tus productos, precios y lo que escribas aquí. Cuando quieren comprar, apartar o pagar, o pregunta algo que no sabe, les dice que el equipo les responde y te avisa. Cuando tú respondes, calla 12 horas con ese cliente.</p>
      <label className="flex items-center gap-2"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /> Que el asistente conteste</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={conPrecios} onChange={(e) => setConPrecios(e.target.checked)} /> Puede dar los precios de tus productos</label>
      <label className="block text-xs text-zinc-400">Lo que debe saber (horario, dirección, entregas, formas de pago…)
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1500} rows={5} placeholder={"Abrimos de lunes a sábado de 9 a 7.\nEstamos en Av. Juárez 120, Centro.\nEntregamos a domicilio en la ciudad, $50 de envío.\nAceptamos efectivo, transferencia y tarjeta."}
          className="mt-1 block w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-100" />
      </label>
      <div className="flex items-center gap-3">
        <button type="button" onClick={guardar} disabled={estado === "guardando"} className="rounded-lg bg-[#25D366] px-4 py-2 text-sm font-semibold text-[#050508] disabled:opacity-40">Guardar</button>
        {estado === "listo" && <span className="text-xs text-[#25D366]">Guardado</span>}
        {estado === "error" && <span className="text-xs text-red-400">No se pudo guardar.</span>}
      </div>
    </div>}
  </div>;
}

/** En cada conversación: pausar la IA con este cliente o devolvérsela. */
export function PausaIa({ token, contacto, pausada, motivo }: { token: string; contacto: string; pausada: boolean; motivo: string | null }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  async function cambiar() {
    setOcupado(true);
    await post(token, { accion: pausada ? "reanudar_ia" : "pausar_ia", contacto });
    setOcupado(false);
    router.refresh();
  }
  const nota = !pausada ? "🤖 El asistente contesta" : motivo === "ayuda" ? "🙋 Pidió a una persona" : motivo === "persona" ? "👤 Atiendes tú" : "⏸ Asistente en pausa";
  return <span className="flex items-center gap-2 text-xs text-zinc-400">{nota}
    <button type="button" onClick={cambiar} disabled={ocupado} className="rounded border border-white/15 px-2 py-0.5 hover:bg-white/5 disabled:opacity-40">{pausada ? "Devolver al asistente" : "Pausar asistente"}</button>
  </span>;
}
