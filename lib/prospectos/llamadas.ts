import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import type { Evento, Fin, Resultado } from "@/lib/telefono/llamada-ia-core";
import { esMotivo, enHorario, estatusTras, telefonoLlamable, topeDia, type Motivo } from "./llamadas-core";
import { cambiarProspecto, leerProspecto, type Prospecto } from "./store";

/** Llamadas con IA a prospectos (migración 0106). En consola solo códigos; no se guarda audio ni transcripción. */
function db() {
  const c = createServiceClient();
  if (!c) throw new Error("llamadas_sin_base");
  return c;
}
export interface LlamadaHecha { id: string; fin: Fin | null; segundos: number; whatsapp_at: string | null; whatsapp_error: string | null; interes: Resultado["interes"] | null; contacto: string | null; resumen: string | null; created_at: string }

export async function llamadasDe(prospectoId: string): Promise<LlamadaHecha[]> {
  const { data, error } = await db().from("crm_prospecto_llamadas").select("id,fin,segundos,interes,contacto,resumen,created_at,whatsapp_at,whatsapp_error").eq("prospecto_id", prospectoId).order("created_at", { ascending: false }).limit(10);
  if (error) throw new Error("llamadas_lectura");
  return (data ?? []) as LlamadaHecha[];
}

/** Lo que ya se sabe sin apartar nada, para avisar antes de tocar el botón. */
export function motivoPrevio(p: Prospecto): Motivo | null {
  if (!telefonoLlamable(p.telefono)) return "telefono";
  if (p.lead_id) return "lead";
  if (p.estatus === "descartado") return "descartado";
  return enHorario(p.estado) ? null : "horario";
}

/** Aparta la llamada. El número sale de la base, nunca de la petición. */
export async function tomarLlamada(prospectoId: string): Promise<{ ok: true; id: string; telefono: string } | { ok: false; motivo: Motivo | "no_existe" }> {
  const p = await leerProspecto(prospectoId);
  if (!p) return { ok: false, motivo: "no_existe" };
  const previo = motivoPrevio(p), telefono = telefonoLlamable(p.telefono);
  if (previo || !telefono) return { ok: false, motivo: previo ?? "telefono" };
  // Alguien que ya habla con Nasus no debe recibir una llamada en frío, aunque no esté ligado a la empresa.
  const numero = telefono.slice(1), formas = [numero, `521${numero.slice(2)}`];
  const [lead, cliente] = await Promise.all([
    db().from("whatsapp_leads").select("id").in("numero", formas).limit(1), db().from("whatsapp_clientes").select("id").in("numero_whatsapp", formas).limit(1),
  ]);
  if (lead.error || cliente.error) throw new Error("llamadas_contacto");
  if (lead.data.length || cliente.data.length) return { ok: false, motivo: "lead" };
  const { data, error } = await db().rpc("crm_llamada_tomar", { p_prospecto: p.id, p_telefono: telefono, p_max_dia: topeDia() });
  const r = (data as Array<{ id: string | null; motivo: string | null }> | null)?.[0];
  if (error || !r) { console.error("[prospectos] tomar", error?.code); throw new Error("llamadas_tomar"); }
  return r.id ? { ok: true, id: r.id, telefono } : { ok: false, motivo: esMotivo(r.motivo) ? r.motivo : "ocupada" };
}

/** Anota cómo quedó. «No llamar» va primero: es lo único que no se puede perder. */
export async function cerrarLlamada(id: string, prospectoId: string, telefono: string, e: Extract<Evento, { t: "fin" }>): Promise<boolean> {
  let bien = true;
  const anotar = async (que: string, f: () => PromiseLike<{ error: { code?: string } | null }>) => {
    for (let i = 0; i < 3; i++) {
      const { error } = await f();
      if (!error) return;
      if (i === 2) { bien = false; console.error("[prospectos]", que, error.code); }
      else await new Promise((x) => setTimeout(x, 400 * (i + 1)));
    }
  };
  if (e.resultado?.no_llamar) await anotar("no_llamar", () => db().from("crm_no_llamar").upsert({ telefono }, { onConflict: "telefono", ignoreDuplicates: true }));
  await anotar("cerrar", () => db().from("crm_prospecto_llamadas").update({
    fin: e.fin, segundos: e.segundos, interes: e.resultado?.interes ?? null, contacto: e.resultado?.contacto?.slice(0, 120) ?? null, resumen: e.resultado?.resumen.slice(0, 400) ?? null, nombre: e.resultado?.nombre ?? null, acepto_whatsapp: e.resultado?.whatsapp === true, cerrada_at: new Date().toISOString(),
  }).eq("id", id));
  const estatus = estatusTras(e.fin, e.segundos, e.resultado);
  if (estatus && !(await cambiarProspecto(prospectoId, { estatus }))) bien = false;
  return bien;
}
