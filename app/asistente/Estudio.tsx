"use client";

import { useState, type FormEvent } from "react";
import { trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import { CONSENT_TEXT } from "@/lib/crm/consent-text";
import { trackMeta } from "@/lib/meta/pixel";
import { numeroValido, type Telefono } from "@/lib/asistente/telefono-campo";
import CampoWhatsapp from "./_ui/CampoWhatsapp";

const campo = "w-full rounded-lg border border-[#0d0d14]/25 bg-white px-3 py-3 text-base text-[#0d0d14] focus:border-[#007f89] focus:outline-none";
const etiqueta = "mb-1 block text-xs font-semibold text-zinc-700";
const casilla = "mt-0.5 h-4 w-4 shrink-0 accent-[#007f89]";

/** El estudio completo por correo. El resultado ya está en pantalla: dejar los datos nunca es obligatorio para verlo. */
export default function Estudio({ codigo, onListo }: { codigo: string; onListo: (c: { tel: Telefono; correo: string }) => void }) {
  const [tel, setTel] = useState<Telefono>({ lada: "52", digitos: "" });
  const [correo, setCorreo] = useState("");
  const [acepto, setAcepto] = useState(false);
  const [porCorreo, setPorCorreo] = useState(false);
  const [porWhatsapp, setPorWhatsapp] = useState(false);
  const [estado, setEstado] = useState<"" | "enviando" | "enviado" | "guardado">("");
  const [error, setError] = useState("");

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!numeroValido(tel)) return setError("Revisa tu número de WhatsApp.");
    if (!acepto) return setError("Falta aceptar el aviso de privacidad.");
    setError(""); setEstado("enviando");
    const q = new URLSearchParams(window.location.search), atribucion: Record<string, string> = {};
    for (const k of ["source", "medium", "campaign", "content", "term"]) { const v = q.get(`utm_${k}`); if (v) atribucion[k] = v.slice(0, 120); }
    if (document.referrer) atribucion.referrer = document.referrer;
    try {
      const res = await fetch("/api/simulador/resultados", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ codigo, numero: `+${tel.lada}${tel.digitos}`, correo: correo.trim(), acepto, novedadesCorreo: porCorreo, novedadesWhatsapp: porWhatsapp, atribucion }) });
      const j = await res.json().catch(() => ({})) as { enviado?: boolean; mensaje?: string };
      if (!res.ok) { setEstado(""); return setError(j.mensaje ?? "No se pudo mandar. Intenta otra vez."); }
      trackAsistentePaso("estudio_pedido"); trackMeta("Lead", { content_name: "asistente_estudio" });
      setEstado(j.enviado ? "enviado" : "guardado"); onListo({ tel, correo: correo.trim() });
    } catch { setEstado(""); setError("Se cortó la conexión. Intenta otra vez."); }
  }

  if (estado === "enviado" || estado === "guardado") return <section role="status" className="sim-sube rounded-2xl border border-[#00f2ff]/40 bg-[#00f2ff]/[.06] p-5">
    <p className="font-[family-name:var(--font-display)] text-lg font-bold">{estado === "enviado" ? "Tu estudio va en camino." : "Guardé tus datos, pero el correo no salió."}</p>
    <p className="mt-1 text-sm text-zinc-300">{estado === "enviado" ? <>Llega a <b className="text-[#f6f3ec]">{correo.trim()}</b> en un momento. Si no lo ves, busca en no deseados.</> : "Tu resultado sigue en esta pantalla y puedes seguir en WhatsApp."}</p>
  </section>;

  return <form onSubmit={enviar} className="rounded-2xl bg-[#f6f3ec] p-5 text-[#0d0d14] shadow-[6px_6px_0_#c4a882] sm:p-6">
    <h2 className="font-[family-name:var(--font-display)] text-xl font-bold leading-tight sm:text-2xl">¿Te mando el estudio completo?</h2>
    <p className="mt-1 text-sm text-zinc-700">Grupo por grupo, con el margen de error, más opiniones y qué hacer con ellas.</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <CampoWhatsapp valor={tel} onCambiar={setTel} etiqueta={etiqueta} campo={campo} />
      <label className="block"><span className={etiqueta}>Tu correo</span>
        <input value={correo} onChange={(e) => setCorreo(e.target.value)} type="email" required inputMode="email" autoComplete="email" maxLength={120} placeholder="tu@correo.com" className={campo} /></label>
    </div>
    <div className="mt-3 space-y-2 text-xs text-zinc-700">
      <label className="flex items-start gap-2"><input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className={casilla} /><span>Acepto el <a href="/privacidad#simulador" target="_blank" rel="noopener" className="underline">aviso de privacidad</a>: Nasus usa mis datos para mandarme el estudio y darle seguimiento.</span></label>
      <label className="flex items-start gap-2"><input type="checkbox" checked={porCorreo} onChange={(e) => setPorCorreo(e.target.checked)} className={casilla} /><span>{CONSENT_TEXT.email} (opcional)</span></label>
      <label className="flex items-start gap-2"><input type="checkbox" checked={porWhatsapp} onChange={(e) => setPorWhatsapp(e.target.checked)} className={casilla} /><span>{CONSENT_TEXT.whatsapp} (opcional)</span></label>
    </div>
    {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    <button disabled={estado === "enviando"} className="mi-cta mi-press mt-4 w-full rounded-xl bg-[#0d0d14] px-6 py-3.5 font-bold text-[#f6f3ec] disabled:opacity-50 sm:w-auto [--mi-brillo:rgba(0,242,255,.35)]">{estado === "enviando" ? "Mandando…" : "Mandarme el estudio"}</button>
  </form>;
}
