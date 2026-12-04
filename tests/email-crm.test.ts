import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { conFirma, firmaAHtml, FIRMA_DEFAULT, enmascararCorreo, firmarBaja, motivoParaOmitir, primerNombre, rellenar, textoAHtml, verificarBaja, type ContextoEnvio } from "@/lib/email/core";
import { validarPlantillaCorreo } from "@/lib/email/plantillas";

const base: ContextoEnvio = { categoria: "marketing", plantillaActiva: true, correoValido: true, permiso: "granted", enviadosHoy: 0, tope: 100 };

describe("correos del CRM", () => {
  test("marketing solo sale con permiso; la baja se respeta en todo", () => {
    assert.equal(motivoParaOmitir(base), null);
    assert.equal(motivoParaOmitir({ ...base, permiso: null }), "sin_permiso");
    assert.equal(motivoParaOmitir({ ...base, permiso: "revoked" }), "baja");
    assert.equal(motivoParaOmitir({ ...base, categoria: "transaccional", permiso: null }), null);
    assert.equal(motivoParaOmitir({ ...base, categoria: "transaccional", permiso: "revoked" }), "baja");
  });

  test("plantilla apagada, correo inválido y tope diario frenan el envío", () => {
    assert.equal(motivoParaOmitir({ ...base, plantillaActiva: false }), "plantilla_inactiva");
    assert.equal(motivoParaOmitir({ ...base, correoValido: false }), "sin_correo");
    assert.equal(motivoParaOmitir({ ...base, enviadosHoy: 100 }), "tope_diario");
    assert.equal(motivoParaOmitir({ ...base, enviadosHoy: 99 }), null);
  });

  test("rellena variables, deja vacío lo desconocido y escapa el HTML", () => {
    assert.equal(rellenar("Hola {{nombre}} de {{ empresa }} {{otra}}", { nombre: "Ana", empresa: "ACME" }), "Hola Ana de ACME ");
    assert.equal(primerNombre("  Ana María López "), "Ana");
    const html = textoAHtml("Hola <b>x</b>\n\nSegundo\nrenglón", { texto: "Aviso.", enlace: "https://nasus.mx/baja?t=a\"b" });
    assert.ok(!html.includes("<b>"));
    assert.ok(html.includes("&lt;b&gt;"));
    assert.ok(html.includes("<br>"));
    assert.ok(!html.includes('t=a"b'));
  });

  test("el enlace de baja se firma, no se puede alterar y no caduca", () => {
    const t = firmarBaja("Ana@Example.com", "c1", "secreto-largo");
    assert.deepEqual(verificarBaja(t, "secreto-largo"), { correo: "ana@example.com", contactId: "c1" });
    assert.equal(verificarBaja(t, "otro-secreto"), null);
    const [payload, sig] = t.split(".");
    const otro = Buffer.from(JSON.stringify({ e: "victima@example.com", c: null })).toString("base64url");
    assert.equal(verificarBaja(`${otro}.${sig}`, "secreto-largo"), null);
    assert.equal(verificarBaja(`${payload}.x`, "secreto-largo"), null);
    assert.equal(verificarBaja("basura", "secreto-largo"), null);
    assert.equal(verificarBaja(t, ""), null);
    assert.equal(enmascararCorreo("ana@example.com"), "a**@example.com");
  });

  test("valida plantillas: identificador, variables permitidas y largos", () => {
    assert.deepEqual(validarPlantillaCorreo({ slug: "seguimiento_1", nombre: "S", categoria: "marketing", asunto: "Hola {{nombre}}", cuerpo: "Texto {{empresa}}" }, true), []);
    assert.ok(validarPlantillaCorreo({ slug: "Mal Id", nombre: "S", categoria: "marketing", asunto: "a", cuerpo: "b" }, true).length);
    assert.ok(validarPlantillaCorreo({ asunto: "Hola {{telefono}}" }, false).length);
    assert.ok(validarPlantillaCorreo({ cuerpo: "" }, false).length);
  });
});

describe("firma de correos", () => {
  test("se agrega al texto plano y se omite si está vacía", () => {
    assert.equal(conFirma("Hola", "Equipo\nnasus.mx"), "Hola\n\nEquipo\nnasus.mx");
    assert.equal(conFirma("Hola", "  "), "Hola");
    assert.equal(conFirma("Hola", null), "Hola");
  });
  test("en HTML escapa y enlaza el dominio", () => {
    const h = firmaAHtml(FIRMA_DEFAULT);
    assert.match(h, /href="https:\/\/nasus\.mx"/);
    assert.match(h, /Soluciones tecnológicas artesanales<br>/);
    assert.ok(!firmaAHtml("<script>x</script>").includes("<script>"));
    assert.equal(firmaAHtml(""), "");
  });
  test("textoAHtml la coloca antes del pie de baja", () => {
    const h = textoAHtml("Hola", { texto: "Aviso.", enlace: "https://nasus.mx/baja?t=a" }, "Equipo");
    assert.ok(h.indexOf("Equipo") < h.indexOf("Darme de baja"));
  });
});
