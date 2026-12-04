import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { tokenGeneracion, verificarTokenGeneracion } from "@/lib/cotizaciones/disparo";
import { ALL_TOOLS, solicitarCotizacionTool } from "@/lib/llm/tools";
import { bindCanonicalToolInput } from "@/lib/whatsapp/tool-context";

const ID = "3f2b8c1e-1111-4a2b-9c3d-123456789abc";

describe("cotización desde WhatsApp", () => {
  test("el agente tiene la herramienta y no puede mandar precios", () => {
    assert.ok(ALL_TOOLS.includes(solicitarCotizacionTool));
    const props = Object.keys((solicitarCotizacionTool.input_schema as { properties: object }).properties);
    assert.deepEqual(props.sort(), ["detalles", "necesidad"]);
    assert.match(solicitarCotizacionTool.description, /NUNCA das precios/);
  });

  test("el número lo pone el servidor, no el modelo", () => {
    const input = bindCanonicalToolInput("solicitar_cotizacion", { necesidad: "Sitio web", numero: "5215550000000", contact_id: "otro" }, { numero: "5213312345678" });
    assert.equal(input.numero, "5213312345678");
    assert.equal(input.contact_id, undefined);
  });

  test("token de la ruta interna: válido solo para su id y su secreto", () => {
    const t = tokenGeneracion(ID, "secreto-de-prueba");
    assert.equal(verificarTokenGeneracion(ID, t, "secreto-de-prueba"), true);
    assert.equal(verificarTokenGeneracion(ID, t, "otro-secreto"), false);
    assert.equal(verificarTokenGeneracion(ID.replace("a", "b"), t, "secreto-de-prueba"), false);
    assert.equal(verificarTokenGeneracion(ID, "", "secreto-de-prueba"), false);
    assert.equal(verificarTokenGeneracion(ID, t, null), false);
    assert.equal(verificarTokenGeneracion("no-es-uuid", tokenGeneracion("no-es-uuid", "s"), "s"), false);
  });
});
