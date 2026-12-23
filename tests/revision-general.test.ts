import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { callGroqAgent } from "@/app/api/whatsapp/webhook/route";
import { isInternalReasoning } from "@/lib/whatsapp/razonamiento";
import { executeToolCall } from "@/lib/whatsapp/agent-handlers";
import { rutaInterna } from "@/lib/utils/ruta-interna";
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

test("«voy a consultar» nunca es la respuesta: se contesta con lo consultado", async () => {
  let n = 0;
  const conTools: boolean[] = [];
  const pedir = async (vueltas: LLMResponse["content"][]) => {
    n = 0; conTools.length = 0;
    return callGroqAgent("Dame la información general", [m("Dame la información general")], numero, undefined, {
      callLLM: async (p) => { conTools.push(!!p.tools?.length); return r(vueltas[n++]); },
      executeToolCall: async (name) => (name === "consultar_contexto_contacto" ? { encontrado: false, es_cliente: false, es_lead: false }
        : name === "consultar_servicios" ? { servicios: [] } : { exito: true, lead_id: "1", operacion: "creado", mensaje: "ok" }) as unknown as ToolResult,
    });
  };
  const anuncio = [{ type: "text" as const, text: "Voy a consultar los servicios generales para responderle." }, { type: "tool_use" as const, id: "1", name: "consultar_servicios", input: {} }];
  assert.equal(await pedir([anuncio, [{ type: "text", text: "Hacemos páginas web. ¿Qué estás buscando?" }]]), "Hacemos páginas web. ¿Qué estás buscando?");
  await pedir([anuncio, anuncio, [{ type: "text", text: "Listo." }]]);
  assert.deepEqual(conTools, [true, true, false], "la última vuelta solo contesta");
  assert.match(await pedir([[{ type: "text", text: "Voy a consultar los servicios generales para responderle." }]]), /¿Qué estás buscando resolver\?/);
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

test("/login solo inicia sesión: no se crean cuentas desde el sitio", () => {
  const p = readFileSync("app/login/page.tsx", "utf8");
  assert.doesNotMatch(p, /signUp|Regístrate|Crear cuenta/);
  assert.match(p, /signInWithPassword/);
});
