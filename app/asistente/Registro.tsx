"use client";

import { useState } from "react";
import { CONSENT_TEXT } from "@/lib/crm/consent-text";
import { DETALLE_PLANES_PATH, PLANES, mxn, PRECIO_PRO, PRECIO_PROMAX, type PlanId } from "@/lib/asistente/planes";

const WA = "https://wa.me/523329621602?text=demo%20inventario";
type Fase = { t: "plan" } | { t: "form" } | { t: "listo"; pago: string | null; tarjeta: boolean; yaRegistrado: boolean; plan: PlanId; aviso: string | null } | { t: "tarjeta_ok" };
const campo = "w-full rounded-lg border border-[#0d0d14]/25 bg-white px-3 py-3 text-base focus:border-[#007f89] focus:outline-none";
const etiqueta = "mb-1 block text-xs uppercase tracking-widest text-[#94702f]";

/** Registro: 1) elige plan (resumen corto + 5 días de prueba), 2) datos y privacidad, 3) tarjeta (solo Básica) y WhatsApp. */
export default function Registro({ onCerrar, conTarjeta, precioBasica, tarjetaOk }: { onCerrar: () => void; conTarjeta: boolean; precioBasica: number; tarjetaOk: boolean }) {
  const [plan, setPlan] = useState<PlanId>("basica");
  const [numero, setNumero] = useState("");
  const [correo, setCorreo] = useState("");
  const [negocio, setNegocio] = useState("");
  const [sitio, setSitio] = useState("");
  const [marketing, setMarketing] = useState(false);
  const [acepto, setAcepto] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [fase, setFase] = useState<Fase>(tarjetaOk ? { t: "tarjeta_ok" } : { t: "plan" });
  const precios: Record<PlanId, number> = { basica: precioBasica, pro: PRECIO_PRO, promax: PRECIO_PROMAX };
  const pideTarjeta = conTarjeta && plan === "basica";
  const elegido = PLANES.find((p) => p.id === plan)!;

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setError("");
    setEnviando(true);
    // Atribución: UTMs del enlace y origen. Sin cookies ni datos personales.
    const q = new URLSearchParams(window.location.search);
    const atribucion: Record<string, string> = {};
    for (const k of ["source", "medium", "campaign", "content", "term"]) { const v = q.get(`utm_${k}`); if (v) atribucion[k] = v.slice(0, 120); }
    if (document.referrer) atribucion.referrer = document.referrer;
    try {
      const res = await fetch("/api/asistente/registro", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ numero, acepto, correo, atribucion, negocio, sitio, marketing, plan }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) setFase({ t: "listo", pago: data.pago ?? null, tarjeta: !!data.tarjeta, yaRegistrado: !!data.yaRegistrado, plan, aviso: typeof data.aviso === "string" ? data.aviso : null });
      else if (data.error === "negocio_invalido") setError("Escribe el nombre de tu negocio.");
      else if (data.error === "correo_invalido") setError("Revisa tu correo: lo pide Mercado Pago para tu tarjeta.");
      else if (data.error === "numero_invalido") setError("Revisa tu número: 10 dígitos, con lada.");
      else if (res.status === 429) setError("Demasiados intentos. Prueba más tarde.");
      else setError("No pudimos registrarte ahora. Inténtalo de nuevo.");
    } catch {
      setError("Se cortó la conexión. Inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  const titulo = fase.t === "plan" ? "Elige tu plan" : fase.t === "form" ? "Registra tu WhatsApp" : fase.t === "tarjeta_ok" ? "Tarjeta lista" : "Tu prueba está lista";

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center overflow-y-auto bg-[#0d0d14]/70 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="Registro">
      <div className={`asi-in w-full ${fase.t === "plan" ? "max-w-3xl" : "max-w-md"} max-h-[96dvh] overflow-y-auto rounded-2xl bg-[#f6f3ec] p-5 text-[#0d0d14] shadow-[6px_6px_0_#c4a882]`}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="text-2xl leading-none text-zinc-500">×</button>
        </div>

        {fase.t === "plan" && (
          <div className="space-y-3 text-sm">
            <p className="text-zinc-600">Los tres incluyen <b>5 días de prueba</b>. Cancelas cuando quieras.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {PLANES.map((p) => (
                <button key={p.id} type="button" onClick={() => setPlan(p.id)} aria-pressed={plan === p.id}
                  className={`rounded-xl border p-4 text-left transition ${plan === p.id ? "border-[#0d0d14] bg-white shadow-[3px_3px_0_#c4a882]" : "border-[#0d0d14]/20 bg-white/60 hover:border-[#0d0d14]/50"}`}>
                  <p className="font-[family-name:var(--font-display)] text-lg font-bold">{p.nombre}</p>
                  <p className="mt-1 font-semibold">{mxn(precios[p.id])}<span className="text-xs font-normal text-zinc-500"> al mes</span></p>
                  <p className="mt-1 text-[11px] text-zinc-500">{p.para}</p>
                  <ul className="mt-2 space-y-1 text-xs text-zinc-700">{p.resumen.map((r) => <li key={r}>✓ {r}</li>)}</ul>
                </button>
              ))}
            </div>
            <p className="text-xs text-zinc-500">Pro y Pro Max son para empresa mediana: los configuramos contigo y tienen soporte 24/7. Precios en MXN, IVA incluido.{" "}
              <a href={DETALLE_PLANES_PATH} target="_blank" rel="noopener" className="underline">¿Quieres saber más? Ver detalle completo</a></p>
            <button type="button" onClick={() => setFase({ t: "form" })} className="w-full rounded-lg bg-[#0d0d14] px-4 py-3 font-semibold text-[#f6f3ec]">Empezar 5 días gratis con {elegido.nombre}</button>
          </div>
        )}

        {fase.t === "form" && (
          <form onSubmit={registrar} className="space-y-3 text-sm">
            <p className="text-zinc-600">Plan <b>{elegido.nombre}</b> · 5 días gratis. {pideTarjeta ? `Después ${mxn(precioBasica)} al mes; cancelas escribiendo CANCELAR MEMBRESÍA.` : elegido.conEquipo ? "Te contactamos durante tu prueba para configurarlo contigo." : "Hasta 50 movimientos."}{" "}
              <button type="button" onClick={() => setFase({ t: "plan" })} className="underline">Cambiar plan</button></p>
            <label className="block"><span className={etiqueta}>Nombre de tu negocio</span>
              <input value={negocio} onChange={(e) => setNegocio(e.target.value)} autoComplete="organization" placeholder="Distribuidora López" maxLength={120} className={campo} /></label>
            <label className="block"><span className={etiqueta}>Página web <span className="normal-case tracking-normal text-zinc-500">(opcional, le damos una revisada)</span></span>
              <input value={sitio} onChange={(e) => setSitio(e.target.value)} inputMode="url" autoComplete="url" placeholder="tunegocio.com" maxLength={200} className={campo} /></label>
            <label className="block"><span className={etiqueta}>Tu WhatsApp</span>
              <input value={numero} onChange={(e) => setNumero(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="33 1234 5678" maxLength={20} className={campo} /></label>
            {pideTarjeta && (
              <label className="block"><span className={etiqueta}>Tu correo (para tu tarjeta)</span>
                <input value={correo} onChange={(e) => setCorreo(e.target.value)} type="email" inputMode="email" autoComplete="email" placeholder="tu@correo.com" maxLength={120} className={campo} />
                <span className="mt-1 block text-[11px] text-zinc-500">Solo lo ve Mercado Pago; nosotros no lo guardamos.</span></label>
            )}
            <label className="flex items-start gap-2 text-xs text-zinc-600">
              <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#007f89]" />
              <span>Acepto el <a href="/privacidad#asistente" target="_blank" rel="noopener" className="underline">aviso de privacidad</a>: Nasus usará mi número y lo que registre solo para operar mi prueba y mi inventario.</span></label>
            <label className="flex items-start gap-2 text-xs text-zinc-600">
              <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#007f89]" />
              <span>{CONSENT_TEXT.whatsapp} <span className="text-zinc-400">(opcional)</span></span></label>
            {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
            <button disabled={!acepto || negocio.trim().length < 2 || numero.replace(/\D/g, "").length < 10 || (pideTarjeta && !correo.includes("@")) || enviando} className="w-full rounded-lg bg-[#0d0d14] px-4 py-3 font-semibold text-[#f6f3ec] disabled:opacity-40">{enviando ? "Registrando…" : pideTarjeta ? "Continuar a mi tarjeta" : "Registrar y empezar"}</button>
          </form>
        )}

        {fase.t === "tarjeta_ok" && (
          <div className="space-y-3 text-sm">
            <p className="text-zinc-600">Listo: tu tarjeta quedó registrada y hoy no se cobra nada. Ahora abre WhatsApp y cuéntale a tu asistente de qué es tu negocio.</p>
            <a href={WA} className="block rounded-lg bg-[#0d0d14] px-4 py-3 text-center font-semibold text-[#f6f3ec]">Abrir WhatsApp y empezar</a>
          </div>
        )}

        {fase.t === "listo" && (
          <div className="space-y-3 text-sm">
            <p className="text-zinc-600">{fase.aviso ? fase.aviso
              : fase.tarjeta ? `Un paso más: registra tu tarjeta en Mercado Pago. Hoy no se cobra nada; ${mxn(precioBasica)} al mes después de 5 días, y cancelas cuando quieras.`
              : fase.plan !== "basica" ? "Número registrado. Empiezas tu prueba de 5 días y nuestro equipo te contacta para configurar tu plan contigo."
              : "Número registrado. Tienes 5 días de prueba."}</p>
            {fase.tarjeta && fase.pago ? (
              <a href={fase.pago} className="block rounded-lg bg-[#c4a882] px-4 py-3 text-center font-semibold text-[#0d0d14]">Agregar tarjeta (hoy $0)</a>
            ) : fase.yaRegistrado ? (
              <a href={DETALLE_PLANES_PATH} className="block rounded-lg bg-[#c4a882] px-4 py-3 text-center font-semibold text-[#0d0d14]">¿Quieres saber más de los planes?</a>
            ) : (
              <>
                {fase.pago && <a href={fase.pago} className="block rounded-lg bg-[#c4a882] px-4 py-3 text-center font-semibold text-[#0d0d14]">1 · Activar membresía</a>}
                <a href={WA} className="block rounded-lg bg-[#0d0d14] px-4 py-3 text-center font-semibold text-[#f6f3ec]">{fase.pago ? "2 · " : ""}Abrir WhatsApp y empezar</a>
              </>
            )}
            {!fase.yaRegistrado && <a href={DETALLE_PLANES_PATH} target="_blank" rel="noopener" className="block text-center text-xs text-zinc-500 underline">¿Quieres saber más de los planes?</a>}
          </div>
        )}
      </div>
    </div>
  );
}
