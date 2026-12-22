import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { aceptaTipo, largoX, paraX, partesLinkedIn, pasoPublica, textoError, tituloDe } from "../lib/asistente/publicaciones";
import { vencimiento } from "../lib/asistente/redes";
import { pasoOtra, type Entrada } from "../lib/asistente/publicar-otras";

test("X: cuenta como X y recorta sin pasarse", () => {
  assert.equal(largoX("hola"), 4);
  assert.equal(largoX("ñandú ¡sí!"), 10);
  assert.equal(largoX("🎄"), 2);
  assert.equal(largoX("👨‍👩‍👧"), 2);
  assert.equal(largoX("ve https://nasus.mx/articulos/un-titulo-largo"), 26);
  const base = "Pan recién hecho todos los días. ".repeat(8).trim();
  const sinTags = paraX(`${base} #pan #panaderia #guadalajara #mexico`);
  assert.ok(largoX(sinTags) <= 280);
  assert.ok(sinTags.startsWith(base));
  const largo = paraX("palabra ".repeat(100));
  assert.ok(largoX(largo) <= 280 && largo.endsWith("palabra…"));
  assert.ok(largoX(paraX("a".repeat(900))) <= 280);
  assert.equal(paraX("corto #hoy"), "corto #hoy");
});
test("título y LinkedIn", () => {
  assert.equal(tituloDe("#promo\nPan <dulce> de hoy #pan\notra", 100, "Video"), "Pan dulce de hoy");
  assert.equal(tituloDe("#a #b", 100, "Video"), "Video");
  assert.equal([...tituloDe("x".repeat(200), 100, "")].length, 100);
  assert.equal(partesLinkedIn("Hola (mundo) #pan * # 1"), "Hola \\(mundo\\) #pan \\* \\# 1");
});
test("qué acepta cada red y cuándo se guarda la marca de «intento»", () => {
  assert.equal(aceptaTipo("youtube", "imagen"), false);
  assert.equal(aceptaTipo("tiktok", "video"), true);
  assert.equal(aceptaTipo("x", "imagen"), true);
  assert.equal(pasoPublica("youtube", "video", "pendiente"), true);
  assert.equal(pasoPublica("x", "imagen", "pendiente"), false);
  assert.equal(pasoPublica("x", "imagen", "procesando"), true);
  assert.equal(pasoPublica("pinterest", "imagen", "pendiente"), true);
  assert.equal(pasoPublica("tiktok", "video", "procesando"), false);
  assert.equal(pasoPublica("instagram", "imagen", "pendiente"), false);
});
test("vencimientos y mensajes", () => {
  assert.equal(vencimiento({ access: "a", refresh: "r", expira: "2026-01-01" }), null);
  assert.equal(vencimiento({ access: "a", expira: "2026-01-01" }), "2026-01-01");
  assert.equal(vencimiento({ access: "a", refresh: "r", expira: "2026-01-01", caduca: "2026-03-01" }), "2026-03-01");
  assert.match(textoError("x_vencido"), /X venció/);
  assert.match(textoError("tiktok_spam_risk_too_many_pending_share"), /bandeja/);
  assert.match(textoError("linkedin_403"), /permiso/);
});

const entrada = (red: Entrada["d"]["red"], tipo: "imagen" | "video", extra: Partial<Entrada["d"]> = {}): Entrada => ({
  d: { cuenta: "c", red, cuenta_id: "abc", nombre: null, estado: "pendiente", ...extra }, token: "tok", tipo, texto: "Hola\n#pan", medio: "https://x.supabase.co/f.jpg", leer: async () => ({ bytes: Buffer.from("12345"), mime: tipo === "video" ? "video/mp4" : "image/jpeg" }) });
