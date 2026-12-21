import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { claveLimite, ipDe, permitirUso, tomarEnMemoria } from "@/lib/seguridad/limites";
import { modoLlaveStripe, secretoWebhookValido } from "@/lib/asistente/stripe-core";

test("el contador en memoria corta en el tope y se libera al vencer la ventana", () => {
  const t = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(tomarEnMemoria("k1", 3, 1000, t), true);
  assert.equal(tomarEnMemoria("k1", 3, 1000, t + 999), false);
  assert.equal(tomarEnMemoria("k2", 3, 1000, t), true, "otra clave no se ve afectada");
  assert.equal(tomarEnMemoria("k1", 3, 1000, t + 1000), true);
});

test("la clave no contiene la IP ni el número, y cambia por ruta, sujeto y día", async () => {
  const dia = Date.UTC(2026, 11, 21, 12);
  const a = await claveLimite("contacto", "203.0.113.7", dia);
  assert.match(a, /^[0-9a-f]{40}$/);
  assert.equal(a, await claveLimite("contacto", "203.0.113.7", dia + 1000));
  const otras = await Promise.all([claveLimite("voz", "203.0.113.7", dia), claveLimite("contacto", "203.0.113.8", dia), claveLimite("contacto", "203.0.113.7", dia + 86_400_000)]);
  assert.equal(new Set([a, ...otras]).size, 4);
});

test("sin base configurada sigue frenando con la memoria", async () => {
  const antes = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const r: boolean[] = [];
    for (let i = 0; i < 4; i++) r.push(await permitirUso("prueba", "x", 2, 60_000));
    assert.deepEqual(r, [true, true, false, false]);
  } finally { if (antes !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = antes; }
});

test("ipDe prefiere la IP que pone Vercel", () => {
  assert.equal(ipDe(new Headers({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2" })), "1.1.1.1");
  assert.equal(ipDe(new Headers({ "x-forwarded-for": "2.2.2.2, 3.3.3.3" })), "2.2.2.2");
  assert.equal(ipDe(new Headers()), "desconocida");
});

test("las rutas que cobran, usan IA o revisan contraseñas usan el límite persistente", () => {
  for (const r of ["validate", "validate-photo", "facturas/extract", "assistant", "contact", "asistente/registro", "asistente/demo", "asistente/[token]/pagar", "asistente/[token]/acceso"]) {
    const src = readFileSync(`app/api/${r}/route.ts`, "utf8");
    assert.match(src, /await permitirUso\(/, r);
    assert.doesNotMatch(src, /new Map</, `${r}: contador en memoria`);
  }
  assert.match(readFileSync("app/api/whatsapp/webhook/route.ts", "utf8"), /!\(await checkRateLimit\(/);
});

test("no quedan rutas de prueba ni el experimento de Zoho", () => {
  const rutas = readdirSync("app/api").filter((d) => d.startsWith("test-") || d === "backstage");
  assert.deepEqual(rutas, []);
  assert.equal(JSON.parse(readFileSync(join("package.json"), "utf8")).dependencies.xlsx, undefined);
});

test("la migración deja la tabla y la función solo para el servidor", () => {
  const sql = readFileSync("supabase/migrations/0090_limites_uso.sql", "utf8");
  assert.match(sql, /enable row level security/);
  assert.doesNotMatch(sql, /create policy/i);
  assert.match(sql, /revoke all on function public\.limite_tomar\(text, integer, integer\) from public, anon, authenticated/);
});

test("Configuración distingue la clave de Stripe real, la de prueba y una equivocada", () => {
  // Armadas en partes: son ejemplos, no claves.
  const c = (a: string, b: string) => `${a}_${b}_ejemplo`;
  assert.equal(modoLlaveStripe(` ${c("sk", "live")} `), "real");
  assert.equal(modoLlaveStripe(c("rk", "live")), "real");
  assert.equal(modoLlaveStripe(c("sk", "test")), "prueba");
  assert.equal(modoLlaveStripe(c("pk", "live")), "no_valida");
  assert.equal(modoLlaveStripe("whsec_ejemplo"), "no_valida");
  assert.equal(modoLlaveStripe(""), "falta");
  assert.equal(secretoWebhookValido("whsec_ejemplo"), true);
  assert.equal(secretoWebhookValido(c("sk", "live")), false);
  const pagina = readFileSync("app/admin/(shell)/configuracion/page.tsx", "utf8");
  assert.doesNotMatch(pagina, /\{process\.env\.STRIPE/, "nunca se muestra el valor");
});
