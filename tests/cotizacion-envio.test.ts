import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  AVISO_RESPUESTA_CADA_MS, debeAvisarRespuesta, mensajesBase, normalizarMensajes, opcionAceptada,
} from "@/lib/cotizaciones/core";

const ENLACE = "https://nasus.mx/propuesta/c-abcdefghijkl";

describe("opcionAceptada", () => {
  test("reconoce la frase de los términos con y sin acentos", () => {
    assert.equal(opcionAceptada("Acepto Opción B"), "B");
    assert.equal(opcionAceptada("hola, acepto la opcion a. gracias"), "A");
    assert.equal(opcionAceptada("Aceptamos opción C"), "C");
  });
  test("no inventa aceptaciones", () => {
    assert.equal(opcionAceptada("¿Qué incluye la opción B?"), null);
    assert.equal(opcionAceptada("acepto opción D"), null);
    assert.equal(opcionAceptada(null), null);
  });
});

describe("mensajes de envío", () => {
  test("el texto base lleva saludo, enlace y vigencia", () => {
    const m = mensajesBase({ nombre: "Ana", titulo: "Sitio web y visor", enlace: ENLACE, opciones: 2, vence: new Date("2026-12-20T18:00:00Z") });
    assert.match(m.asunto, /Sitio web y visor/);
    assert.match(m.correo, /^Hola Ana,/);
    assert.ok(m.correo.includes(ENLACE) && m.whatsapp.includes(ENLACE));
    assert.match(m.correo, /20 de diciembre/);
  });
  test("normalizar recorta y vuelve a poner el enlace si lo borraron", () => {
    const m = normalizarMensajes({ asunto: "  Hola\n mundo ", correo: "Sin enlace", whatsapp: "x".repeat(5000) }, ENLACE);
    assert.equal(m.asunto, "Hola mundo");
    assert.ok(m.correo.endsWith(ENLACE));
    assert.ok(m.whatsapp.length <= 1500 + ENLACE.length + 1);
    assert.deepEqual(normalizarMensajes(null, ENLACE), { asunto: "", correo: "", whatsapp: "" });
  });
});

describe("aviso de respuesta", () => {
  const ahora = new Date("2026-12-04T12:00:00Z");
  test("primera respuesta avisa; luego espera 6 h salvo que acepte", () => {
    assert.equal(debeAvisarRespuesta({ ultimoAviso: null, ahora, aceptaOpcion: false }), true);
    const reciente = new Date(ahora.getTime() - 60_000).toISOString();
    assert.equal(debeAvisarRespuesta({ ultimoAviso: reciente, ahora, aceptaOpcion: false }), false);
    assert.equal(debeAvisarRespuesta({ ultimoAviso: reciente, ahora, aceptaOpcion: true }), true);
    const viejo = new Date(ahora.getTime() - AVISO_RESPUESTA_CADA_MS).toISOString();
    assert.equal(debeAvisarRespuesta({ ultimoAviso: viejo, ahora, aceptaOpcion: false }), true);
  });
});

describe("cableado", () => {
  test("el webhook revisa respuestas a cotizaciones", () => {
    const src = readFileSync("app/api/whatsapp/webhook/route.ts", "utf8");
    assert.match(src, /avisarRespuestaCotizacion\(from/);
  });
  test("las rutas de envío exigen sesión de admin", () => {
    for (const r of ["enviar", "mensajes", "cerrar", "respuesta-correo"]) {
      const src = readFileSync(`app/api/admin/cotizaciones/[id]/${r}/route.ts`, "utf8");
      assert.match(src, /isAdminRequest\(req\)/, r);
    }
  });
  test("el módulo de envío no escribe correo, número ni texto en consola", () => {
    const src = readFileSync("lib/cotizaciones/envio.ts", "utf8");
    for (const linea of src.split("\n").filter(l => l.includes("console."))) {
      assert.doesNotMatch(linea, /para|numero|texto|correo\b|m\.whatsapp/, linea.trim());
    }
  });
  test("el editor no recibe el número completo", () => {
    const src = readFileSync("app/admin/(shell)/cotizaciones/[id]/page.tsx", "utf8");
    assert.match(src, /numero: _numero/);
  });
});
