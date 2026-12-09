import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  cuerpoTranscripcion, extraerEventosLlamada, mensajeErrorMeta, sdpValido, siguienteEstado, textoTranscripcion,
  PROPOSITO_TRANSCRIPCION,
} from "@/lib/whatsapp/llamadas-core";

const SDP = "v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n";
const envolver = (value: unknown) => ({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "calls", value }] }] });

describe("extraerEventosLlamada", () => {
  test("entrante: connect con oferta y número del contacto", () => {
    const ev = extraerEventosLlamada(envolver({ calls: [{ id: "wacid.A", from: "5213312345678", to: "523329621602", event: "connect", direction: "USER_INITIATED", session: { sdp_type: "offer", sdp: SDP } }] }));
    assert.deepEqual(ev, [{ tipo: "connect", callId: "wacid.A", numero: "5213312345678", direccion: "entrante", sdpTipo: "offer", sdp: SDP }]);
  });

  test("saliente: connect con respuesta usa el número destino", () => {
    const [ev] = extraerEventosLlamada(envolver({ calls: [{ id: "wacid.B", from: "523329621602", to: "5213312345678", event: "connect", direction: "BUSINESS_INITIATED", session: { sdp_type: "answer", sdp: SDP } }] }));
    assert.equal(ev.tipo, "connect");
    assert.equal(ev.tipo === "connect" && ev.numero, "5213312345678");
    assert.equal(ev.tipo === "connect" && ev.direccion, "saliente");
  });

  test("status, terminate y transcripción", () => {
    const ev = extraerEventosLlamada(envolver({
      statuses: [{ id: "wacid.B", type: "call", status: "ACCEPTED" }, { id: "x", type: "message", status: "read" }],
      calls: [
        { id: "wacid.B", event: "terminate", status: "COMPLETED", duration: 120, start_time: "1700000000" },
        { id: "wacid.B", from: "5213312345678", event: "call_transcription_available", call_transcript: { document: { id: "99", url: "https://lookaside.fbsbx.com/x" } } },
      ],
    }));
    assert.deepEqual(ev.map(e => e.tipo), ["status", "terminate", "transcripcion"]);
    assert.deepEqual(ev[1], { tipo: "terminate", callId: "wacid.B", completada: true, duracion: 120, inicio: 1700000000 });
    assert.equal(ev[2].tipo === "transcripcion" && ev[2].documentoId, "99");
  });

  test("ignora otros campos y SDP inválido", () => {
    assert.deepEqual(extraerEventosLlamada({ entry: [{ changes: [{ field: "messages", value: { calls: [{ id: "a", event: "connect" }] } }] }] }), []);
    const [ev] = extraerEventosLlamada(envolver({ calls: [{ id: "c", from: "5213312345678", event: "connect", direction: "USER_INITIATED", session: { sdp_type: "offer", sdp: "<script>" } }] }));
    assert.equal(ev.tipo === "connect" && ev.sdp, null);
    assert.deepEqual(extraerEventosLlamada(null), []);
  });
});

describe("siguienteEstado", () => {
  const st = (status: "RINGING" | "ACCEPTED" | "REJECTED") => ({ tipo: "status" as const, callId: "x", status });
  const fin = (duracion: number | null, completada = true) => ({ tipo: "terminate" as const, callId: "x", completada, duracion, inicio: null });
  test("avanza y no retrocede", () => {
    assert.equal(siguienteEstado("marcando", st("RINGING")), "timbrando");
    assert.equal(siguienteEstado("timbrando", st("ACCEPTED")), "conectada");
    assert.equal(siguienteEstado("conectada", st("RINGING")), "conectada");
    assert.equal(siguienteEstado("timbrando", st("REJECTED")), "rechazada");
    assert.equal(siguienteEstado("terminada", st("ACCEPTED")), "terminada");
  });
  test("terminar: contestada, perdida o fallida", () => {
    assert.equal(siguienteEstado("conectada", fin(60)), "terminada");
    assert.equal(siguienteEstado("timbrando", fin(null)), "perdida");
    assert.equal(siguienteEstado("timbrando", fin(30)), "terminada");
    assert.equal(siguienteEstado("marcando", fin(null, false)), "fallida");
  });
});

describe("textoTranscripcion", () => {
  test("por segmentos, junta turnos seguidos del mismo lado", () => {
    const doc = { transcript: { text: "", segments: [
      { channel: 0, speaker: "Business", text: "Hola, habla Luis." },
      { channel: 1, speaker: "Customer", text: "Hola." },
      { channel: 1, speaker: "Customer", text: "Quiero cotizar un bot." },
      { channel: 0, speaker: "Business", text: "  " },
    ] } };
    assert.equal(textoTranscripcion(doc), "Nasus: Hola, habla Luis.\nCliente: Hola. Quiero cotizar un bot.");
  });
  test("sin segmentos usa el texto con etiquetas", () => {
    assert.equal(textoTranscripcion({ transcript: { text: "[Business] Hola [Customer] Qué tal" } }), "Nasus: Hola \nCliente: Qué tal");
    assert.equal(textoTranscripcion({}), "");
  });
});

describe("reglas", () => {
  test("propósito dentro del límite de Meta y aviso en español", () => {
    assert.ok(PROPOSITO_TRANSCRIPCION.length <= 250);
    assert.deepEqual(cuerpoTranscripcion(true), { status: "ENABLED", purpose: PROPOSITO_TRANSCRIPCION, announcement_language: "es" });
    assert.deepEqual(cuerpoTranscripcion(false), { status: "DISABLED" });
  });
  test("sdp y errores", () => {
    assert.ok(sdpValido(SDP));
    assert.ok(!sdpValido("x".repeat(10)));
    assert.ok(!sdpValido(`v=0${"a".repeat(20_001)}`));
    assert.match(mensajeErrorMeta(138006), /permiso/);
  });
  test("sin PII en consola: el módulo no registra número, SDP ni texto", () => {
    const src = readFileSync("lib/whatsapp/llamadas.ts", "utf8");
    for (const linea of src.split("\n").filter(l => l.includes("console."))) {
      assert.ok(!/numero|sdp|texto|\.message/.test(linea.replace(/\[llamadas\] [a-z_${}.]+/g, "")), linea);
    }
  });
});
