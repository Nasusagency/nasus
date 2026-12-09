import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canonicoNumero, ALTA_VIGENCIA_MS, ALTA_WEB_VIGENCIA_MS } from "@/lib/asistente/core";

test("registro web: número canónico y vigencia mayor que la del alta por chat", () => {
  assert.equal(canonicoNumero("33 1234 5678"), "523312345678");
  assert.equal(canonicoNumero("123"), "");
  assert.ok(ALTA_WEB_VIGENCIA_MS > ALTA_VIGENCIA_MS);
});

test("registro web: exige aceptar privacidad y está apagado con la demo", () => {
  const src = readFileSync("app/api/asistente/registro/route.ts", "utf8");
  assert.match(src, /acepto !== true/);
  assert.match(src, /ASISTENTE_DEMO_WEB !== "true"/);
  assert.ok(!/console\.(log|error)\([^)]*numero/.test(src));
});
