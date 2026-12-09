import { conectado } from "@/lib/google/meet";
import { listarPendientes } from "@/lib/crm/bandeja";
import { createServiceClient } from "@/lib/supabase/service";
import { Bandeja } from "./Bandeja";

export const dynamic = "force-dynamic";

const AVISOS: Record<string, { tono: "success" | "error"; t: string }> = {
  ok: { tono: "success", t: "Google conectado. Las reuniones de Meet con transcripción llegarán solas." },
  cancelado: { tono: "error", t: "Cancelaste el permiso en Google." },
  estado_invalido: { tono: "error", t: "El regreso de Google no coincidió con esta sesión; intenta de nuevo." },
  sin_codigo: { tono: "error", t: "Google no regresó el código; intenta de nuevo." },
  sin_credenciales: { tono: "error", t: "Faltan GOOGLE_OAUTH_CLIENT_ID/SECRET (o GMAIL_CLIENT_ID/SECRET) en Vercel." },
  fallo: { tono: "error", t: "No se pudo guardar el permiso de Google. Revisa que el redirect URI esté dado de alta en Google Cloud." },
};

export default async function TranscripcionesPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const { google } = await searchParams;
  const [estaConectado, pendientes, leads] = await Promise.all([
    conectado(),
    listarPendientes(),
    createServiceClient()?.from("whatsapp_leads").select("id,nombre_contacto,nombre_empresa,datos_estructurados")
      .is("archived_at", null).order("updated_at", { ascending: false }).limit(300).then(r => r.data ?? []) ?? [],
  ]);
  const opciones = (leads as { id: string; nombre_contacto: string | null; nombre_empresa: string | null; datos_estructurados: Record<string, unknown> | null }[])
    .map(l => ({ id: l.id, etiqueta: [l.nombre_empresa, l.nombre_contacto, typeof l.datos_estructurados?.email === "string" ? l.datos_estructurados.email : null].filter(Boolean).join(" · ") || "Sin nombre" }));
  const redirect = `${(process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")}/api/admin/google/callback`;

  return <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-5 text-sm text-zinc-800">
    <div><p className="text-[10px] tracking-[.18em] text-[#8c6a3b]">COMERCIAL</p><h1 className="text-2xl font-semibold text-zinc-950">Reuniones y llamadas grabadas</h1>
      <p className="max-w-2xl text-zinc-600">Las transcripciones de Google Meet (y, cuando se active, de las llamadas por WhatsApp) llegan aquí. Si el correo de un invitado coincide con un lead, se registran solas en su ficha; Haiku resume, actualiza el lead y, si quedaron en cotizar, arranca la cotización. Las que no se pudieron ligar esperan abajo.</p></div>
    {google && AVISOS[google] && <div className={`rounded-lg border px-3 py-2 ${AVISOS[google].tono === "success" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-red-300 bg-red-50 text-red-900"}`}>{AVISOS[google].t}</div>}
    <Bandeja conectado={estaConectado} pendientes={pendientes} leads={opciones} redirect={redirect} />
  </div>;
}
