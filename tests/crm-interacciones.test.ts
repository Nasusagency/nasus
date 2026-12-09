import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { cambiosDelLead, contextoInteracciones, convieneResumir, limpiarTranscripcion, normalizarResumen, validarInteraccion } from "@/lib/crm/interacciones-core";
import { mensajeContexto } from "@/lib/cotizaciones/prompt";

const AHORA = new Date("2026-12-04T18:00:00Z");

describe("validarInteraccion", () => {
  test("una llamada realizada necesita notas", () => {
    const r = validarInteraccion({ tipo: "llamada", resultado: "realizada", notas: "" }, AHORA);
    assert.equal(r.ok, false);
  });
  test("una llamada sin contestar se guarda sin notas", () => {
    const r = validarInteraccion({ tipo: "llamada", resultado: "no_contesto", notas: "", duracion_min: "" }, AHORA);
    assert.ok(r.ok && r.datos.resultado === "no_contesto" && r.datos.duracion_min === null);
  });
  test("una reunión siempre es realizada y rechaza fechas futuras", () => {
    const ok = validarInteraccion({ tipo: "reunion", resultado: "buzon", notas: "Hablamos del agente", medio: "meet" }, AHORA);
    assert.ok(ok.ok && ok.datos.resultado === "realizada" && ok.datos.medio === "meet");
    const fut = validarInteraccion({ tipo: "reunion", notas: "x x x", ocurrio_at: "2026-12-06T00:00:00Z" }, AHORA);
    assert.equal(fut.ok, false);
  });
  test("tipos, medios y duraciones inválidas", () => {
    assert.equal(validarInteraccion({ tipo: "visita" }, AHORA).ok, false);
    assert.equal(validarInteraccion({ tipo: "llamada", resultado: "no_contesto", duracion_min: 900 }, AHORA).ok, false);
    const r = validarInteraccion({ tipo: "llamada", resultado: "no_contesto", medio: "fax" }, AHORA);
    assert.ok(r.ok && r.datos.medio === null);
  });
});

describe("resumen", () => {
  test("solo resume si hubo conversación con sustancia", () => {
    assert.equal(convieneResumir({ resultado: "realizada", notas: "corta" }), false);
    assert.equal(convieneResumir({ resultado: "buzon", notas: "x".repeat(100) }), false);
    assert.equal(convieneResumir({ resultado: "realizada", notas: "x".repeat(100) }), true);
  });
  test("normaliza la salida de la IA", () => {
    const r = normalizarResumen({ resumen: " Quiere bot ", acuerdos: ["Enviar demo", "", 3], siguiente_paso: null, etapa_sugerida: "won", cotizacion: { pedir: true, necesidad: "" } });
    assert.equal(r.resumen, "Quiere bot");
    assert.deepEqual(r.acuerdos, ["Enviar demo"]);
    assert.equal(r.etapa_sugerida, "", "la IA nunca cierra ni gana");
    assert.equal(r.cotizacion.pedir, false, "sin necesidad no se pide cotización");
    const ok = normalizarResumen({ cotizacion: { pedir: true, necesidad: "Agente de WhatsApp", detalles: ["200 msgs/día"] }, etapa_sugerida: "qualified" });
    assert.ok(ok.cotizacion.pedir && ok.etapa_sugerida === "qualified");
  });
  test("al actualizar el lead no pisa nombre ni empresa capturados", () => {
    const nuevo = normalizarResumen({ lead: { nombre_contacto: "Ana", nombre_empresa: "Baldo", sector: "Muebles", problema_descrito: "Contesta a mano", servicio_probable: "", resumen: "" } }).lead;
    assert.deepEqual(cambiosDelLead({ nombre_contacto: "Ana María", nombre_empresa: "", sector: "Muebles" }, nuevo), { nombre_empresa: "Baldo", problema_descrito: "Contesta a mano" });
  });
  test("limpia transcripciones .vtt/.srt", () => {
    const vtt = "WEBVTT\n\n1\n00:00:01.000 --> 00:00:04.000\n<v Ana>Hola, buen día</v>\n\n2\n00:00:04,500 --> 00:00:06,000\nNecesitamos un bot\nNecesitamos un bot\n";
    assert.equal(limpiarTranscripcion(vtt), "Ana: Hola, buen día\nNecesitamos un bot");
  });
});

