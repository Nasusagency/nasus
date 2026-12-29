import assert from "node:assert/strict";
import test from "node:test";
import { diaMexico } from "@/lib/audiencia/core";
import { INICIO, limites, periodoDe, porMes } from "@/lib/audiencia/periodo";
import { llegoPor, mayorFuga, porVisita, recorridoEnPalabras, resumirAsistente, type EventoAsistente } from "@/lib/audiencia/asistente";

const ev = (event_type: string, session_id: string, landing_path = "/asistente", paso?: string, source: string | null = "tiktok", medium: string | null = null): EventoAsistente =>
  ({ event_type, session_id, landing_path, source, medium, metadata: paso ? { paso } : null });
const n = (r: ReturnType<typeof resumirAsistente>) => Object.fromEntries(r.pasos.map((p) => [p.id, p.n]));

test("recorrido: cada visita cuenta una vez por paso y WhatsApp no se duplica", () => {
  const r = resumirAsistente([
    ev("page_view", "a"), ev("page_view", "a"),
    ev("page_view", "b"), ev("lectura", "b"),
    ev("page_view", "c", "/asistente", undefined, "meta", "paid"), ev("asistente_paso", "c", "/asistente", "pregunta_negocio"), ev("asistente_paso", "c", "/asistente", "simulador_inicio"), ev("asistente_paso", "c", "/asistente", "simulador_fin"),
    ev("asistente_paso", "c", "/asistente", "vio_plan"), ev("asistente_paso", "c", "/asistente", "whatsapp"), ev("whatsapp_click", "c"),
  ], 1);
  assert.deepEqual(n(r), { abrio: 3, real: 2, conto: 1, resultado: 1, asistente: 1, whatsapp: 1, prueba: 1 });
  assert.deepEqual(r.fuentes, [{ nombre: "TikTok", abrieron: 2, interactuaron: 1, simularon: 0, whatsapp: 0 }, { nombre: "Anuncio de Meta", abrieron: 1, interactuaron: 1, simularon: 1, whatsapp: 1 }]);
  assert.match(recorridoEnPalabras(r, "En los últimos 7 días"), /3 visitas, sobre todo por TikTok\. 2 se quedaron, 1 contó su negocio.*1 tocó WhatsApp.*1 empezó la prueba/);
});

test("recorrido: las pruebas del equipo (pasos sin carga de página) y los tableros no cuentan", () => {
  const r = resumirAsistente([ev("asistente_paso", "yo", "/asistente", "simulador_fin"), ev("page_view", "x", `/asistente/${"a".repeat(64)}`)], 0);
  assert.equal(n(r).abrio, 0); assert.equal(n(r).resultado, 0);
  assert.ok(r.paginas.every((p) => p.abrieron === 0));
});

test("recorrido: las demás páginas van aparte y no inflan la entrada", () => {
  const r = resumirAsistente([ev("page_view", "a", "/crm-para-whatsapp"), ev("whatsapp_click", "a", "/crm-para-whatsapp"), ev("page_view", "b", "/nasus-assistant/para-tiendas-y-abarrotes"), ev("page_view", "c", "/asistente/planes")], 0);
  assert.equal(n(r).abrio, 0); assert.equal(n(r).whatsapp, 0);
  const p = Object.fromEntries(r.paginas.map((x) => [x.ruta, x]));
  assert.equal(p["/crm-para-whatsapp"].whatsapp, 1); assert.equal(p["/nasus-assistant"].abrieron, 1); assert.equal(p["/asistente/planes"].abrieron, 1);
});

test("recorrido: señala el paso con más fuga solo con suficientes visitas", () => {
  const muchas = Array.from({ length: 20 }, (_, i) => ev("page_view", `s${i}`));
  assert.equal(mayorFuga(resumirAsistente(muchas, 0).pasos)?.a.id, "real");
  assert.equal(mayorFuga(resumirAsistente([ev("page_view", "a")], 0).pasos), null);
  assert.equal(llegoPor("<b>raro</b>", null), "brarob"); assert.equal(llegoPor(null, null), "Directo"); assert.equal(llegoPor("google", "cpc"), "Anuncio de Google");
});

test("historial: una visita que cruza la medianoche cuenta el día en que empezó", () => {
  const e = (event_type: string, session_id: string, created_at: string) => ({ event_type, session_id, created_at });
  const d = porVisita([e("page_view", "a", "2026-12-24T05:59:00Z"), e("asistente_paso", "a", "2026-12-24T06:05:00Z"), e("asistente_paso", "equipo", "2026-12-24T07:00:00Z"), e("page_view", "b", "2026-12-24T06:01:00Z")], diaMexico);
  assert.deepEqual([...d].map(([k, l]) => [k, l.length]), [["2026-12-23", 2], ["2026-12-24", 1]]);
});

test("historial: los días y meses son fijos; solo los filtros recientes se recorren", () => {
  const f = (v: unknown, hoy: string) => { const p = periodoDe(v, hoy); return [p.desde, p.hasta, p.dias]; };
  assert.deepEqual(f("7", "2026-12-29"), ["2026-12-23", "2026-12-29", 7]);
  assert.deepEqual(f("7", "2026-12-30"), ["2026-12-24", "2026-12-30", 7]);
  assert.deepEqual(f("2026-12-24", "2026-12-29"), f("2026-12-24", "2027-03-01"));
  assert.deepEqual(f("2026-12", "2027-03-01"), ["2026-12-01", "2026-12-31", 31]);
  assert.deepEqual(f("2026-12", "2026-12-29"), ["2026-12-01", "2026-12-29", 29]);
  assert.equal(periodoDe("todo", "2026-12-29").desde, INICIO);
  for (const malo of [undefined, "<x>", "2026-02-31", "2030-01-01", "2026-13", "2020-01"]) assert.equal(periodoDe(malo, "2026-12-29").clave, "7", String(malo));
  assert.deepEqual(limites({ desde: "2026-12-31", hasta: "2026-12-31" }), { desde: "2026-12-31T06:00:00Z", antes: "2027-01-01T06:00:00Z" });
});

test("historial: el total del mes suma sus días y no inventa lo que no se medía", () => {
  const m = porMes([{ dia: "2026-12-22", valores: [5, null] }, { dia: "2026-12-23", valores: [7, 2] }, { dia: "2026-11-30", valores: [1, null] }, { dia: "2026-12-01", valores: [0, null] }]);
  assert.deepEqual(m.map((x) => [x.mes, x.total, x.dias.map((d) => d.dia)]), [["2026-12", [12, 2], ["2026-12-23", "2026-12-22"]], ["2026-11", [1, null], ["2026-11-30"]]]);
});
