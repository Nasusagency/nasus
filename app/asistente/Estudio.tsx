"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import { CONSENT_TEXT } from "@/lib/crm/consent-text";
import { trackMeta } from "@/lib/meta/pixel";
import { numeroValido, type Telefono } from "@/lib/asistente/telefono-campo";
import CampoWhatsapp from "./_ui/CampoWhatsapp";

const campo = "w-full rounded-lg border border-[#0d0d14]/25 bg-white px-3 py-3 text-base text-[#0d0d14] focus:border-[#007f89] focus:outline-none";
const etiqueta = "mb-1 block text-xs font-semibold text-zinc-700";
const casilla = "mt-0.5 h-4 w-4 shrink-0 accent-[#007f89]";

/** El botón que lo manda vive en la barra de abajo de `Recorrido`: uno solo y siempre a la vista. */
export const FORM_ESTUDIO = "form-estudio";

/** El estudio completo por correo. El resultado ya se vio; el detalle se abre al pedirlo. Nunca es obligatorio: se puede seguir sin dejar datos. */
export default function Estudio({ codigo, onEnviando, onListo }: { codigo: string; onEnviando: (si: boolean) => void; onListo: (c: { tel: Telefono; correo: string }, salio: boolean) => void }) {
  const [tel, setTel] = useState<Telefono>({ lada: "52", digitos: "" });
  const [correo, setCorreo] = useState("");
  const [acepto, setAcepto] = useState(false);
  const [porCorreo, setPorCorreo] = useState(false);
  const [porWhatsapp, setPorWhatsapp] = useState(false);
  const [error, setError] = useState("");
  const aviso = useRef<HTMLParagraphElement>(null);
  const mandando = useRef(false);

  useEffect(() => { trackAsistentePaso("estudio_visto"); }, []);
  useEffect(() => { if (error) aviso.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [error]);
  // Solo el motivo, nunca lo que escribió: para saber por qué alguien no terminó de pedirlo.
  const falla = (texto: string, motivo: string) => { mandando.current = false; onEnviando(false); setError(texto); trackAsistentePaso("estudio_error", { error: motivo }); };

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (mandando.current) return;
    if (!numeroValido(tel)) return falla("Revisa tu número de WhatsApp.", "numero");
    if (!acepto) return falla("Falta marcar «Acepto» para poder mandártelo.", "acepto");
    setError(""); mandando.current = true; onEnviando(true);
    const q = new URLSearchParams(window.location.search), atribucion: Record<string, string> = {};
    for (const k of ["source", "medium", "campaign", "content", "term"]) { const v = q.get(`utm_${k}`); if (v) atribucion[k] = v.slice(0, 120); }
    if (document.referrer) atribucion.referrer = document.referrer;
    try {
      const res = await fetch("/api/simulador/resultados", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ codigo, numero: `+${tel.lada}${tel.digitos}`, correo: correo.trim(), acepto, novedadesCorreo: porCorreo, novedadesWhatsapp: porWhatsapp, atribucion }) });
      const j = await res.json().catch(() => ({})) as { enviado?: boolean; mensaje?: string };
      if (!res.ok) return falla(j.mensaje ?? "No se pudo mandar. Intenta otra vez.", String(res.status));
      mandando.current = false; onEnviando(false);
      trackAsistentePaso("estudio_pedido", { salio: j.enviado ? "si" : "no" }); trackMeta("Lead", { content_name: "asistente_estudio" });
      onListo({ tel, correo: correo.trim() }, !!j.enviado);
    } catch { falla("Se cortó la conexión. Intenta otra vez.", "red"); }
  }

  return <form id={FORM_ESTUDIO} onSubmit={enviar} data-larga="" className="rounded-2xl bg-[#f6f3ec] p-4 text-[#0d0d14] shadow-[6px_6px_0_#c4a882] sm:p-6">
    <h2 className="font-[family-name:var(--font-display)] text-xl font-bold leading-tight sm:text-2xl">Te mando el estudio completo</h2>
    <p className="as-corto mt-1 text-sm text-zinc-700">Qué los frena, qué cambiar y qué grupo compra más. A tu correo, gratis.</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <CampoWhatsapp valor={tel} onCambiar={setTel} etiqueta={etiqueta} campo={campo} />
      <label className="block"><span className={etiqueta}>Tu correo</span>
        <input value={correo} onChange={(e) => setCorreo(e.target.value)} type="email" required inputMode="email" autoComplete="email" maxLength={120} placeholder="tu@correo.com" className={campo} /></label>
    </div>
    <div className="mt-3 space-y-2 text-xs text-zinc-700">
      <label className="flex items-start gap-2"><input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className={`${casilla} ${error && !acepto ? "outline outline-2 outline-offset-2 outline-red-700" : ""}`} /><span>Acepto el aviso de privacidad: Nasus usa mis datos para mandarme el estudio y darle seguimiento.</span></label>
      {/* Fuera de la casilla: tocar «Acepto» no debe abrir otra página. */}
      <a href="/privacidad#simulador" target="_blank" rel="noopener" className="ml-6 inline-block py-1 underline underline-offset-4">Leer el aviso</a>
      <details className="group"><summary className="mi-press flex min-h-9 cursor-pointer list-none items-center gap-2 font-semibold underline underline-offset-4">Recibir también novedades (opcional)</summary><div className="space-y-2 pt-1">
      <label className="flex items-start gap-2"><input type="checkbox" checked={porCorreo} onChange={(e) => setPorCorreo(e.target.checked)} className={casilla} /><span>{CONSENT_TEXT.email} (opcional)</span></label>
      <label className="flex items-start gap-2"><input type="checkbox" checked={porWhatsapp} onChange={(e) => setPorWhatsapp(e.target.checked)} className={casilla} /><span>{CONSENT_TEXT.whatsapp} (opcional)</span></label>
      </div></details>
    </div>
    {error && <p ref={aviso} role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
  </form>;
}
