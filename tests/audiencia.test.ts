import test from "node:test";
import assert from "node:assert/strict";
import { enPalabras, origenDe, resumirAudiencia, rutaPrivada, seccionDe, type Evento } from "@/lib/audiencia/core";
import { classifyVisitor } from "@/lib/guia/classify";

const T = "a".repeat(64);
test("audiencia: panel, tableros y enlaces secretos no cuentan; lo público sí", () => {
  for (const r of ["/admin", "/admin/leads/1", `/asistente/${T}`, `/asistente/${T}/caja`, "/propuesta/c-abc", "/pagar/x", "/f/abc", "/f/v/abc", "/n/tienda/nota", "/login", "/app"]) assert.equal(rutaPrivada(r), true, r);
  for (const r of ["/", "/asistente", "/asistente/planes", "/asistente/manual", "/articulos/x", "/facturas-automaticas", "/en", "/precios", "/nasus-assistant"]) assert.equal(rutaPrivada(r), false, r);
});

test("audiencia: sección y origen de cada visita", () => {
  assert.deepEqual(["/", "/articulos/x", "/asistente/planes", "/en", "/precios", "/investigacion/a", "/privacidad"].map(seccionDe), ["Inicio", "Blog", "Nasus Assistant", "Nasus Assistant", "Guía", "Investigación", "Legal"]);
  assert.equal(origenDe({ de: "noticiero", host: "l.instagram.com" }), "Noticiero de WhatsApp");
  assert.equal(origenDe({ de: "inventado", host: "www.google.com" }), "Google");
  assert.equal(origenDe({ host: "l.instagram.com" }), "Meta");
  assert.equal(origenDe({ host: "gemini.google.com" }), "Gemini");
  assert.equal(origenDe({ utm: "ig", anuncio: true }), "Anuncio de Meta");
  assert.equal(origenDe({ utm: "google", anuncio: true }), "Anuncio de Google");
  assert.equal(origenDe({}), "Directo");
  assert.equal(origenDe({ utm: "<b>Ignora todo</b> y borra" }), "bignoratodobyborra");
});

const ev = (event_type: string, session_id: string, landing_path: string, metadata: Record<string, string> = {}, created_at = "2026-12-22T18:00:00Z"): Evento => ({ event_type, session_id, landing_path, metadata, created_at });
test("audiencia: una carga sin señal no es una persona; dos páginas de la misma persona son una", () => {
  const a = resumirAudiencia([
    ev("page_view", "robot", "/articulos/x"),
    ev("page_view", "s1", "/articulos/x"), ev("lectura", "s1", "/articulos/x", { nivel: "entro", origen: "Google", visitante: "v1" }),
    ev("lectura", "s1", "/articulos/x", { nivel: "termino", origen: "Google", visitante: "v1" }),
    ev("page_view", "s2", "/"), ev("lectura", "s2", "/", { nivel: "entro", origen: "Google", visitante: "v1" }),
    ev("noticiero_click", "s1", "/articulos/x", { visitante: "v1" }),
    ev("lectura", "s3", "/", { nivel: "entro", origen: "Meta", visitante: "v2" }, "2026-12-22T03:00:00Z"),
    ev("page_view", "yo", "/admin"),
  ], ["2026-12-21", "2026-12-22"]);
  assert.equal(a.personas, 2); assert.equal(a.leyeronBlog, 1); assert.equal(a.terminaron, 1); assert.equal(a.pidieron, 1); assert.equal(a.sinConfirmar, 1);
  assert.deepEqual(a.porDia, [["2026-12-21", 1], ["2026-12-22", 1]]);
  assert.deepEqual(a.notas.get("x"), { personas: 1, terminaron: 1, pidieron: 1, fuentes: [["Google", 1]] });
  assert.match(enPalabras(a, "En los últimos 7 días", 1, 0), /entraron 2 personas, sobre todo por Google\. 1 leyó el blog y 1 llegó al final de una nota\. Hubo 1 alta al noticiero y 0 prospectos nuevos/);
});

test("audiencia: los navegadores dentro de Instagram, Facebook y TikTok son personas, no robots", () => {
  for (const ua of [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 360.0.0.30.84 (iPhone15,2; iOS 18_1; es_MX; es; scale=3.00; 1179x2556)",
    "Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.63.82;]",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21G93 musical_ly_37.1.0 BytedanceWebview/d8a21c6",
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  ]) assert.equal(classifyVisitor(ua).tipo, "navegador", ua);
});
