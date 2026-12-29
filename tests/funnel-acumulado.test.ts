import test from "node:test";
import assert from "node:assert/strict";
import { enPeriodo, eventosConDia, historialFunnel, mensajesConDia, totalesFunnel } from "@/lib/acquisition/resumen";
import { INICIO, periodoDe, porMes } from "@/lib/audiencia/periodo";

const ev = (session_id: string, created_at: string, event_type = "page_view") => ({ event_type, session_id, created_at });
const datos = {
  // s1 cruza la medianoche de México: cuenta solo el día en que empezó.
  events: eventosConDia([ev("s1", "2026-12-01T06:10:00+00:00"), ev("s1", "2026-12-01T05:50:00+00:00"), ev("s1", "2026-12-01T06:20:00+00:00", "whatsapp_click"), ev("s2", "2026-12-28T18:00:00+00:00"), ev("s3", "2026-12-29T18:00:00+00:00")]),
  messages: mensajesConDia([{ conversation_id: "c1", numero: "1", created_at: "2026-12-29T18:00:00+00:00" }, { conversation_id: "c1", numero: "1", created_at: "2026-12-28T18:00:00+00:00" }, { conversation_id: null, numero: "2", created_at: "2026-12-28T18:00:00+00:00" }]),
  leads: [{ stage: "qualified", high_intent_detected_at: null, dia: "2026-12-28" }, { stage: "high_intent", high_intent_detected_at: "x", dia: "2026-11-30" }],
  metrics: [{ impressions: 100, ad_clicks: 5, spend: "10.50", currency: "MXN", dia: "2026-11-30" }, { impressions: 50, ad_clicks: 1, spend: 4.5, currency: "MXN", dia: "2026-12-28" }],
};

test("la suma de los días es igual al acumulado", () => {
  const h = historialFunnel(datos, INICIO), t = totalesFunnel(datos);
  const suma = (i: number) => h.reduce((s, f) => s + (f.valores[i] ?? 0), 0);
  assert.deepEqual([0, 1, 2, 3, 4].map(suma), [t.visits, t.whatsappClicks, t.conversations, t.leads, t.spend]);
  assert.deepEqual([t.visits, t.whatsappClicks, t.conversations, t.leads, t.spend, t.qualified, t.highIntent], [3, 1, 2, 2, 15, 1, 1]);
});

test("cada filtro vale lo mismo que sus días en la tabla, y un día cerrado no se mueve", () => {
  const meses = porMes(historialFunnel(datos, INICIO));
  for (const ver of ["2026-11", "2026-12"]) {
    const t = totalesFunnel(enPeriodo(datos, periodoDe(ver, "2026-12-29")));
    assert.deepEqual(meses.find((m) => m.mes === ver)!.total, [t.visits, t.whatsappClicks, t.conversations, t.leads, t.spend], ver);
  }
  const dia = (hoy: string) => totalesFunnel(enPeriodo(datos, periodoDe("2026-12-28", hoy)));
  assert.deepEqual(dia("2026-12-29"), dia("2027-03-01"));
  assert.equal(dia("2026-12-29").conversations, 2);
});

test("sin datos de anuncios todavía, el gasto es desconocido y no cero", () => {
  const h = historialFunnel(datos, INICIO), de = (d: string) => h.find((f) => f.dia === d)!.valores[4];
  assert.equal(de("2026-12-29"), null);
  assert.equal(de("2026-12-28"), 4.5);
});

test("el Dashboard abre en 30 días", () => {
  assert.equal(periodoDe(undefined, "2026-12-29", 30).clave, "30");
  assert.equal(periodoDe("todo", "2026-12-29", 30).desde, INICIO);
});