function simular(resp: Array<[RegExp, object | null, Record<string, string>?, number?]>) {
  const urls: string[] = [], real = globalThis.fetch;
  globalThis.fetch = (async (u: string, init?: RequestInit) => {
    urls.push(`${init?.method ?? "GET"} ${u}`);
    const r = resp.find(([re]) => re.test(u));
    return new Response(r?.[1] ? JSON.stringify(r[1]) : null, { status: r?.[3] ?? 200, headers: r?.[2] });
  }) as typeof fetch;
  return { urls, fin: () => { globalThis.fetch = real; } };
}
test("cada red: pasos en orden y ningún token en las direcciones", async () => {
  const s = simular([
    [/upload\/youtube.*resumable/, {}, { location: "https://www.googleapis.com/upload/sesion" }], [/upload\/sesion/, { id: "abcdefghijk" }],
    [/media\/upload$/, { data: { id: "77" } }], [/2\/tweets/, { data: { id: "99" } }],
    [/images\?action/, { value: { image: "urn:li:image:A1", uploadUrl: "https://www.linkedin.com/dms/subir" } }], [/dms\/subir/, null], [/rest\/posts/, null, { "x-restli-id": "urn:li:share:5" }, 201],
    [/v5\/boards/, { items: [{ id: "8", name: "Mi tablero" }] }], [/v5\/pins/, { id: "55" }],
    [/inbox\/video\/init/, { data: { publish_id: "v_inbox_1", upload_url: "https://open-upload.tiktokapis.com/x" }, error: { code: "ok" } }], [/open-upload/, null, {}, 201], [/status\/fetch/, { data: { status: "SEND_TO_USER_INBOX" }, error: { code: "ok" } }],
  ]);
  try {
    assert.deepEqual(await pasoOtra(entrada("youtube", "video")), { estado: "publicada", ref: "abcdefghijk", url: "https://www.youtube.com/watch?v=abcdefghijk" });
    assert.deepEqual(await pasoOtra(entrada("x", "imagen")), { estado: "procesando", contenedor: "77", seguir: true });
    assert.equal((await pasoOtra(entrada("x", "imagen", { estado: "procesando", contenedor: "77" })) as { url: string }).url, "https://x.com/i/web/status/99");
    assert.deepEqual(await pasoOtra(entrada("linkedin", "imagen")), { estado: "procesando", contenedor: "urn:li:image:A1", seguir: true });
    assert.equal((await pasoOtra(entrada("linkedin", "imagen", { estado: "procesando", contenedor: "urn:li:image:A1" })) as { ref: string }).ref, "urn:li:share:5");
    assert.equal((await pasoOtra(entrada("pinterest", "imagen")) as { url: string }).url, "https://www.pinterest.com/pin/55/");
    assert.deepEqual(await pasoOtra(entrada("tiktok", "video")), { estado: "procesando", contenedor: "v_inbox_1" });
    assert.equal((await pasoOtra(entrada("tiktok", "video", { estado: "procesando", contenedor: "v_inbox_1" }))).estado, "publicada");
    assert.ok(s.urls.every((u) => !u.includes("tok&") && !/access_token/.test(u)));
  } finally { s.fin(); }
});
test("una red que manda subir el archivo a otro dominio se rechaza", async () => {
  const s = simular([[/resumable/, {}, { location: "https://malo.example/robar" }]]);
  try {
    assert.deepEqual(await pasoOtra(entrada("youtube", "video")), { estado: "error", error: "youtube_sin_id" });
    assert.ok(!s.urls.some((u) => u.includes("malo")));
  } finally { s.fin(); }
  const t = simular([[/./, { error: { code: 1 } }, {}, 401]]);
  try { assert.deepEqual(await pasoOtra(entrada("x", "imagen")), { estado: "error", error: "x_401" }); } finally { t.fin(); }
});
test("el reloj retoma a los 4 min: la función nunca vive más que eso", () => {
  assert.match(fs.readFileSync("app/api/internal/asistente/redes/publicar/route.ts", "utf8"), /maxDuration = 240/);
  const s = fs.readFileSync("lib/asistente/publicaciones-store.ts", "utf8");
  assert.match(s, /ahora - 4 \* 60_000/);
  assert.match(s, /inicio \+ 140_000/);
});
