import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { enmascararCuenta, estadoConexion, limpiarDato, limpiarNota } from "@/lib/asistente/conexiones";
import { menuTablero } from "@/lib/asistente/menu-tablero";
import { puedeVer } from "@/lib/asistente/roles";

test("limpiarDato: Meta y Google se validan; TikTok/ChatGPT no llevan dato", () => {
  assert.equal(limpiarDato("meta_ads", "act_1234567890"), "1234567890");
  assert.equal(limpiarDato("meta_ads", ""), undefined);
  assert.equal(limpiarDato("meta_ads", "abc"), undefined);
  assert.equal(limpiarDato("google_ads", "123-456-7890"), "1234567890");
  assert.equal(limpiarDato("google_ads", "123"), undefined);
  assert.equal(limpiarDato("tiktok_ads", "x"), null);
  assert.equal(limpiarNota("a\u0000b   c".padEnd(400, "x")).length, 300);
});

test("estadoConexion: la cuenta guardada por la agencia manda; el error solo marca su plataforma", () => {
  assert.equal(estadoConexion("meta_ads", {}, null), "sin_conectar");
  assert.equal(estadoConexion("meta_ads", {}, { estado: "solicitada" }), "solicitada");
  assert.equal(estadoConexion("meta_ads", { meta_ad_account_id: "123" }, { estado: "solicitada" }), "conectada");
  assert.equal(estadoConexion("meta_ads", { meta_ad_account_id: "123", anuncios_error: "google:auth" }, null), "conectada");
  assert.equal(estadoConexion("google_ads", { google_ads_customer_id: "1234567890", anuncios_error: "google:auth" }, null), "con_error");
  assert.equal(estadoConexion("tiktok_ads", {}, { estado: "atendida" }), "conectada");
  assert.equal(estadoConexion("meta_ads", {}, { estado: "atendida" }), "sin_conectar");
  assert.equal(enmascararCuenta("1234567890"), "•••7890");
});

test("Conexiones: dueño y encargado, no equipo; siempre antes de Ajustes", () => {
  const T = "c".repeat(64);
  const m = menuTablero(T, "pro", {}, { tablas: false }).filter((i) => !i.bloqueado);
  assert.deepEqual(m.slice(-2).map((i) => i.id), ["conexiones", "ajustes"]);
  assert.ok(!puedeVer("equipo", "conexiones"));
  assert.ok(puedeVer("encargado", "conexiones"));
});

test("la API nunca conecta sola: solo guarda la solicitud; la agencia la da de alta", () => {
  const api = readFileSync("app/api/asistente/[token]/conexiones/route.ts", "utf8");
  assert.match(api, /await accesoApi\(token, espacio\)/);
  assert.match(api, /quien\.via === "soporte" \|\| !puede\(quien\.rol, "modulos"\)/);
  assert.doesNotMatch(api, /conectarCuentas|meta_ad_account_id/);
  const st = readFileSync("lib/asistente/conexiones-store.ts", "utf8");
  assert.doesNotMatch(st, /update\(\{ meta_ad_account_id/);
});
