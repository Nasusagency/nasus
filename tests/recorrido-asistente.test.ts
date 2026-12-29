import assert from "node:assert/strict";
import test from "node:test";
import { llegoPor, mayorFuga, periodo, recorridoEnPalabras, resumirAsistente, type EventoAsistente } from "@/lib/audiencia/asistente";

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
  assert.match(recorridoEnPalabras(r, 7), /3 visitas, sobre todo por TikTok\. 2 se quedaron, 1 contó su negocio.*1 tocó WhatsApp.*1 empezó la prueba/);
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

test("recorrido: un periodo largo no baja del día en que se empezó a medir", () => {
  assert.deepEqual(periodo(7, "2026-12-29"), { desde: "2026-12-23", dias: 7 });
  assert.deepEqual(periodo(90, "2026-12-29"), { desde: "2026-12-23", dias: 7 });
  assert.deepEqual(periodo(7, "2027-01-20"), { desde: "2027-01-14", dias: 7 });
});