describe("contexto para cotizador y agente", () => {
  const lista = [
    { tipo: "reunion" as const, resultado: "realizada" as const, ocurrio_at: "2026-12-03T17:00:00Z", resumen: "Quieren agente con agenda.", notas: "largo", acuerdos: ["Enviar demo"], siguiente_paso: "Cotizar" },
    { tipo: "llamada" as const, resultado: "no_contesto" as const, ocurrio_at: "2026-12-02T17:00:00Z", resumen: null, notas: "", acuerdos: [], siguiente_paso: null },
  ];
  test("omite llamadas sin contestar y usa el resumen", () => {
    const t = contextoInteracciones(lista);
    assert.match(t, /\[Reunión 2026-12-03\]\nQuieren agente con agenda\.\nAcuerdos: Enviar demo\nSiguiente paso: Cotizar/);
    assert.doesNotMatch(t, /Llamada/);
  });
  test("el cotizador lo recibe delimitado como datos", () => {
    const m = mensajeContexto({ cliente: "X", interacciones: contextoInteracciones(lista) });
    assert.match(m, /<llamadas_y_reuniones>[\s\S]*<\/llamadas_y_reuniones>/);
  });
});

describe("cableado", () => {
  test("las rutas exigen sesión de admin", () => {
    for (const f of ["app/api/admin/leads/[id]/interacciones/route.ts", "app/api/admin/interacciones/[id]/route.ts", "app/api/admin/interacciones/[id]/resumir/route.ts",
      "app/api/admin/google/conectar/route.ts", "app/api/admin/google/callback/route.ts", "app/api/admin/meet/sincronizar/route.ts", "app/api/admin/transcripciones/[id]/route.ts"]) {
      assert.match(readFileSync(f, "utf8"), /isAdminRequest\(req\)/, f);
    }
  });
  test("el cron de avisos procesa seguimientos y el módulo no loguea notas", () => {
    assert.match(readFileSync("app/api/internal/whatsapp/avisos/route.ts", "utf8"), /procesarSeguimientos/);
    for (const f of ["lib/crm/interacciones.ts", "lib/google/meet.ts", "lib/crm/bandeja.ts"]) {
      const src = readFileSync(f, "utf8");
      for (const l of src.split("\n").filter(x => x.includes("console."))) assert.doesNotMatch(l, /notas|resumen\b|siguiente_paso|correos|texto|refresh/, l.trim());
    }
    assert.match(readFileSync("app/api/internal/meet/sync/route.ts", "utf8"), /avisos_cron_token_valido/);
  });
});

import { armarTranscripcion, correosInvitados } from "@/lib/google/meet";

describe("Google Meet", () => {
  test("arma la transcripción por hablante", () => {
    const nombres = new Map([["p/1", "Ana"], ["p/2", "Luis"]]);
    const t = armarTranscripcion([{ participant: "p/1", text: "Hola" }, { participant: "p/1", text: "¿cómo estás?" }, { participant: "p/2", text: "Bien" }, { participant: "p/9", text: " " }], nombres);
    assert.equal(t, "Ana: Hola ¿cómo estás?\nLuis: Bien");
  });
  test("toma los correos de los invitados sin la cuenta propia ni salas", () => {
    assert.deepEqual(correosInvitados({ attendees: [{ email: "yo@nasus.mx", self: true }, { email: "Cliente@Empresa.com" }, { email: "sala@x.com", resource: true }, { email: "cliente@empresa.com" }] }), ["cliente@empresa.com"]);
    assert.deepEqual(correosInvitados(null), []);
  });
  test("el token de Google vive en Vault", () => {
    const src = readFileSync("lib/google/meet.ts", "utf8");
    assert.match(src, /google_meet_token_guardar/);
    assert.doesNotMatch(src, /from\("[a-z_]+"\)\.(insert|upsert)\([^)]*refresh/);
  });
});
