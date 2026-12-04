import { createServiceClient } from "@/lib/supabase/service";
import { listarPlantillasCorreo } from "@/lib/email/plantillas";
import { obtenerFirma } from "@/lib/email/send";
import { fechaHoraMx } from "@/lib/format/fecha";
import { Badge } from "../_ui/Badge";
import { CorreosClient } from "./CorreosClient";

export const dynamic = "force-dynamic";

const ESTADO = { enviado: "success", fallido: "warning", omitido: "neutral", pendiente: "neutral" } as const;

export default async function CorreosPage() {
  const [plantillas, firma] = await Promise.all([listarPlantillasCorreo(), obtenerFirma()]);
  const db = createServiceClient();
  const { data: envios } = db
    ? await db.from("email_envios").select("id,plantilla_slug,estado,motivo,created_at").order("created_at", { ascending: false }).limit(40)
    : { data: [] };
  const remitente = process.env.EMAIL_FROM || "Nasus <news@nasus.online>";

  return <div className="p-4 lg:p-8 max-w-6xl mx-auto font-mono">
    <div className="mb-6"><p className="text-[10px] tracking-widest text-[#c4a882]">CORREOS</p><h1 className="text-2xl font-bold mt-1">Correos automáticos</h1>
      <p className="text-xs text-zinc-500 mt-1 max-w-2xl">Salen de <span className="text-zinc-300">{remitente}</span>. Las plantillas <strong>transaccionales</strong> responden a algo que la persona pidió. Las de <strong>marketing</strong> solo se envían a quien aceptó recibir novedades y llevan enlace de baja. Cada plantilla nace apagada: tú decides cuándo empieza a salir.</p></div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section><CorreosClient plantillas={plantillas} firma={firma} /></section>
      <section>
        <h2 className="text-sm font-bold mb-3 text-zinc-300">Últimos envíos</h2>
        {!envios?.length && <p className="text-xs text-zinc-600">Aún no se ha enviado nada.</p>}
        <div className="rounded-xl border border-zinc-800 overflow-hidden">{(envios ?? []).map(e => <div key={e.id} className="flex items-center justify-between gap-2 border-t first:border-t-0 border-zinc-900 px-3 py-2 text-xs">
          <div className="min-w-0"><span className="text-zinc-300 break-all">{e.plantilla_slug}</span>{e.motivo && <span className="block text-[10px] text-zinc-600">{e.motivo}</span>}</div>
          <div className="text-right shrink-0"><Badge tone={ESTADO[e.estado as keyof typeof ESTADO] ?? "neutral"}>{e.estado}</Badge><time className="block text-[9px] text-zinc-700 mt-1">{fechaHoraMx(e.created_at, true)}</time></div>
        </div>)}</div>
        <p className="text-[10px] text-zinc-700 mt-2">No se guarda el correo del destinatario ni el contenido, solo el resultado.</p>
      </section>
    </div>
  </div>;
}
