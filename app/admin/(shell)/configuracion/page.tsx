import { modoLlaveStripe, secretoWebhookValido, type ModoLlave } from "@/lib/asistente/stripe-core";
import { stripeDisponible } from "@/lib/asistente/stripe";
import { marcasFunciones, REQUISITOS } from "@/lib/asistente/disponibilidad";
import { FUNCIONES } from "@/lib/asistente/planes";
import Funciones from "./Funciones";

/**
 * Configuración: qué integraciones tienen sus llaves en Vercel. Nunca muestra valores, solo si existen.
 * (Las tarifas por hora y el template legal del flujo viejo de propuestas se quitaron en dic-2026: el
 * cotizador actual usa TERMINOS_DEFAULT y precios por cotización. Sus tablas se conservan como historial.)
 */
const hay = (...vars: string[]) => vars.every((v) => Boolean(process.env[v]));

const NOTA_STRIPE: Record<ModoLlave, string> = {
  real: "Clave real (cobra de verdad)",
  prueba: "Es la clave de prueba: en producción no se ofrece. Pega la que empieza con sk_live_",
  no_valida: "No es una clave secreta: debe empezar con sk_live_",
  falta: "Falta STRIPE_SECRET_KEY",
};
const modoStripe = modoLlaveStripe(process.env.STRIPE_SECRET_KEY);
const webhookStripe = secretoWebhookValido(process.env.STRIPE_WEBHOOK_SECRET);

const GRUPOS: Array<{ titulo: string; items: Array<[string, boolean, string?]> }> = [
  { titulo: "Base", items: [
    ["Supabase (service role)", hay("SUPABASE_SERVICE_ROLE_KEY")],
    ["Sesión de admin", hay("ADMIN_EMAIL", "ADMIN_PASSWORD", "ADMIN_JWT_SECRET")],
  ] },
  { titulo: "IA", items: [
    ["Anthropic (Claude)", hay("ANTHROPIC_API_KEY"), "Agentes, cotizador, Nasus IA"],
    ["OpenAI", hay("OPENAI_API_KEY"), "Voz en vivo y notas de voz"],
    ["ElevenLabs", hay("ELEVENLABS_API_KEY"), "Voz de respaldo"],
    ["Groq", hay("GROQ_API_KEY"), "Apagado salvo LLM_PREFER_GROQ"],
  ] },
  { titulo: "Mensajes", items: [
    ["WhatsApp Cloud API (1602)", hay("WHATSAPP_ACCESS_TOKEN")],
    ["Resend (correos)", hay("RESEND_API_KEY")],
    ["Gmail (cotizaciones)", hay("GMAIL_CLIENT_ID", "GMAIL_CLIENT_SECRET", "GMAIL_REFRESH_TOKEN", "GMAIL_SENDER_EMAIL")],
  ] },
  { titulo: "Anuncios y medición", items: [
    ["Meta Ads (sincronización)", hay("META_ADS_ACCESS_TOKEN", "META_ADS_ACCOUNT_ID")],
    ["Google Ads (sincronización)", hay("GOOGLE_ADS_DEVELOPER_TOKEN")],
    ["Pixel de Meta", hay("NEXT_PUBLIC_META_PIXEL_ID")],
    ["Pixel de TikTok", hay("NEXT_PUBLIC_TIKTOK_PIXEL_ID")],
  ] },
  { titulo: "Cobros y Nasus Assistant", items: [
    ["Mercado Pago", hay("MERCADOPAGO_ACCESS_TOKEN")],
    ["PayPal", hay("PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID")],
    ["Stripe · clave", modoStripe === "real", NOTA_STRIPE[modoStripe]],
    ["Stripe · webhook", webhookStripe, webhookStripe ? undefined : hay("STRIPE_WEBHOOK_SECRET") ? "El valor debe empezar con whsec_" : "Falta STRIPE_WEBHOOK_SECRET"],
    ["Stripe en la página de pago", stripeDisponible(), stripeDisponible() ? "La gente ya lo ve al elegir plan" : "Todavía no aparece como opción"],
    ["Nasus Assistant activo", process.env.ASISTENTE_ACTIVO === "true"],
  ] },
];

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const marcas = await marcasFunciones();
  const filas = FUNCIONES.map((id) => { const r = REQUISITOS[id], faltan = r.faltan(); return { id, nombre: r.nombre, faltan: r.lista() ? [] : faltan.length ? faltan : ["Revisa el valor de sus variables"], afuera: r.afuera, prueba: r.prueba, probada: marcas[id] ?? null }; });
  return <div className="mx-auto max-w-4xl p-6 lg:p-8">
    <p className="text-[10px] tracking-[.18em] text-[#8c6a3b]">SISTEMA</p>
    <h1 className="mb-6 text-2xl font-semibold">Configuración</h1>
    <div className="space-y-5">
      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">Lo que dice «Pronto» en los planes</h2>
        <Funciones filas={filas} />
      </section>
      {GRUPOS.map((g) => <section key={g.titulo}>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">{g.titulo}</h2>
        <div className="divide-y rounded-xl border bg-white">
          {g.items.map(([nombre, ok, nota]) => <div key={nombre} className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
            <span>{nombre}{nota && <span className="ml-2 text-xs text-zinc-400">{nota}</span>}</span>
            <span className={ok ? "text-emerald-700" : "text-amber-800"}>{ok ? "Configurado" : "Pendiente"}</span>
          </div>)}
        </div>
      </section>)}
    </div>
    <p className="mt-6 text-xs text-zinc-500">Las llaves viven en Vercel; aquí solo se ve si existen y si la de Stripe es real o de prueba, nunca su valor.</p>
  </div>;
}
