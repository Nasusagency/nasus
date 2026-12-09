import Link from "next/link";
import { listarPlantillas, PlantillaError, PLANTILLA_AVISO, type PlantillaMeta } from "@/lib/whatsapp/templates";
import { Badge } from "../../_ui/Badge";
import { PlantillasClient } from "./PlantillasClient";

export const dynamic = "force-dynamic";

const ESTADO: Record<string, { label: string; tone: "success" | "warning" | "neutral" }> = {
  APPROVED: { label: "Aprobada", tone: "success" },
  PENDING: { label: "En revisión", tone: "warning" },
  REJECTED: { label: "Rechazada", tone: "neutral" },
  PAUSED: { label: "Pausada", tone: "warning" },
  DISABLED: { label: "Desactivada", tone: "neutral" },
};

export default async function PlantillasPage() {
  let plantillas: PlantillaMeta[] = [];
  let error: string | null = null;
  try {
    plantillas = await listarPlantillas();
  } catch (err) {
    error = err instanceof PlantillaError ? err.message : "No pude leer las plantillas de Meta.";
  }
  const tieneAviso = plantillas.some(p => p.name === PLANTILLA_AVISO.name);

  return <div className="p-4 lg:p-8 max-w-6xl mx-auto font-mono">
    <div className="mb-6"><Link href="/admin/whatsapp" className="text-[10px] text-[#c4a882]">← VOLVER AL INBOX</Link><h1 className="text-2xl font-bold mt-2">Plantillas de WhatsApp</h1>
      <p className="text-xs text-zinc-500 mt-1 max-w-2xl">Mensajes preaprobados por Meta: son la única forma de escribirle a alguien que no te ha escrito en las últimas 24 h. Crear una es gratis; Meta la revisa (minutos a 24 h) y cada envío se cobra según la categoría.</p></div>
    {error && <div className="mb-6 rounded-xl border border-amber-800 bg-amber-950/40 p-4 text-xs text-amber-200">{error}</div>}
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section>
        <h2 className="text-sm font-bold mb-3 text-zinc-300">En tu cuenta ({plantillas.length})</h2>
        {!plantillas.length && !error && <p className="text-xs text-zinc-600">Aún no hay plantillas.</p>}
        <div className="space-y-2">{plantillas.map(p => {
          const e = ESTADO[p.status] ?? { label: p.status, tone: "neutral" as const };
          return <div key={p.id} className="rounded-xl border border-zinc-800 p-3">
            <div className="flex items-center justify-between gap-2"><strong className="text-sm text-zinc-200 break-all">{p.name}</strong><Badge tone={e.tone}>{e.label}</Badge></div>
            <p className="text-[10px] text-zinc-600 mt-1">{p.category === "UTILITY" ? "Utilidad" : p.category === "MARKETING" ? "Marketing" : p.category} · {p.language}{p.quality && p.quality !== "UNKNOWN" ? ` · calidad ${p.quality}` : ""}</p>
            {p.header && <p className="text-xs font-bold text-zinc-300 mt-2">{p.header}</p>}
            <p className="text-xs text-zinc-400 mt-1 whitespace-pre-wrap">{p.body}</p>
            {p.footer && <p className="text-[10px] text-zinc-600 mt-1">{p.footer}</p>}
            {p.rejected_reason && <p className="text-[10px] text-amber-400 mt-2">Motivo del rechazo: {p.rejected_reason}</p>}
            <PlantillasClient modo="borrar" name={p.name} />
          </div>;
        })}</div>
      </section>
      <section>
        <h2 className="text-sm font-bold mb-3 text-zinc-300">Nueva plantilla</h2>
        <PlantillasClient modo="crear" sugerirAviso={!tieneAviso && !error} aviso={PLANTILLA_AVISO} />
      </section>
    </div>
  </div>;
}
