import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { enlaceWhatsappAlta, esGiroAlta, giroDePalabraAlta, QUE_REGISTRAR_GIRO } from "@/lib/asistente/giro";
import { comandoResumenDiario, PIE_RESUMEN_DIARIO, TEXTO_PREGUNTA_NEGOCIO, textoBienvenida, textoPreguntaNegocio } from "@/lib/asistente/core";
import { textoAHtml } from "@/lib/email/core";

describe("giro de la web a WhatsApp", () => {
  test("el texto prellenado trae el giro", () => {
    assert.equal(giroDePalabraAlta("demo inventario"), "inventario");
    assert.equal(giroDePalabraAlta("Demo Pedidos"), "pedidos");
    assert.equal(giroDePalabraAlta("hola, demo ventas"), "pedidos");
    assert.equal(giroDePalabraAlta("demo citas"), "citas");
    assert.equal(giroDePalabraAlta("DEMO AGENDA"), "citas");
    assert.equal(giroDePalabraAlta("quiero una demo"), null);
    assert.equal(giroDePalabraAlta("pedidos"), null);
  });
  test("enlace a WhatsApp por giro (inventario por defecto)", () => {
    assert.equal(enlaceWhatsappAlta("pedidos"), "https://wa.me/523329621602?text=demo%20pedidos");
    assert.equal(enlaceWhatsappAlta(null), "https://wa.me/523329621602?text=demo%20inventario");
    for (const g of ["inventario", "pedidos", "citas"] as const) assert.equal(giroDePalabraAlta(decodeURIComponent(enlaceWhatsappAlta(g).split("text=")[1])), g);
  });
  test("esGiroAlta solo acepta los tres", () => {
    assert.ok(esGiroAlta("citas"));
    assert.ok(!esGiroAlta("1"));
    assert.ok(!esGiroAlta(null));
  });
  test("saludo y bienvenida según el giro", () => {
    assert.equal(textoPreguntaNegocio(null), TEXTO_PREGUNTA_NEGOCIO);
    assert.match(textoPreguntaNegocio("citas"), /tus citas/);
    assert.match(textoPreguntaNegocio("pedidos"), /pedidos y ventas/);
    const vence = new Date(Date.now() + 5 * 86_400_000).toISOString();
    assert.match(textoBienvenida("Spa Luna", vence, 50, "https://x", "citas"), /Cita con Laura/);
    assert.match(textoBienvenida("Pastelería", vence, 50, "https://x", "pedidos"), /Pedido de Laura/);
    assert.match(textoBienvenida("Abarrotes", vence, 50, "https://x"), /200 kg de azúcar/);
    assert.ok(QUE_REGISTRAR_GIRO.citas.length > 5);
  });
  test("con giro conocido el alta no vuelve a preguntar qué registrar", () => {
    const src = readFileSync("lib/asistente/agente.ts", "utf8");
    assert.match(src, /if \(alta\.giro\) return darBienvenida/);
    assert.match(src, /if \(giro\) return darBienvenida/);
    assert.match(src, /olvidarCorreoAlta/);
  });
});

describe("resumen de las 8 p.m.", () => {
  test("SIN RESUMEN / CON RESUMEN", () => {
    assert.equal(comandoResumenDiario("SIN RESUMEN"), "apagar");
    assert.equal(comandoResumenDiario("no resumen diario"), "apagar");
    assert.equal(comandoResumenDiario("Con resumen"), "prender");
    assert.equal(comandoResumenDiario("resumen de hoy"), null);
    assert.equal(comandoResumenDiario("resumen"), null);
    assert.match(PIE_RESUMEN_DIARIO, /SIN RESUMEN/);
  });
  test("el reloj solo manda dentro de la ventana de 24 h y marca el día", () => {
    const src = readFileSync("lib/asistente/avisos.ts", "utf8");
    assert.match(src, /horaMX >= 20 && horaMX < 23/);
    assert.match(src, /resumen_dia: hoy/);
    assert.match(src, /23 \* HORA\) continue/);
  });
  test("la migración corrige el seguimiento con greatest()", () => {
    const sql = readFileSync("supabase/migrations/0046_asistente_giro_correo_resumen.sql", "utf8");
    assert.match(sql, /greatest\(cancelado_at, prueba_vence_at\) <= now\(\) - interval '2 days'/);
    assert.match(sql, /correo is not null and updated_at <= now\(\) - interval '1 hour'/);
  });
});

describe("correo con botón a WhatsApp", () => {
  test("el botón va en el HTML, escapado y solo https", () => {
    const html = textoAHtml("Hola", undefined, null, { texto: "Abrir WhatsApp", url: "https://wa.me/523329621602?text=demo%20citas&x=1" });
    assert.match(html, /<a href="https:\/\/wa\.me\/523329621602\?text=demo%20citas&amp;x=1"/);
    assert.match(html, />Abrir WhatsApp<\/a>/);
    assert.doesNotMatch(textoAHtml("Hola", undefined, null, { texto: "x", url: "javascript:alert(1)" }), /javascript/);
  });
  test("el correo se borra antes de enviarlo y una sola vez", () => {
    const src = readFileSync("lib/asistente/avisos.ts", "utf8");
    assert.match(src, /update\(\{ correo: null, correo_recordatorio_at/);
    assert.match(src, /plantillaSlug: "asistente_activa_prueba"/);
  });
});
