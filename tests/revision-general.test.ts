import { test } from "node:test";
import assert from "node:assert/strict";
import { callGroqAgent } from "@/app/api/whatsapp/webhook/route";
import { isInternalReasoning } from "@/lib/whatsapp/razonamiento";
import { executeToolCall } from "@/lib/whatsapp/agent-handlers";
import { rutaInterna } from "@/lib/utils/ruta-interna";
import { ipPublica, urlPublica } from "@/lib/utils/descarga-segura";
import { stripeDisponible } from "@/lib/asistente/stripe";
import type { LLMResponse } from "@/lib/llm/provider";
import type { ToolResult } from "@/lib/llm/tool-results";

const numero = "523331234567";
const m = (contenido: string, direccion: "entrante" | "saliente" = "entrante") => ({ direccion, contenido, media_id: null, created_at: "2026-12-21T00:00:00Z" });
const r = (content: LLMResponse["content"]): LLMResponse => ({ content, usage: { input_tokens: 1, output_tokens: 1 }, stop_reason: "end_turn", usedProvider: "claude" });

test("un lead ya registrado conserva el historial y ve completo lo que devuelven las herramientas", async () => {
  const vistos: string[] = [];
  const enlace = `https://nasus.mx/pagar/${"a".repeat(64)}`;
  let n = 0;
  const salida = await callGroqAgent("¿y mi pago?", [m("Vendo muebles en Tonalá"), m("¿Cuántos vendes?", "saliente"), m("¿y mi pago?")], numero, undefined, {
    callLLM: async (p) => {
      vistos.push(p.messages.map((x) => x.content).join("\n"));
      return n++ === 0 ? r([{ type: "tool_use", id: "1", name: "recuperar_link_pago_existente", input: {} }]) : r([{ type: "text", text: "Aquí está. Para la factura necesito tu RFC." }]);
    },
    executeToolCall: async (name) => (name === "consultar_contexto_contacto"
      ? { encontrado: true, es_cliente: false, es_lead: true, lead: { numero, stage: "opportunity", requiere_humano: false } }
      : name === "recuperar_link_pago_existente" ? { encontrado: true, descripcion: "x".repeat(100), link_pago: enlace }
      : { exito: true, lead_id: "1", operacion: "actualizado", mensaje: "ok" }) as unknown as ToolResult,
  });
  assert.match(vistos[0], /Vendo muebles en Tonalá/);
  assert.ok(vistos[1].includes(enlace));
  assert.equal(salida, "Aquí está. Para la factura necesito tu RFC.");
});

test("solo se descarta el razonamiento interno, no respuestas normales", () => {
  for (const ok of ["Para cotizar necesito saber cuántos productos manejas.", "El cliente recibe su ticket por WhatsApp.", "Claro, voy a pasarle tu mensaje al equipo.", "Parece que tu proceso es manual, ¿cierto?"]) assert.equal(isInternalReasoning(ok), false, ok);
  for (const mal of ["El usuario pregunta por precios. Debo responder breve.", "Voy a llamar guardar_actualizar_lead", "Voy a analizar el historial"]) assert.equal(isInternalReasoning(mal), true, mal);
});

test("el portafolio del bot solo trae casos publicados y los servicios incluyen Nasus Assistant", async () => {
  const p = JSON.stringify(await executeToolCall("consultar_portafolio", {}));
  assert.doesNotMatch(p, /UAG|Autónoma/i);
  assert.match(p, /CEEMI/);
  assert.match(JSON.stringify(await executeToolCall("consultar_servicios", {})), /Nasus Assistant/);
});

test("después de iniciar sesión solo se va a rutas del sitio", () => {
  assert.equal(rutaInterna("/facturas?a=1"), "/facturas?a=1");
  for (const x of [null, "", "https://malo.com", "//malo.com", "/\\malo.com", "javascript:alert(1)", "/\t/malo.com", "/.//malo.com"]) assert.equal(rutaInterna(x), "/validador", String(x));
});

test("la descarga de imágenes no acepta direcciones internas", () => {
  assert.ok(urlPublica("https://archivos.ejemplo.com/a.jpg"));
  for (const x of ["http://ejemplo.com", "https://169.254.169.254/x", "https://[::1]/", "https://2130706433/", "https://localhost/", "https://a.internal/", "https://u:p@ejemplo.com/", "https://ejemplo.com:8443/"]) assert.equal(urlPublica(x), false, x);
  for (const x of ["127.0.0.1", "10.1.1.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "2002:0a00:0001::", "2001::1"]) assert.equal(ipPublica(x), false, x);
  assert.ok(ipPublica("8.8.8.8") && ipPublica("2606:4700::1111"));
});

test("Stripe no se ofrece sin webhook ni con llave de prueba en producción", () => {
  const antes = { ...process.env };
  try {
    process.env.STRIPE_SECRET_KEY = "sk_test_x"; delete process.env.STRIPE_WEBHOOK_SECRET; delete process.env.VERCEL_ENV;
    assert.equal(stripeDisponible(), false);
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_x";
    assert.equal(stripeDisponible(), true);
    process.env.VERCEL_ENV = "production";
    assert.equal(stripeDisponible(), false);
    process.env.STRIPE_SECRET_KEY = "sk_live_x";
    assert.equal(stripeDisponible(), true);
  } finally { process.env = antes; }
});
