import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assetLinks, huellasAndroid, prefijosDeCookies } from "@/lib/asistente/app";

const H = Array.from({ length: 32 }, () => "AB").join(":");

test("prefijos de cookies del tablero", () => {
  assert.deepEqual(prefijosDeCookies(["nasus_sesion_0123456789abcdef", "nasus_tablero_0123456789abcdef", "nasus_tablero_ffffffffffffffff", "otra", "nasus_sesion_XYZ"]), ["0123456789abcdef", "ffffffffffffffff"]);
});

test("assetlinks: sin huella válida no autoriza nada", () => {
  assert.deepEqual(huellasAndroid(`${H.toLowerCase()}, malo`), [H]);
  assert.deepEqual(assetLinks("mx.nasus.asistente", []), []);
  assert.deepEqual(assetLinks("no válido", [H]), []);
  const r = assetLinks("mx.nasus.asistente", [H]);
  assert.equal(r[0].target.package_name, "mx.nasus.asistente");
  assert.deepEqual(r[0].target.sha256_cert_fingerprints, [H]);
});

test("el lanzador revalida cada cookie y la app apunta a /app", () => {
  const p = readFileSync("app/app/page.tsx", "utf8");
  assert.match(p, /await identificar\(e\.token, e, jar\)/);
  const g = readFileSync("android/app/build.gradle.kts", "utf8");
  assert.match(g, /urlInicio = "https:\/\/\$sitio\/app"/);
  const m = readFileSync("android/app/src/main/AndroidManifest.xml", "utf8");
  assert.match(m, /android:autoVerify="true"/);
  assert.match(m, /android:pathPrefix="\/asistente\/"/);
  assert.match(readFileSync("android/.gitignore", "utf8"), /\*\.jks/);
});
