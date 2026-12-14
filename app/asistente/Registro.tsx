"use client";

import { useState } from "react";
import { CONSENT_TEXT } from "@/lib/crm/consent-text";
import BarraLanzamiento from "./BarraLanzamiento";
import { DETALLE_PLANES_PATH, PLANES, PRONTO, mxn, PRECIO_PRO, PRECIO_PROMAX, PRECIO_LISTA, descuentoLanzamiento, type PlanId } from "@/lib/asistente/planes";
import { useTip } from "./tips";
import { reportGoogleAdsRegistroConversion } from "@/lib/google-ads/conversions";
import { trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import { datosTikTok, trackTikTok } from "@/lib/tiktok/pixel";
import { trackMeta } from "@/lib/meta/pixel";

import { WA_ASISTENTE_VISIBLE as WA_NUMERO, enlaceWhatsappAlta, type Giro } from "@/lib/asistente/giro";
/** Marca de «ya se registró y se fue a Mercado Pago»: si vuelve (o se sale de ahí), la página le dice que ya quedó. */
export const MARCA_REGISTRO = "nasus_asistente_registrado";
type Fase =
  | { t: "plan" } | { t: "form" } | { t: "pago" }
  | { t: "listo"; plan: PlanId; aviso: string | null; yaRegistrado: boolean; pago: string | null }
  | { t: "tarjeta_ok" };
const campo = "w-full rounded-lg border border-[#0d0d14]/25 bg-white px-3 py-3 text-base focus:border-[#007f89] focus:outline-none";
const etiqueta = "mb-1 block text-xs uppercase tracking-widest text-[#94702f]";
const boton = "w-full rounded-lg bg-[#0d0d14] px-4 py-3 text-center font-semibold text-[#f6f3ec] disabled:opacity-40";

/** Lada + bandera. México primero; el resto, los países donde más se usa WhatsApp para vender. */
const LADAS: Array<[string, string, string]> = [
  ["52", "🇲🇽", "México"], ["1", "🇺🇸", "EE. UU. / Canadá"], ["57", "🇨🇴", "Colombia"], ["502", "🇬🇹", "Guatemala"], ["503", "🇸🇻", "El Salvador"],
  ["504", "🇭🇳", "Honduras"], ["505", "🇳🇮", "Nicaragua"], ["506", "🇨🇷", "Costa Rica"], ["507", "🇵🇦", "Panamá"], ["51", "🇵🇪", "Perú"],
  ["56", "🇨🇱", "Chile"], ["54", "🇦🇷", "Argentina"], ["593", "🇪🇨", "Ecuador"], ["58", "🇻🇪", "Venezuela"], ["591", "🇧🇴", "Bolivia"],
  ["595", "🇵🇾", "Paraguay"], ["598", "🇺🇾", "Uruguay"], ["34", "🇪🇸", "España"],
];

/** Solo dígitos; si pegan el número con la lada incluida, se la quitamos. */
function limpiarNumero(valor: string, lada: string): string {
  let d = valor.replace(/\D/g, "");
  if (lada === "52" && d.length > 10) d = d.replace(/^521?(?=\d{10}$)/, "");
  else if (d.length > 10 && d.startsWith(lada)) d = d.slice(lada.length);
  return d.slice(0, lada === "52" ? 10 : 12);
}
/** Se acomoda solo: 33 1234 5678 en Guadalajara, CDMX y Monterrey; 222 123 4567 en el resto. */
function formatearNumero(d: string, lada: string): string {
  const grupos = lada === "52" && /^(33|55|81)/.test(d) ? [2, 4, 4] : d.length <= 10 ? [3, 3, 4] : [3, 3, 3, 3];
  const out: string[] = [];
  let i = 0;
  for (const g of grupos) { if (i >= d.length) break; out.push(d.slice(i, i + g)); i += g; }
  if (i < d.length) out.push(d.slice(i));
  return out.join(" ");
}
const numeroValido = (d: string, lada: string) => (lada === "52" ? d.length === 10 : d.length >= 7 && d.length <= 12);

/** Registro: 1) plan, 2) datos, 3) directo a Mercado Pago (Básica) o listo (Pro / Pro Max). El botón de avanzar siempre se ve. */
export type Metodo = "mercadopago" | "paypal" | "stripe";
const NOMBRE_METODO: Record<Metodo, string> = { mercadopago: "Mercado Pago", paypal: "PayPal", stripe: "Stripe" };
export default function Registro({ onCerrar, metodos, precioBasica, tarjetaOk, giro, planInicial = null }: { onCerrar: () => void; metodos: Record<PlanId, Metodo[]>; precioBasica: number; tarjetaOk: boolean; giro: Giro | null; planInicial?: PlanId | null }) {
  const WA = enlaceWhatsappAlta(giro);
  const [plan, setPlan] = useState<PlanId>(planInicial ?? "basica");
  const [lada, setLada] = useState("52");
  const [digitos, setDigitos] = useState("");
  const [correo, setCorreo] = useState("");
  const [negocio, setNegocio] = useState("");
  const [marketing, setMarketing] = useState(false);
  const [acepto, setAcepto] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [fase, setFase] = useState<Fase>(tarjetaOk ? { t: "tarjeta_ok" } : planInicial ? { t: "form" } : { t: "plan" });
  const tip = useTip(4000);
  const precios: Record<PlanId, number> = { basica: precioBasica, pro: PRECIO_PRO, promax: PRECIO_PROMAX };
  const [metodo, setMetodo] = useState<Metodo | null>(null);
  const disponibles = metodos[plan] ?? [];
  const pagoCon: Metodo | null = metodo && disponibles.includes(metodo) ? metodo : disponibles[0] ?? null;
  const pideTarjeta = pagoCon !== null;
  const elegido = PLANES.find((p) => p.id === plan)!;
  const correoOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo.trim());
  const listoParaEnviar = acepto && numeroValido(digitos, lada) && (pagoCon !== "mercadopago" || correoOk) && !enviando;

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    if (!listoParaEnviar) return;
    setError("");
    setEnviando(true);
    // Atribución: UTMs del enlace y origen. Sin cookies ni datos personales.
    const q = new URLSearchParams(window.location.search);
    const atribucion: Record<string, string> = {};
    for (const k of ["source", "medium", "campaign", "content", "term"]) { const v = q.get(`utm_${k}`); if (v) atribucion[k] = v.slice(0, 120); }
    if (document.referrer) atribucion.referrer = document.referrer;
    const tt = datosTikTok(); // mismo event_id para el pixel y la Events API
    try {
      const res = await fetch("/api/asistente/registro", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ numero: `+${lada}${digitos}`, acepto, correo: correo.trim(), atribucion, negocio, marketing, plan, giro, tt, proveedor: pagoCon }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        trackAsistentePaso("registrado", { plan, tarjeta: data.tarjeta ? "si" : "no" });
        if (!data.yaRegistrado) trackMeta("Lead", { content_name: `asistente_${plan}` });
        if (!data.yaRegistrado) trackTikTok("CompleteRegistration", { content_name: `asistente_${plan}` }, tt.eventId);
        // Con método de pago: directo a Mercado Pago o PayPal. Si se sale de ahí, su registro y su prueba ya quedaron guardados.
        if (data.tarjeta && typeof data.pago === "string") {
          try { sessionStorage.setItem(MARCA_REGISTRO, giro ?? "1"); } catch { /* sin almacenamiento: al volver verá el inicio */ }
          setFase({ t: "pago" });
          const destino = data.pago;
          // La conversión sale antes de irse a pagar (sin datos personales; con respaldo de 500 ms).
          reportGoogleAdsRegistroConversion(() => window.location.assign(destino));
          return;
        }
        reportGoogleAdsRegistroConversion();
        setFase({ t: "listo", plan, aviso: typeof data.aviso === "string" ? data.aviso : null, yaRegistrado: !!data.yaRegistrado, pago: typeof data.pago === "string" ? data.pago : null });
      } else {
        trackAsistentePaso("registro_error", { error: typeof data.error === "string" ? data.error.slice(0, 40) : String(res.status) });
        if (data.error === "correo_invalido") setError("Revisa tu correo: lo pide Mercado Pago. Con PayPal no hace falta.");
        else if (data.error === "numero_invalido") setError("Revisa tu número de WhatsApp.");
        else if (res.status === 429) setError("Demasiados intentos. Prueba más tarde.");
        else setError("No pudimos registrarte ahora. Inténtalo de nuevo.");
      }
    } catch {
      trackAsistentePaso("registro_error", { error: "red" });
      setError("Se cortó la conexión. Inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  const titulo = { plan: "Elige tu plan", form: "Tus datos", pago: `Abriendo ${NOMBRE_METODO[pagoCon ?? "mercadopago"]}…`, listo: "¡Muy bien, activaste tu prueba!", tarjeta_ok: "¡Gracias por suscribirte!" }[fase.t];
  const activada = fase.t === "tarjeta_ok" || (fase.t === "listo" && !fase.aviso);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0d0d14]/70 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="Registro">
      <div className={`asi-in flex max-h-[96dvh] w-full flex-col overflow-hidden rounded-2xl bg-[#f6f3ec] text-[#0d0d14] shadow-[6px_6px_0_#c4a882] ${fase.t === "plan" ? "max-w-3xl" : "max-w-md"}`}>
        <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold">{fase.t === "listo" && fase.aviso ? "Tu registro" : titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="text-2xl leading-none text-zinc-500">×</button>
        </div>
        <p key={tip} className="asi-in shrink-0 px-5 pt-1 text-[11px] text-[#007f89]">⚡ {tip}</p>

        {fase.t === "plan" && (
          <>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-3 text-sm">
              <BarraLanzamiento compacta />
              <p className="text-zinc-600">Los tres incluyen <b>5 días de prueba</b>. Cancelas cuando quieras.</p>
              <div className="grid gap-2 sm:grid-cols-3 sm:gap-3">
                {PLANES.map((p) => (
                  <button key={p.id} type="button" onClick={() => setPlan(p.id)} aria-pressed={plan === p.id}
                    className={`rounded-xl border p-3 text-left transition sm:p-4 ${plan === p.id ? "border-[#0d0d14] bg-white shadow-[3px_3px_0_#c4a882]" : "border-[#0d0d14]/20 bg-white/60 hover:border-[#0d0d14]/50"}`}>
                    <p className="flex items-baseline justify-between gap-2"><span className="font-[family-name:var(--font-display)] text-lg font-bold">{p.nombre}</span>
                      <span className="text-right"><span className="font-bold">{mxn(precios[p.id])}</span><span className="text-xs font-normal text-zinc-500"> al mes</span></span></p>
                    {descuentoLanzamiento(p.id, precios[p.id]) > 0 && <p className="mt-1 flex items-center gap-2 text-[11px]">
                      <span className="rounded bg-[#c4a882] px-1.5 py-0.5 font-bold text-[#0d0d14]">−{descuentoLanzamiento(p.id, precios[p.id])}%</span>
                      <span className="text-zinc-400 line-through decoration-[#c4a882] decoration-2">{mxn(PRECIO_LISTA[p.id])}</span></p>}
                    <p className="mt-1 text-[11px] text-zinc-500">{p.para}</p>
                    <ul className="mt-2 space-y-1 text-xs text-zinc-700">{p.resumen.map((r) => r.startsWith(PRONTO) ? <li key={r} className="text-zinc-500">○ {r}</li> : <li key={r}>✓ {r}</li>)}</ul>
                  </button>
                ))}
              </div>
              <p className="text-xs text-zinc-500">Pro y Pro Max son para empresa mediana: los configuramos contigo y tienen soporte 24/7. Precios en MXN, IVA incluido.{" "}
                <a href={DETALLE_PLANES_PATH} target="_blank" rel="noopener" className="underline">¿Quieres saber más?</a></p>
            </div>
            <div className="shrink-0 border-t border-[#0d0d14]/10 px-5 py-4">
              <button type="button" onClick={() => { trackAsistentePaso("plan", { plan }); setFase({ t: "form" }); }} className={boton}>Siguiente: 5 días gratis con {elegido.nombre}</button>
            </div>
          </>
        )}

        {fase.t === "form" && (
          <form onSubmit={registrar} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-3 text-sm">
              <p className="text-zinc-600">Plan <b>{elegido.nombre}</b> · 5 días gratis. {pideTarjeta ? `Después ${mxn(precios[plan])} al mes; cancelas cuando quieras.` : elegido.conEquipo ? "Te contactamos durante tu prueba para configurarlo contigo." : "Hasta 50 movimientos."}{" "}
                <button type="button" onClick={() => setFase({ t: "plan" })} className="underline">Cambiar</button></p>
              <div><span className={etiqueta}>Tu WhatsApp</span>
                <div className="flex gap-2">
                  <select value={lada} onChange={(e) => { setLada(e.target.value); setDigitos((d) => limpiarNumero(d, e.target.value)); }} aria-label="Lada del país" className="w-[6.5rem] shrink-0 rounded-lg border border-[#0d0d14]/25 bg-white px-2 py-3 text-base focus:border-[#007f89] focus:outline-none">
                    {LADAS.map(([c, f, n]) => <option key={`${c}-${n}`} value={c}>{f} +{c}</option>)}
                  </select>
                  <input value={formatearNumero(digitos, lada)} onChange={(e) => setDigitos(limpiarNumero(e.target.value, lada))} inputMode="tel" autoComplete="tel-national" placeholder={lada === "52" ? "33 1234 5678" : "Tu número"} aria-label="Número de WhatsApp" className={`${campo} min-w-0 flex-1`} />
                </div></div>
              {disponibles.length > 1 && (
                <div><span className={etiqueta}>Cómo quieres pagar</span>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Método de pago">
                    {disponibles.map((m) => <button key={m} type="button" role="radio" aria-checked={pagoCon === m} onClick={() => setMetodo(m)}
                      className={`rounded-lg border px-3 py-2 text-sm font-semibold ${pagoCon === m ? "border-[#0d0d14] bg-white shadow-[2px_2px_0_#c4a882]" : "border-[#0d0d14]/20 bg-white/60"}`}>{m === "mercadopago" ? "Tarjeta (Mercado Pago)" : m === "stripe" ? "Tarjeta o Link (Stripe)" : "PayPal"}</button>)}
                  </div></div>
              )}
              <label className="block"><span className={etiqueta}>Tu correo{pagoCon !== "mercadopago" ? " (opcional)" : ""}</span>
                <input value={correo} onChange={(e) => setCorreo(e.target.value)} type="email" inputMode="email" autoComplete="email" placeholder="tu@correo.com" maxLength={120} className={campo} />
                <span className="mt-1 block text-[11px] text-zinc-500">Te mandamos ahí lo que incluye tu plan y el botón para abrir WhatsApp.</span></label>
              <label className="block"><span className={etiqueta}>Tu negocio</span>
                <input value={negocio} onChange={(e) => setNegocio(e.target.value)} autoComplete="organization" placeholder="Distribuidora López" maxLength={120} className={campo} /></label>
              <label className="flex items-start gap-2 text-xs text-zinc-600">
                <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#007f89]" />
                <span>Acepto el <a href="/privacidad#asistente" target="_blank" rel="noopener" className="underline">aviso de privacidad</a>: Nasus usará mi número y lo que registre para operar mi prueba.</span></label>
              <label className="flex items-start gap-2 text-xs text-zinc-600">
                <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#007f89]" />
                <span>{CONSENT_TEXT.whatsapp}</span></label>
              {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
            </div>
            <div className="shrink-0 border-t border-[#0d0d14]/10 px-5 py-4">
              <button disabled={!listoParaEnviar} className={boton}>{enviando ? "Un momento…" : pideTarjeta ? "Empezar mi prueba (hoy $0)" : "Empezar mi prueba"}</button>
              {pideTarjeta && <p className="mt-2 text-center text-[11px] text-zinc-500">Te llevamos a {NOMBRE_METODO[pagoCon!]} para registrar tu pago. Hoy no se cobra nada.</p>}
            </div>
          </form>
        )}

        {fase.t === "pago" && <p className="px-5 py-6 text-sm text-zinc-600">Te estamos llevando a {NOMBRE_METODO[pagoCon ?? "mercadopago"]} para registrar tu pago. Hoy no se cobra nada.</p>}

        {(fase.t === "listo" || fase.t === "tarjeta_ok") && (
          <div className="space-y-3 px-5 pb-5 pt-3 text-sm">
            {fase.t === "listo" && fase.aviso ? <p className="text-zinc-600">{fase.aviso}</p> : (
              <>
                {fase.t === "tarjeta_ok" && <p className="rounded-xl bg-[#00f2ff]/25 px-4 py-3 text-zinc-800">🎉 <b>¡Muchas gracias por suscribirte a Nasus Assistant!</b> Tu suscripción quedó registrada. Tus 5 días gratis ya empezaron; hasta entonces no se cobra nada y cancelas cuando quieras. En cuanto se confirme te lo avisamos por WhatsApp.</p>}
                <p className="text-zinc-600">Escríbele a tu asistente por WhatsApp y te da todos los detalles para empezar.{fase.t === "listo" && fase.plan !== "basica" ? " Nuestro equipo te contacta durante la prueba para configurar tu plan contigo." : ""}</p>
                <div className="rounded-xl border border-[#0d0d14]/15 bg-white px-4 py-3 text-center">
                  <p className="text-[11px] uppercase tracking-widest text-[#94702f]">WhatsApp de tu asistente</p>
                  <a href={WA} data-cta-location="asistente_registro" className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-wide">{WA_NUMERO}</a>
                  <p className="mt-1 text-[11px] text-zinc-500">Guárdalo como «Nasus Assistant». Se abre con el mensaje listo: solo dale enviar.</p>
                </div>
              </>
            )}
            {fase.t === "listo" && fase.pago ? (
              <a href={fase.pago} className={`block ${boton}`}>Registrar mi pago (hoy $0)</a>
            ) : (
              <a href={WA} data-cta-location="asistente_registro" className={activada ? "block w-full rounded-lg bg-[#25d366] px-4 py-3 text-center font-semibold text-[#0d0d14]" : `block ${boton}`}>Abrir WhatsApp</a>
            )}
            {fase.t === "listo" && fase.yaRegistrado && <a href={DETALLE_PLANES_PATH} className="block text-center text-xs text-zinc-500 underline">¿Quieres saber más de los planes?</a>}
          </div>
        )}
      </div>
    </div>
  );
}
