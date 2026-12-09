import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { encodeInvisibleId, extractInvisibleId } from "@/lib/acquisition/invisible-id";
import { completeTrackedWhatsAppClick } from "@/lib/acquisition/whatsapp-click";
import { ctaLocationFromPhrase } from "@/lib/acquisition/whatsapp-phrases";

describe("ID de clic invisible", () => {
  test("ida y vuelta", () => {
    const text = "Hola Nasus, me gustaría hablar con alguien del equipo." + encodeInvisibleId("ABCD2345");
    const r = extractInvisibleId(text);
    assert.equal(r.attributionId, "ABCD2345");
    assert.equal(r.cleanText, "Hola Nasus, me gustaría hablar con alguien del equipo.");
  });
  test("no se ve: solo agrega caracteres de ancho cero", () => {
    assert.match(encodeInvisibleId("WXYZ5678"), /^[\u200B-\u200D]+$/);
  });
  test("el texto con ID sigue reconociéndose por su frase", () => {
    const text = "Hola Nasus, me gustaría hablar con alguien del equipo." + encodeInvisibleId("ABCD2345");
    assert.equal(ctaLocationFromPhrase(text)?.ctaLocation, "contacto");
  });
  test("sin ID no cambia el texto y no rompe emojis compuestos", () => {
    const text = "Hola 👨‍👩‍👧 quiero cotizar ";
    const r = extractInvisibleId(text);
    assert.equal(r.attributionId, null);
    assert.equal(r.cleanText, text);
  });
  test("ID inválido no se codifica", () => {
    assert.equal(encodeInvisibleId("abc"), "");
    assert.equal(encodeInvisibleId("AAAAAAA0"), "");
  });
  test("si WhatsApp deja el bloque incompleto, no se inventa un ID", () => {
    const damaged = "Hola\u200D\u200B\u200C\u200B";
    assert.equal(extractInvisibleId(damaged).attributionId, null);
  });
  test("restos de un bloque dañado se limpian sin inventar un ID", () => {
    const full = "Quiero información" + encodeInvisibleId("ABCD2345");
    const damaged = full.slice(0, full.length - 9); // la persona borró el final con la tecla de borrar
    const r = extractInvisibleId(damaged);
    assert.equal(r.attributionId, null);
    assert.equal(r.cleanText, "Quiero información");
  });
  test("el clic agrega el ID invisible al texto y no un código visible", async () => {
    let url = "";
    await completeTrackedWhatsAppClick("https://wa.me/523329621602", "comercial", {
      trackInternal: async () => ({ attributionId: "ABCD2345" }),
      reportConversion: cb => cb(),
      navigate: u => { url = u; },
    }, "hero");
    const text = new URL(url).searchParams.get("text") ?? "";
    assert.equal(extractInvisibleId(text).attributionId, "ABCD2345");
    assert.doesNotMatch(text, /\[N:/);
    assert.match(extractInvisibleId(text).cleanText, /^Hola Nasus, vi su sitio/);
  });
  test("conserva el texto propio de la URL (formulario) y le agrega el ID", async () => {
    let url = "";
    await completeTrackedWhatsAppClick("https://wa.me/523329621602?text=Hola%20soy%20Ana", "comercial", {
      trackInternal: async () => ({ attributionId: "ABCD2345" }),
      reportConversion: cb => cb(),
      navigate: u => { url = u; },
    }, "contact_form");
    const r = extractInvisibleId(new URL(url).searchParams.get("text") ?? "");
    assert.equal(r.cleanText, "Hola soy Ana");
    assert.equal(r.attributionId, "ABCD2345");
  });
});
