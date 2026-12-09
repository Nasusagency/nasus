import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { limpiarHistorial, MAX_TEXTO, MAX_TURNOS } from "@/lib/admin/ia/core";

test("limpiarHistorial: alterna, termina con la persona y recorta", () => {
  assert.equal(limpiarHistorial([]), null);
  assert.equal(limpiarHistorial("x"), null);
  assert.equal(limpiarHistorial([{ role: "user", content: "a" }, { role: "user", content: "b" }]), null);
  assert.equal(limpiarHistorial([{ role: "user", content: "a" }, { role: "assistant", content: "b" }]), null);
  assert.equal(limpiarHistorial([{ role: "system", content: "a" }]), null);
  const r = limpiarHistorial([{ role: "assistant", content: "hola" }, { role: "user", content: "x".repeat(MAX_TEXTO + 50) }]);
  assert.deepEqual(r?.map((t) => t.role), ["user"]);
  assert.equal(r?.[0].content.length, MAX_TEXTO);
  const largo = Array.from({ length: 41 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `m${i}` }));
  assert.ok((limpiarHistorial(largo)?.length ?? 0) <= MAX_TURNOS);
});

test("la API exige admin y mismo origen; la IA no tiene herramientas de envío ni borrado", () => {
  const api = readFileSync("app/api/admin/ia/route.ts", "utf8");
  assert.match(api, /if \(!\(await isAdminRequest\(req\)\)\) return new NextResponse\(null, \{ status: 404 \}\)/);
  assert.match(api, /origen !== new URL\(req\.url\)\.origin/);
  const h = readFileSync("lib/admin/ia/herramientas.ts", "utf8");
  assert.doesNotMatch(h, /\.delete\(|sendWhatsApp|enviarCorreo|\.update\(/);
  assert.match(h, /const mascara = /);
  const a = readFileSync("lib/admin/ia/agente.ts", "utf8");
  assert.match(a, /DATOS escritos por terceros/);
  assert.match(a, /feature: "admin_ia"/);
});

test("Configuración ya no trae tarifas ni template legal del flujo viejo", () => {
  assert.ok(!existsSync("app/admin/(shell)/configuracion/PricingConfig.tsx"));
  assert.ok(!existsSync("app/api/admin/pricing/route.ts"));
  assert.ok(!existsSync("app/api/admin/proposal-terms/route.ts"));
  assert.doesNotMatch(readFileSync("app/admin/(shell)/configuracion/page.tsx", "utf8"), /process\.env\.[A-Z_]+\s*\}/);
});
