import test from "node:test";
import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, verify } from "node:crypto";
import { cifrar, empujar, leerAparato, llavePublica, servicioConocido } from "@/lib/push/web-push";

process.env.ADMIN_JWT_SECRET = "pruebapruebapruebapruebaprueba12";
const b = (s: string) => Buffer.from(s, "base64url"), h = (a: Buffer, s: Buffer, i: Buffer | string, n: number) => Buffer.from(hkdfSync("sha256", a, s, i, n));

test("cifra igual que el ejemplo del estándar (RFC 8291, sección 5)", () => {
  const r = cifrar("When I grow up, I want to be a watermelon", { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" }, { privada: b("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"), sal: b("DGv6ra1nlYgDCS1FRnbzlw") });
  assert.equal(r.toString("base64url"), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});

/** Un celular de mentiras: puede abrir lo que le llega. */
function celular() {
  const e = createECDH("prime256v1"); e.generateKeys(); const auth = Buffer.from("0123456789abcdef");
  return { a: { endpoint: "https://updates.push.services.mozilla.com/wpush/v2/prueba", p256dh: e.getPublicKey().toString("base64url"), auth: auth.toString("base64url") },
    abre(x: Buffer) {
      const sal = x.subarray(0, 16), suya = x.subarray(21, 86), ikm = h(e.computeSecret(suya), auth, Buffer.concat([Buffer.from("WebPush: info\0"), e.getPublicKey(), suya]), 32), c = x.subarray(86);
      const d = createDecipheriv("aes-128-gcm", h(ikm, sal, "Content-Encoding: aes128gcm\0", 16), h(ikm, sal, "Content-Encoding: nonce\0", 12)); d.setAuthTag(c.subarray(-16));
      const t = Buffer.concat([d.update(c.subarray(0, -16)), d.final()]); assert.equal(t.at(-1), 2); return JSON.parse(t.subarray(0, -1).toString("utf8")) as unknown;
    } };
}
test("lo que se manda llega firmado y solo ese celular lo abre", async () => {
  const c = celular(), real = globalThis.fetch; let pedido: { url: string; o: RequestInit } | null = null, estado = 201;
  globalThis.fetch = (async (url: string, o: RequestInit) => { pedido = { url, o }; return new Response(null, { status: estado }); }) as typeof fetch;
  try {
    assert.equal(await empujar(c.a, { t: "Don Rubén", c: "¿Ya terminaste? «ñ»" }, { segundos: 40.4, urge: true, tema: "jefe" }), "ok");
    const { url, o } = pedido!, enc = o.headers as Record<string, string>; assert.equal(url, c.a.endpoint); assert.equal(o.redirect, "manual"); assert.equal(enc.ttl, "40"); assert.equal(enc.urgency, "high"); assert.equal(enc.topic, "jefe");
    assert.deepEqual(c.abre(Buffer.from(o.body as Uint8Array)), { t: "Don Rubén", c: "¿Ya terminaste? «ñ»" });
    assert.throws(() => celular().abre(Buffer.from(o.body as Uint8Array)), "otro celular no lo puede abrir");
    const [, jwt, k] = /^vapid t=(.+), k=(.+)$/.exec(enc.authorization)!, [cab, cuerpo, firma] = jwt.split("."), q = b(k), datos = JSON.parse(b(cuerpo).toString()) as { aud: string; exp: number; sub: string };
    assert.equal(k, llavePublica()); assert.equal(q.length, 65); assert.equal(datos.aud, "https://updates.push.services.mozilla.com"); assert.ok(datos.exp > Date.now() / 1000 && datos.exp < Date.now() / 1000 + 86_400);
    const publica = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: q.subarray(1, 33).toString("base64url"), y: q.subarray(33).toString("base64url") } });
    assert.ok(verify("sha256", Buffer.from(`${cab}.${cuerpo}`), { key: publica, dsaEncoding: "ieee-p1363" }, b(firma)));
    estado = 410; assert.equal(await empujar(c.a, {}, { segundos: 1 }), "muerto"); estado = 403; assert.equal(await empujar(c.a, {}, { segundos: 0 }), "falla"); assert.equal((pedido!.o.headers as Record<string, string>).ttl, "1", "Apple no acepta cero"); assert.ok((pedido!.o.headers as Record<string, string>).authorization === enc.authorization, "la firma se reusa"); estado = 500; assert.equal(await empujar(c.a, {}, { segundos: 1 }), "falla");
    // A una dirección que no es de un navegador ni se le toca la puerta.
    pedido = null; assert.equal(await empujar({ ...c.a, endpoint: "https://169.254.169.254/x" }, {}, { segundos: 1 }), "muerto"); assert.equal(pedido, null);
  } finally { globalThis.fetch = real; }
});

test("solo se aceptan direcciones de los servicios de avisos y llaves bien formadas", () => {
  for (const u of ["https://fcm.googleapis.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/Qx", "https://wns2-by3p.notify.windows.com/w/?token=x"]) assert.ok(servicioConocido(u), u);
  for (const u of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.malo.com/x", "https://malo.com/fcm.googleapis.com", "https://fcm.googleapis.com:8443/x", "https://yo@fcm.googleapis.com/x", "https://push.apple.com.malo.mx/", "https://localhost/x", "https://10.0.0.1/x", "", "x", `https://fcm.googleapis.com/${"a".repeat(1000)}`]) assert.ok(!servicioConocido(u), u);
  const { a } = celular(), ok = { endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }; assert.deepEqual(leerAparato(ok), a);
  for (const x of [null, "x", {}, { endpoint: a.endpoint }, { ...ok, keys: { p256dh: "corta", auth: a.auth } }, { ...ok, keys: { p256dh: a.p256dh, auth: "'; drop table" } }, { ...ok, endpoint: "https://malo.com/x" }]) assert.equal(leerAparato(x), null);
});
