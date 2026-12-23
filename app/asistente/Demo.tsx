"use client";

import { trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import { useEffect, useRef, useState } from "react";
import { DEMO_MAX_MENSAJES, estadoVacio, type DemoEstado, type Giro } from "@/lib/asistente/demo-core";

/** Saludo y ejemplos según lo que la persona quiere llevar. */
const GUION: Record<Giro, { hola: string; sugerencias: string[] }> = {
  inventario: {
    hola: "Hola 👋 Soy tu asistente. Anoto lo que entra y sale, te digo qué te falta y quién te debe, te recuerdo pendientes y te hago el resumen del día. Escríbeme como a un empleado o toca una opción:",
    sugerencias: ["Entrada de 50 kg de azúcar", "Recuérdame en 1 hora cobrarle a Don Juan", "¿Qué me falta?", "Hazme el resumen del día"],
  },
  pedidos: {
    hola: "Hola 👋 Soy tu asistente. Anoto tus pedidos y ventas, llevo quién te debe, te recuerdo entregas y te hago el resumen del día. Escríbeme como a un empleado o toca una opción:",
    sugerencias: ["Vendí 10 cajas de refresco a Don Juan, fiado $350", "Recuérdame en 1 hora entregar el pedido de Laura", "¿Quién me debe?", "Hazme el resumen del día"],
  },
  citas: {
    hola: "Hola 👋 Soy tu asistente. Agendo tus citas, te aviso por WhatsApp a la hora, te recuerdo pendientes y llevo tus cobros. Escríbeme como a un empleado o toca una opción:",
    sugerencias: ["Agenda a Laura mañana a las 5 pm, corte de cabello", "Recuérdame en 1 hora confirmarle a Don Juan", "¿Qué citas tengo?", "Hazme el resumen del día"],
  },
};
type Mensaje = { r: "u" | "a"; t: string };

const num = (n: number) => new Intl.NumberFormat("es-MX", { maximumFractionDigits: 3 }).format(n);
const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

/** Demo inmediata: sin registro. El estado vive aquí y viaja en cada mensaje; el servidor no guarda nada. Se remonta (key) al cambiar de giro. */
export default function Demo({ onProbar, giro, negocio, frases, producto }: { onProbar: () => void; giro: Giro; negocio?: string; frases?: string[]; producto?: string | null }) {
  const guion = negocio && frases?.length ? { hola: `Hola 👋 Soy el asistente de tu negocio: ${negocio}. Escríbeme como a un empleado o toca una opción:`, sugerencias: frases } : GUION[giro];
  const [mensajes, setMensajes] = useState<Mensaje[]>([{ r: "a", t: guion.hola }]);
  const [estado, setEstado] = useState<DemoEstado>(() => ({ ...estadoVacio(), productos: producto ? [{ nombre: producto.slice(0, 80), unidad: giro === "citas" ? "servicio" : "pza", stock: 0 }] : [] }));
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const [enviados, setEnviados] = useState(0);
  const [bloqueo, setBloqueo] = useState<string | null>(null);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => { caja.current?.scrollTo({ top: caja.current.scrollHeight, behavior: "smooth" }); }, [mensajes, cargando]);

  async function enviar(contenido: string) {
    const mensaje = contenido.trim();
    if (!mensaje || cargando || bloqueo) return;
    setTexto("");
    setMensajes((m) => [...m, { r: "u", t: mensaje }]);
    setCargando(true);
    try {
      const res = await fetch("/api/asistente/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mensaje, estado, giro, negocio }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.respuesta) {
        setMensajes((m) => [...m, { r: "a", t: data.respuesta }]);
        setEstado(data.estado);
        const n = enviados + 1;
        setEnviados(n);
        if (n === 1 || n === 3) trackAsistentePaso(n === 1 ? "demo_mensaje" : "demo_3_mensajes", { giro });
        if (n >= DEMO_MAX_MENSAJES) setBloqueo("Llegaste al límite de la demo. Con tu WhatsApp tienes 5 días y hasta 50 movimientos.");
      } else if (data.error === "demo_apagada") {
        setBloqueo("La demo en vivo no está disponible ahora. Pruébala directo en tu WhatsApp.");
      } else if (res.status === 429) {
        setBloqueo("Llegaste al límite de la demo. Pruébalo gratis en tu WhatsApp.");
      } else {
        setMensajes((m) => [...m, { r: "a", t: "No pude con eso ahora. ¿Lo intentas de nuevo?" }]);
      }
    } catch {
      setMensajes((m) => [...m, { r: "a", t: "Se cortó la conexión. ¿Lo intentas de nuevo?" }]);
    } finally {
      setCargando(false);
    }
  }

  const invitar = enviados >= 2 && !bloqueo;
  const resumen = [
    ...(enviados ? estado.productos : []).map((p) => `${p.nombre}: ${num(p.stock)} ${p.unidad}`),
    ...estado.deudas.map((d) => `${d.contraparte} debe ${pesos(d.saldo)}`),
    ...(estado.citas.length ? [`📅 ${estado.citas.length} ${estado.citas.length === 1 ? "cita" : "citas"}`] : []),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-[#0d0d14] bg-[#0d0d14] text-[#f6f3ec] shadow-[6px_6px_0_#c4a882]">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-xs">
        <span className="asi-pulse h-2 w-2 rounded-full bg-[#00f2ff]" /> Nasus Assistant · pruébalo aquí
      </div>
      <div ref={caja} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4 text-sm">
        {mensajes.map((m, i) => (
          <div key={i} className={`asi-in flex ${m.r === "u" ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 leading-relaxed ${m.r === "u" ? "bg-[#c4a882] text-[#0d0d14]" : "bg-white/10"}`}>{m.t}</p>
          </div>
        ))}
        {cargando && <div className="flex"><p className="rounded-2xl bg-white/10 px-3 py-2 text-zinc-400">escribiendo…</p></div>}
      </div>
      {resumen.length > 0 && (
        <div className="flex gap-2 overflow-x-auto border-t border-white/10 px-4 py-2 text-[11px] text-zinc-300">
          {resumen.map((r) => <span key={r} className="shrink-0 rounded-full bg-white/10 px-2 py-1">{r}</span>)}
        </div>
      )}
      {!bloqueo && enviados === 0 && (
        <div className="flex flex-wrap gap-2 px-4 pb-2">
          {guion.sugerencias.map((s) => (
            <button key={s} type="button" onClick={() => enviar(s)} className="rounded-full border border-white/20 px-3 py-1 text-xs text-zinc-200 transition hover:border-[#00f2ff] hover:text-[#00f2ff]">{s}</button>
          ))}
        </div>
      )}
      {invitar && (
        <button type="button" onClick={onProbar} className="asi-in mx-3 mb-2 rounded-lg bg-[#00f2ff] px-4 py-2 text-sm font-semibold text-[#0d0d14]">¿Te gustó? Úsalo en tu WhatsApp →</button>
      )}
      {bloqueo ? (
        <div className="border-t border-white/10 p-4 text-sm"><p className="mb-3 text-zinc-300">{bloqueo}</p>
          <button type="button" onClick={onProbar} className="rounded-lg bg-[#00f2ff] px-5 py-3 font-semibold text-[#0d0d14]">Usarlo en mi WhatsApp →</button></div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); enviar(texto); }} className="flex gap-2 border-t border-white/10 p-3">
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={300} placeholder="Escribe como en WhatsApp…" aria-label="Mensaje" className="min-w-0 flex-1 rounded-lg bg-white/10 px-3 py-2 text-base text-[#f6f3ec] placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-[#00f2ff] sm:text-sm" />
          <button disabled={cargando || !texto.trim()} className="rounded-lg bg-[#c4a882] px-4 py-2 text-sm font-semibold text-[#0d0d14] disabled:opacity-40">Enviar</button>
        </form>
      )}
    </div>
  );
}
