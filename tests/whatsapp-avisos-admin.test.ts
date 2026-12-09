import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  conRecordatorios,
  haceCuanto,
  planAviso,
  siguienteRecordatorio,
  textoAviso,
} from "@/lib/whatsapp/avisos-admin";

const H = 60 * 60_000;

describe("avisos al admin por WhatsApp", () => {
  test("sin aviso abierto se crea; solo sube si el motivo es más importante", () => {
    assert.equal(planAviso(null, "nuevo_contacto"), "crear");
    assert.equal(planAviso({ motivo: "nuevo_contacto" }, "pidio_asesor"), "subir");
    assert.equal(planAviso({ motivo: "nuevo_contacto" }, "sin_respuesta"), "subir");
    assert.equal(planAviso({ motivo: "pidio_asesor" }, "alta_intencion"), "ignorar");
    assert.equal(planAviso({ motivo: "sin_respuesta" }, "sin_respuesta"), "ignorar");
    assert.equal(planAviso({ motivo: "alta_intencion" }, "nuevo_contacto"), "ignorar");
  });

  test("el primer mensaje avisa una vez; lo demás tiene recordatorios", () => {
    assert.equal(conRecordatorios("nuevo_contacto"), false);
    assert.equal(conRecordatorios("pidio_asesor"), true);
    assert.equal(conRecordatorios("alta_intencion"), true);
    assert.equal(conRecordatorios("sin_respuesta"), true);
  });

  test("recordatorios: 5 min, luego cada 5 h, sin pasar de 20 h", () => {
    const desde = new Date("2026-12-04T10:00:00Z");
    const primero = new Date(desde.getTime() + 5 * 60_000);
    const s1 = siguienteRecordatorio(desde, primero);
    assert.equal(s1?.toISOString(), new Date(primero.getTime() + 5 * H).toISOString());
    const s2 = siguienteRecordatorio(desde, s1!);
    const s3 = siguienteRecordatorio(desde, s2!);
    assert.ok(s3);
    assert.equal(siguienteRecordatorio(desde, s3!), null);
  });

  test("haceCuanto en minutos y horas", () => {
    const d = new Date("2026-12-04T10:00:00Z");
    assert.equal(haceCuanto(d, new Date(d.getTime() + 5 * 60_000)), "5 min");
    assert.equal(haceCuanto(d, new Date(d.getTime() + 65 * 60_000)), "1 hora");
    assert.equal(haceCuanto(d, new Date(d.getTime() + 5 * H + 5 * 60_000)), "5 horas");
  });

  test("texto del aviso inmediato y del recordatorio", () => {
    const base = { motivo: "pidio_asesor" as const, nombre: "Ana", numero: "523331234567", ultimoMensaje: "Quiero un asesor", enlace: "https://nasus.mx/admin/whatsapp/abc" };
    const inmediato = textoAviso({ ...base, recordatorio: null });
    assert.match(inmediato, /Pidió hablar con un asesor/);
    assert.match(inmediato, /Ana · \+523331234567/);
    assert.match(inmediato, /Responder: https:\/\/nasus\.mx\/admin\/whatsapp\/abc/);
    const d = new Date("2026-12-04T10:00:00Z");
    const rec = textoAviso({ ...base, recordatorio: { desde: d, ahora: new Date(d.getTime() + 5 * 60_000) } });
    assert.match(rec, /Sin respuesta desde hace 5 min/);
    const sinNombre = textoAviso({ ...base, nombre: null, ultimoMensaje: "x".repeat(300), recordatorio: null });
    assert.match(sinNombre, /Sin nombre/);
    assert.ok(sinNombre.length < 400);
  });
});
