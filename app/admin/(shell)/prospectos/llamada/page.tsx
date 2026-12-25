import Link from "next/link";
import { configLlamadaIa } from "@/lib/telefono/llamada-ia";
import { botonClase } from "../../_ui/boton";
import Probar from "./Probar";

export const dynamic = "force-dynamic";

const QUE_ES: Record<string, string> = {
  OPENAI_API_KEY: "la llave de OpenAI que ya usa la voz del sitio",
  TWILIO_NUMERO: "el número que compraste en Twilio, con +52",
  TWILIO_MI_TELEFONO: "tu celular, el único al que marca esta prueba",
  TWILIO_SIP_DOMINIO: "el dominio del trunk, algo como nasus.pstn.twilio.com",
  TWILIO_SIP_USUARIO: "el usuario de la lista de credenciales del trunk",
  TWILIO_SIP_CLAVE: "la contraseña de esa lista (márcala como Sensitive)",
};

export default function LlamadaIaPage() {
  const { cfg, faltan } = configLlamadaIa();
  return <div className="mx-auto max-w-3xl p-4 sm:p-6 lg:p-8">
    <Link href="/admin/prospectos" className={botonClase("ghost")}>← Prospectos</Link>
    <h1 className="mt-3 text-2xl font-semibold text-zinc-950">Llamada con IA</h1>
    <p className="mb-6 max-w-2xl text-sm text-zinc-600">Prueba: solo te marca a ti. Contéstale como si fueras una empresa, interrúmpela y dile que no te interesa. Dura máximo 3 minutos y no se graba ni se guarda.</p>
    {cfg ? <Probar termina={cfg.hacia.slice(-4)} /> : <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <b>Falta configurar en Vercel (Production):</b>
      <ul className="mt-2 space-y-1.5">{faltan.map((k) => <li key={k} className="break-words"><code className="font-semibold">{k}</code>: {QUE_ES[k]}</li>)}</ul>
      <p className="mt-3">Al terminar, haz redeploy y vuelve aquí.</p>
    </section>}
  </div>;
}
