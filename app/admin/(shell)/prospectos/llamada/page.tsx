import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NO_SE_PUEDE } from "@/lib/prospectos/llamadas-core";
import { llamadasDe, motivoPrevio } from "@/lib/prospectos/llamadas";
import { leerProspecto, siguienteProspecto } from "@/lib/prospectos/store";
import { PLANTILLA_LLAMADA, estadoPlantilla, textoLlamada } from "@/lib/prospectos/seguimiento-core";
import { motivoFallo } from "@/lib/whatsapp/entrega";
import { listarPlantillas } from "@/lib/whatsapp/templates";
import { configLlamadaIa } from "@/lib/telefono/llamada-ia";
import { botonClase } from "../../_ui/boton";
import Acciones from "../Acciones";
import Probar from "./Probar";
import Pedir from "./Whatsapp";

export const dynamic = "force-dynamic";

const QUE_ES: Record<string, string> = {
  OPENAI_API_KEY: "la llave de OpenAI que ya usa la voz del sitio",
  TWILIO_NUMERO: "el número que compraste en Twilio, con +52",
  TWILIO_MI_TELEFONO: "tu celular, el único al que marca esta prueba",
  TWILIO_SIP_DOMINIO: "el dominio del trunk, algo como nasus.pstn.twilio.com",
  TWILIO_SIP_USUARIO: "el usuario de la lista de credenciales del trunk",
  TWILIO_SIP_CLAVE: "la contraseña de esa lista (márcala como Sensitive)",
};

const fecha = (v: string) => new Date(v).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

async function Plantilla() {
  const estado = await listarPlantillas().then((l) => l.find((x) => x.name === PLANTILLA_LLAMADA.name && x.language === PLANTILLA_LLAMADA.language)?.status ?? null, () => "?");
  return <><p className="mt-1 text-zinc-600">{estadoPlantilla(estado)}</p>{estado === null && <Pedir cuerpo={{ accion: "plantilla" }} texto="Pedir la plantilla a Meta" espera="Pidiendo…" />}</>;
}

export default async function LlamadaIaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { cfg, faltan } = configLlamadaIa(), { id } = await searchParams;
  const p = typeof id === "string" && /^[0-9a-f-]{36}$/.test(id) ? await leerProspecto(id) : null;
  if (id !== undefined && !p) notFound();
  const [hechas, sigue] = p ? await Promise.all([llamadasDe(p.id), siguienteProspecto(p)]) : [[], null];
  const motivo = p && motivoPrevio(p);
  return <div className="mx-auto max-w-3xl p-4 sm:p-6 lg:p-8">
    <Link href="/admin/prospectos" className={botonClase("ghost")}>← Prospectos</Link>
    {p && sigue && <Link href={`/admin/prospectos/llamada?id=${sigue}`} className={`${botonClase()} float-right`}>Siguiente empresa →</Link>}
    <h1 className="mt-3 break-words text-2xl font-semibold text-zinc-950">{p ? p.empresa : "Llamada con IA"}</h1>
    <p className="mb-6 max-w-2xl text-sm text-zinc-600">{p ? `${[p.giro, p.municipio, p.estado].filter(Boolean).join(" · ")}. La llamada dura máximo 3 minutos y no se graba: solo se guarda el resultado.` : "Prueba: solo te marca a ti. Contéstale como si fueras una empresa, interrúmpela y dile que no te interesa. Dura máximo 3 minutos y no se graba ni se guarda."}</p>
    {cfg ? <Probar key={p?.id ?? "yo"} termina={(p ? p.telefono ?? "" : cfg.hacia).slice(-4)} prospecto={p?.id} bloqueo={motivo ? NO_SE_PUEDE[motivo] : undefined} /> : <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <b>Falta configurar en Vercel (Production):</b>
      <ul className="mt-2 space-y-1.5">{faltan.map((k) => <li key={k} className="break-words"><code className="font-semibold">{k}</code>: {QUE_ES[k]}</li>)}</ul>
      <p className="mt-3">Al terminar, haz redeploy y vuelve aquí.</p>
    </section>}
    {!p && <section className="mt-5 rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-800"><h2 className="font-semibold text-zinc-950">WhatsApp al terminar</h2>
      <p className="mt-1">Si la persona acepta la información por WhatsApp, el 1602 le manda esto al colgar. Meta cobra cada mensaje.</p>
      <p className="my-3 whitespace-pre-line rounded-lg bg-zinc-50 p-3">{textoLlamada("Ana")}</p>
      <Suspense fallback={<p className="text-zinc-600">Consultando a Meta…</p>}><Plantilla /></Suspense></section>}
    {p && <section className="mt-5 space-y-3 rounded-xl border border-zinc-200 bg-white p-4 text-sm"><h2 className="font-semibold text-zinc-950">Seguimiento</h2>
      <Acciones key={`${p.id}${p.estatus}`} p={{ id: p.id, estatus: p.estatus, nota: p.nota, telefono: p.telefono, lead_id: p.lead_id }} /></section>}
    {hechas.length > 0 && <section className="mt-5 rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-800"><h2 className="mb-2 font-semibold text-zinc-950">Llamadas a esta empresa</h2>
      <ul className="space-y-2">{hechas.map((h) => <li key={h.id} className="break-words"><b>{fecha(h.created_at)}</b> · {h.resumen ?? (h.fin === "no_contesto" ? "No contestaron." : h.fin === "falla" ? "No se pudo llamar." : h.fin === "cancelada" ? "Cancelada." : h.fin ? "Sin resumen." : "Sin cerrar.")}{h.contacto && ` Contacto: ${h.contacto}`}
        {h.whatsapp_error ? <span className="block text-red-700">WhatsApp: {/^\d+$|^http_|^red$|^sin_configurar$/.test(h.whatsapp_error) ? motivoFallo(h.whatsapp_error) : "no se mandó."}</span> : h.whatsapp_at && <span className="block text-emerald-700">✓ WhatsApp enviado</span>}
        {h.interes === "si" && !h.whatsapp_at && <Pedir cuerpo={{ accion: "whatsapp", llamada: h.id }} texto="Mandarle el WhatsApp" espera="Mandando…" />}</li>)}</ul></section>}
  </div>;
}
