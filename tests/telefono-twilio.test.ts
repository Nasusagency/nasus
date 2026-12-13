import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { aE164, siguienteEstado, twimlPuente } from "@/lib/telefono/twilio-core";
import { firmaTwilio, firmaTwilioValida } from "@/lib/telefono/twilio-firma";

test("aE164: México en sus formas y otros países con +", () => {
  assert.equal(aE164("33 1234 5678"), "+523312345678");
  assert.equal(aE164("523312345678"), "+523312345678");
  assert.equal(aE164("5213312345678"), "+523312345678");
  assert.equal(aE164("+1 415 555 0100"), "+14155550100");
  assert.equal(aE164("123"), null);
});

test("firma de Twilio: URL + parámetros ordenados por nombre, HMAC-SHA1 base64", () => {
  const url = "https://mycompany.com/myapp.php?foo=1&bar=2";
  const params = { To: "+18005551212", CallSid: "CA1234567890ABCDE", Digits: "1234" };
  const esperado = createHmac("sha1", "12345").update(`${url}CallSidCA1234567890ABCDEDigits1234To+18005551212`).digest("base64");
  assert.equal(firmaTwilio(url, params, "12345"), esperado);
  assert.ok(firmaTwilioValida(url, params, "12345", esperado));
  assert.ok(!firmaTwilioValida(url, { ...params, Digits: "9" }, "12345", esperado));
  assert.ok(!firmaTwilioValida(url, params, "12345", null));
});

test("TwiML escapa y marca con el número de Twilio", () => {
  const t = twimlPuente("+523312345678", "+523300000000", "https://nasus.mx/api/twilio/voz/estado?id=x&p=lead&t=y");
  assert.match(t, /<Dial callerId="\+523300000000"/);
  assert.match(t, /id=x&amp;p=lead&amp;t=y/);
  assert.match(t, /<Number [^>]*>\+523312345678<\/Number>/);
});

test("estados: puente completo, no contestó y nunca reabre", () => {
  let e = siguienteEstado("iniciando", "admin", "ringing");
  assert.equal(e, "llamando_a_ti");
  e = siguienteEstado(e, "admin", "in-progress"); assert.equal(e, "conectando");
  e = siguienteEstado(e, "lead", "in-progress"); assert.equal(e, "en_curso");
  e = siguienteEstado(e, "lead", "completed"); assert.equal(e, "terminada");
  assert.equal(siguienteEstado(e, "admin", "ringing"), "terminada");
  assert.equal(siguienteEstado("conectando", "lead", "no-answer"), "no_contesto");
  assert.equal(siguienteEstado("conectando", "admin", "completed", "busy"), "ocupado");
  assert.equal(siguienteEstado("llamando_a_ti", "admin", "no-answer"), "cancelada");
});
