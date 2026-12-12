import { test } from "node:test";
import assert from "node:assert/strict";
import { REDES, esRedId, redIncluida, redesDe, claveVault, limpiarCuentaId, limpiarNombre, ERRORES_REDES } from "../lib/asistente/redes";
import { leerEstado, nuevoEstado, desafioPkce } from "../lib/asistente/redes-estado";
import { esServicioId, esServicioRed, NOMBRE_SERVICIO } from "../lib/asistente/conexiones";
import { modulosActivos } from "../lib/asistente/modulos";

const S = "secreto-de-prueba-0123456789";
const ESP = "0f8fad5b-d9cb-469f-a165-70867728950e";

test("redes: catálogo, planes y módulo", () => {
  assert.deepEqual(REDES.map((r) => r.id), ["facebook", "instagram", "threads", "youtube", "tiktok", "x", "linkedin", "pinterest"]);
  assert.deepEqual(redesDe("meta"), ["facebook", "instagram"]);
  assert.equal(redIncluida("basica", "facebook"), false);
  assert.equal(redIncluida("pro", "instagram"), true);
  assert.equal(redIncluida("pro", "tiktok"), false);
  assert.equal(redIncluida("promax", "pinterest"), true);
  assert.ok(modulosActivos("pro", {}).includes("redes"));
  assert.ok(!modulosActivos("basica", {}).includes("redes"));
  assert.ok(!modulosActivos("pro", { redes: false }).includes("redes"));
  assert.equal(esRedId("myspace"), false);
});

test("redes: «Avísame» usa servicios red_* separados", () => {
  assert.equal(esServicioRed("red_tiktok"), true);
  assert.equal(esServicioRed("red_myspace"), false);
  assert.equal(esServicioId("red_x"), true);
  assert.equal(NOMBRE_SERVICIO.red_linkedin, "LinkedIn");
});

test("redes: state no lleva datos del negocio y se valida con la cookie", () => {
  const e = nuevoEstado(S, { espacioId: ESP, miembroId: null, proveedor: "google" }, 1_000);
  assert.ok(!e.state.includes(ESP.slice(0, 8)));
  const ok = leerEstado(S, e.state, e.cookie, "google", 2_000);
  assert.equal(ok?.e, ESP);
  assert.equal(ok?.v, e.verificador);
  // Otro proveedor, vencido, otra cookie, firma alterada o secreto distinto: nada.
  assert.equal(leerEstado(S, e.state, e.cookie, "meta", 2_000), null);
  assert.equal(leerEstado(S, e.state, e.cookie, "google", 1_000 + 11 * 60_000), null);
  const otro = nuevoEstado(S, { espacioId: ESP, miembroId: null, proveedor: "google" }, 1_000);
  assert.equal(leerEstado(S, e.state, otro.cookie, "google", 2_000), null);
  assert.equal(leerEstado(S, e.state + "x", e.cookie, "google", 2_000), null);
  assert.equal(leerEstado("otro-secreto", e.state, e.cookie, "google", 2_000), null);
  assert.equal(leerEstado(S, null, e.cookie, "google", 2_000), null);
  // Cookie con cuerpo cambiado (otro espacio) sin volver a firmar.
  const [cuerpo, firma] = e.cookie.split(".");
  const falso = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(cuerpo, "base64url").toString()), e: "11111111-1111-1111-1111-111111111111" })).toString("base64url");
  assert.equal(leerEstado(S, e.state, `${falso}.${firma}`, "google", 2_000), null);
  assert.throws(() => nuevoEstado("", { espacioId: ESP, miembroId: null, proveedor: "x" }));
});

test("redes: PKCE S256 y limpieza de datos", () => {
  // Vector de RFC 7636.
  assert.equal(desafioPkce("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  assert.equal(claveVault(ESP, "x", "123"), `${ESP}:x:123`);
  assert.equal(limpiarCuentaId("17841400000000000"), "17841400000000000");
  assert.equal(limpiarCuentaId("../etc"), null);
  assert.equal(limpiarCuentaId("a:b"), null);
  assert.equal(limpiarNombre("  Mi\u0000 Tienda  "), "Mi Tienda");
  assert.equal(limpiarNombre(""), null);
  assert.ok(ERRORES_REDES.cancelado);
});

test("redes: solo se conecta lo encendido en ASISTENTE_REDES y con llaves", async () => {
  const { configurado, urlAutorizar, redirectUri } = await import("../lib/asistente/redes-oauth");
  const antes = { ...process.env };
  try {
    process.env.ASISTENTE_REDES = "google,x";
    process.env.GOOGLE_OAUTH_CLIENT_ID = "gid"; process.env.GOOGLE_OAUTH_CLIENT_SECRET = "gsec";
    delete process.env.X_CLIENT_ID; delete process.env.X_CLIENT_SECRET;
    process.env.META_APP_ID = "mid"; process.env.META_APP_SECRET = "msec";
    assert.equal(configurado("google"), true);
    assert.equal(configurado("x"), false, "sin llaves");
    assert.equal(configurado("meta"), false, "con llaves pero sin encender");
    process.env.ASISTENTE_REDES = "google,x,meta";
    assert.equal(configurado("meta"), false, "Meta sin configuración de Login for Business");
    process.env.META_REDES_CONFIG_ID = "123";
    assert.equal(configurado("meta"), true);
    assert.equal(new URL(urlAutorizar("meta", "s", "v")).searchParams.get("config_id"), "123");
    const u = new URL(urlAutorizar("google", "st.ate", "verificador"));
    assert.equal(u.searchParams.get("code_challenge"), desafioPkce("verificador"));
    assert.equal(u.searchParams.get("access_type"), "offline");
    assert.equal(u.searchParams.get("redirect_uri"), redirectUri("google"));
    assert.ok(redirectUri("meta").endsWith("/api/asistente/redes/callback/meta"));
    assert.throws(() => urlAutorizar("x", "s", "v"));
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in antes)) delete process.env[k];
    Object.assign(process.env, antes);
  }
});
