import test from "node:test";
import assert from "node:assert/strict";
import { estimarCostoUsd } from "@/lib/consumo/precios";
import { usoAnthropic } from "@/lib/consumo/log";

test("costo estimado por tokens según el modelo", () => {
  // Haiku 4.5: 1 USD/M entrada, 5 USD/M salida -> 1000 in + 500 out = 0.0035
  assert.equal(estimarCostoUsd("claude-haiku-4-5-20251001", { input: 1000, output: 500 }), 0.0035);
  assert.equal(estimarCostoUsd("claude-haiku-5-5", { input: 1000, output: 500 }), 0.00035);
  // la caché se cobra a su propia tarifa (lectura 0.10 USD/M)
  assert.equal(estimarCostoUsd("claude-haiku-4-5-20251001", { input: 0, output: 0, cacheRead: 1_000_000 }), 0.1);
  assert.equal(estimarCostoUsd("openai/gpt-oss-120b", { input: 1_000_000, output: 1_000_000 }), 0.9);
});

test("un modelo sin precio no inventa costo", () => {
  assert.equal(estimarCostoUsd("modelo-desconocido", { input: 1000, output: 1000 }), null);
});

test("usoAnthropic normaliza nulos y valores raros a enteros no negativos", () => {
  assert.deepEqual(usoAnthropic({ input_tokens: 10.6, output_tokens: null, cache_read_input_tokens: -5, cache_creation_input_tokens: undefined }), { input: 11, output: 0, cacheRead: 0, cacheWrite: 0 });
  assert.deepEqual(usoAnthropic(undefined), { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
});
