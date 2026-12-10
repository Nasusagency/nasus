import { test } from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strToU8, zipSync, strFromU8 } from "fflate";
import { correoConDominio } from "@/lib/asistente/conexiones";
import { estadoDe, registrosDe } from "@/lib/asistente/correo-dominio";
import { pluginWordpress } from "@/lib/asistente/plugin-wordpress";
import { remitenteNegocio } from "@/lib/asistente/leads";

test("correo con dominio: propio sí; gratuitos y dominios de Nasus no", () => {
  assert.deepEqual(correoConDominio(" Ventas@MiTienda.com.mx "), { correo: "ventas@mitienda.com.mx", dominio: "mitienda.com.mx" });
  assert.equal(correoConDominio("yo@gmail.com"), "gratuito");
  assert.equal(correoConDominio("yo@hotmail.com"), "gratuito");
  assert.equal(correoConDominio("x@nasus.online"), "reservado");
  assert.equal(correoConDominio("x@envios.nasus.mx"), "reservado");
  assert.equal(correoConDominio("no-es-correo"), "invalido");
});

test("registros de Resend: solo los campos esperados, recortados; estado mapeado", () => {
  const r = registrosDe({ records: [
    { record: "SPF", type: "MX", name: "send", value: "feedback-smtp.us-east-1.amazonses.com", priority: 10, status: "verified", extra: "<script>" },
    { type: "TXT", name: "resend._domainkey", value: "p=MIGf".padEnd(2000, "A"), status: "pending" },
    { type: "TXT", name: "sin valor" },
  ] });
  assert.equal(r.length, 2);
  assert.deepEqual(Object.keys(r[0]).sort(), ["listo", "nombre", "prioridad", "tipo", "valor"]);
  assert.equal(r[0].listo, true);
  assert.equal(r[1].prioridad, null);
  assert.equal(r[1].valor.length, 1000);
  assert.deepEqual(registrosDe(null), []);
  assert.equal(estadoDe("verified"), "verificado");
  assert.equal(estadoDe("failed"), "fallido");
  assert.equal(estadoDe("temporary_failure"), "pendiente");
});

test("remitente: verificado sale de su dirección con su nombre; si no, vía Nasus", () => {
  assert.equal(remitenteNegocio("Tienda \"Lupita\"", "ventas@lupita.mx", true), '"Tienda Lupita" <ventas@lupita.mx>');
  assert.equal(remitenteNegocio("Tienda", "Nasus <news@nasus.online>"), '"Tienda vía Nasus" <news@nasus.online>');
});

test("plugin de WordPress: encola el botón con la clave y valida entradas", () => {
  const php = pluginWordpress("https://nasus.mx/", "a".repeat(24));
  assert.match(php, /^<\?php/);
  assert.match(php, /Plugin Name: Nasus · Contáctanos/);
  assert.match(php, /'https:\/\/nasus\.mx\/api\/f\/a{24}\/boton'/);
  assert.match(php, /defined\('ABSPATH'\)/);
  assert.throws(() => pluginWordpress("https://nasus.mx", "x'; echo 1;"));
  assert.throws(() => pluginWordpress("javascript:alert(1)", "a".repeat(24)));
  const zip = zipSync({ "nasus-contacto/nasus-contacto.php": strToU8(php) });
  assert.equal(strFromU8(unzipSync(zip)["nasus-contacto/nasus-contacto.php"]), php);
});

import { avisoPrivacidadNegocio } from "@/lib/asistente/privacidad-negocio";
import { codigoFormulario } from "@/lib/asistente/leads";

test("aviso de privacidad del negocio: responsable, casilla opcional, baja y contacto", () => {
  const a = avisoPrivacidadNegocio({ negocio: "Tienda <b>Lupita</b>\n", correo: "hola@lupita.mx", enlaceFormulario: "https://nasus.mx/f/x" });
  const todo = a.flatMap((s) => [s.titulo, ...s.parrafos]).join(" ");
  assert.match(todo, /Tienda b Lupita \/b es responsable/);
  assert.doesNotMatch(todo, /[<>]/);
  assert.match(todo, /nunca viene marcada/);
  assert.match(todo, /darte de baja/);
  assert.match(todo, /hola@lupita\.mx/);
  const sin = avisoPrivacidadNegocio({ negocio: "", correo: null, enlaceFormulario: "https://nasus.mx/f/x" }).flatMap((s) => s.parrafos).join(" ");
  assert.match(sin, /formulario de contacto \(https:\/\/nasus\.mx\/f\/x\)/);
});

test("el formulario para pegar enlaza el aviso del negocio y la casilla va sin marcar", () => {
  const html = codigoFormulario("https://nasus.mx/", "b".repeat(24), "Tienda");
  assert.match(html, /href="https:\/\/nasus\.mx\/f\/b{24}\/privacidad"/);
  assert.doesNotMatch(html, /checked/);
});
