/**
 * Funnel comercial por fechas. A cada dato se le pone un día fijo de México, así un día ya cerrado no cambia y un
 * mes (o todo el historial) es la suma de sus días:
 * visita = día en que empezó, conversación = su primer mensaje, lead = día en que se dio de alta, gasto = el día del anuncio.
 * Puro.
 */
import { diaMexico } from "@/lib/audiencia/core";
import type { Fila, Periodo } from "@/lib/audiencia/periodo";
import { sumKnown } from "./costs";

export type Totales = {
  visits: number; whatsappClicks: number; conversations: number; leads: number; qualified: number; highIntent: number;
  impressions: number | null; adClicks: number | null; spend: number | null; currency: string | null;
};
type Evento = { event_type: string; session_id: string; dia: string };
type Lead = { stage: string; high_intent_detected_at: string | null; dia: string };
type Mensaje = { conversation_id: string | null; numero: string; dia: string };
type Metrica = { impressions: number | string | null; ad_clicks: number | string | null; spend: number | string | null; currency: string; dia: string };
export type DatosFunnel<E extends Evento = Evento, L extends Lead = Lead, M extends Mensaje = Mensaje, X extends Metrica = Metrica> = { events: E[]; leads: L[]; messages: M[]; metrics: X[] };

/** Día de la primera vez que aparece cada clave (una sesión o una conversación que cruza la medianoche cuenta un solo día). */
function primerDia<T extends { created_at: string }>(filas: T[], clave: (f: T) => string): Map<string, string> {
  const m = new Map<string, string>();
  for (const f of filas) { const k = clave(f), a = m.get(k); if (!a || Date.parse(f.created_at) < Date.parse(a)) m.set(k, f.created_at); }
  return new Map([...m].map(([k, f]) => [k, diaMexico(f)]));
}
export function eventosConDia<T extends { event_type: string; session_id: string; created_at: string }>(eventos: T[]): Array<T & { dia: string }> {
  const inicio = primerDia(eventos.filter((e) => e.event_type === "page_view"), (e) => e.session_id);
  return eventos.map((e) => ({ ...e, dia: e.event_type === "page_view" ? inicio.get(e.session_id)! : diaMexico(e.created_at) }));
}
const hilo = (m: { conversation_id: string | null; numero: string }) => m.conversation_id ?? m.numero;
export function mensajesConDia<T extends { conversation_id: string | null; numero: string; created_at: string }>(mensajes: T[]): Array<T & { dia: string }> {
  const inicio = primerDia(mensajes, hilo);
  return mensajes.map((m) => ({ ...m, dia: inicio.get(hilo(m))! }));
}

const numero = (v: number | string | null) => (v === null ? null : Number(v));
export function totalesFunnel(d: DatosFunnel): Totales {
  const monedas = new Set(d.metrics.filter((r) => r.spend !== null).map((r) => r.currency));
  return {
    visits: new Set(d.events.filter((e) => e.event_type === "page_view").map((e) => e.session_id)).size,
    whatsappClicks: d.events.filter((e) => e.event_type === "whatsapp_click").length,
    conversations: new Set(d.messages.map(hilo)).size,
    leads: d.leads.length,
    qualified: d.leads.filter((l) => l.stage === "qualified").length,
    highIntent: d.leads.filter((l) => Boolean(l.high_intent_detected_at)).length,
    impressions: sumKnown(d.metrics.map((r) => numero(r.impressions))),
    adClicks: sumKnown(d.metrics.map((r) => numero(r.ad_clicks))),
    spend: monedas.size <= 1 ? sumKnown(d.metrics.map((r) => numero(r.spend))) : null,
    currency: monedas.size === 1 ? [...monedas][0] : null,
  };
}

export function enPeriodo<E extends Evento, L extends Lead, M extends Mensaje, X extends Metrica>(d: DatosFunnel<E, L, M, X>, p: Pick<Periodo, "desde" | "hasta">): DatosFunnel<E, L, M, X> {
  const si = (x: { dia: string }) => x.dia >= p.desde && x.dia <= p.hasta;
  return { events: d.events.filter(si), leads: d.leads.filter(si), messages: d.messages.filter(si), metrics: d.metrics.filter(si) };
}

export const COLUMNAS_FUNNEL = ["Visitas", "WA", "Chats", "Leads", "Gasto"];
/** Un renglón por día. Después del último día con datos de anuncios el gasto sale «—»: todavía no se sabe. */
export function historialFunnel(d: DatosFunnel, desde: string): Fila[] {
  const dias = new Map<string, DatosFunnel>(), de = (dia: string) => { let x = dias.get(dia); if (!x) dias.set(dia, x = { events: [], leads: [], messages: [], metrics: [] }); return x; };
  for (const x of d.events) de(x.dia).events.push(x);
  for (const x of d.leads) de(x.dia).leads.push(x);
  for (const x of d.messages) de(x.dia).messages.push(x);
  for (const x of d.metrics) de(x.dia).metrics.push(x);
  const ultimo = d.metrics.reduce((m, x) => (x.dia > m ? x.dia : m), "");
  const variasMonedas = new Set(d.metrics.filter((r) => r.spend !== null).map((r) => r.currency)).size > 1;
  return [...dias].filter(([dia]) => dia >= desde).map(([dia, x]) => {
    const t = totalesFunnel(x);
    return { dia, valores: [t.visits, t.whatsappClicks, t.conversations, t.leads, variasMonedas || dia > ultimo ? null : t.spend ?? 0] };
  });
}
