import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { WHATSAPP_PHRASES, ctaLocationFromPhrase, phraseForCta } from "@/lib/acquisition/whatsapp-phrases";
import { completeTrackedWhatsAppClick } from "@/lib/acquisition/whatsapp-click";
import { extractInvisibleId } from "@/lib/acquisition/invisible-id";

describe("frases de WhatsApp por botón", () => {
  test("las frases son únicas entre sí", () => {
    const values = Object.values(WHATSAPP_PHRASES).map(v => v.toLowerCase());
    assert.equal(new Set(values).size, values.length);
  });
  test("cada frase se reconoce y devuelve su botón", () => {
    for (const [location, phrase] of Object.entries(WHATSAPP_PHRASES)) {
      const found = ctaLocationFromPhrase(phrase);
      assert.equal(found?.ctaLocation, location);
    }
  });
  test("tolera mayúsculas, acentos y espacios extra", () => {
    assert.equal(ctaLocationFromPhrase("  hola nasus, ME GUSTARIA hablar con alguien del equipo ")?.ctaLocation, "contacto");
  });
  test("un mensaje cualquiera no se reconoce", () => {
    assert.equal(ctaLocationFromPhrase("Hola, necesito una cotización"), null);
    assert.equal(ctaLocationFromPhrase(null), null);
  });
  test("el clic usa la frase de su botón y no agrega código", async () => {
    let url = "";
    await completeTrackedWhatsAppClick("https://wa.me/523329621602", "comercial", {
      trackInternal: async () => ({ attributionId: "ABCD2345" }),
      reportConversion: cb => cb(),
      navigate: u => { url = u; },
    }, "footer");
    assert.equal(extractInvisibleId(new URL(url).searchParams.get("text") ?? "").cleanText, phraseForCta("comercial", "footer"));
    assert.doesNotMatch(decodeURIComponent(url), /\[N:/);
  });
});
