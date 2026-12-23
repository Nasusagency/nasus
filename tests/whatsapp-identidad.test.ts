import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adminVaAConsola, autorMensaje, claveEnTexto, esSaludo, ocultarSecretos, sinPrefijoConsola, tituloInicio } from "@/lib/whatsapp/identidad";
import { atenderConsola, SALUDO_CONSOLA } from "@/lib/whatsapp/consola";
import { esNumeroAdmin } from "@/lib/whatsapp/avisos-admin";
import { runMasterAgent, type MasterAgentRepository } from "@/lib/whatsapp/master-agent";
import { claveValida, parseComandoClave } from "@/lib/asistente/core";
import { herramientasPara } from "@/lib/asistente/administrador";

const c = (texto: string, espacio: "prueba" | "activo" | "vencido" | null, confirmacionPendiente = false) => adminVaAConsola({ texto, espacio, confirmacionPendiente });

test("el admin es una sola cosa por mensaje", () => {
  assert.equal(c("Hola", "vencido"), true, "el caso del 21-dic: prueba vencida + hola = consola");
  assert.equal(c("Hola", null), true);
  assert.equal(c("agrega 5 cajas", "prueba"), false, "con prueba vigente usa su asistente");
  assert.equal(c("agrega 5 cajas", "activo"), false);
  assert.equal(c("admin ¿quién escribió hoy?", "activo"), true);
  assert.equal(c("confirmo", "activo", true), true, "una confirmación pendiente no se la come el asistente");
  assert.equal(c("demo inventario", null), false);
  assert.equal(c("REACTIVAR", "vencido"), false);
  assert.equal(c("tablero", "vencido"), false);
  assert.equal(sinPrefijoConsola("Admin: pendientes"), "pendientes");
  assert.equal(sinPrefijoConsola("administra mis cajas"), null);
});

test("un número del equipo nunca genera avisos de sí mismo", () => {
  const antes = process.env.WHATSAPP_MASTER_ADMIN_NUMBERS;
  process.env.WHATSAPP_MASTER_ADMIN_NUMBERS = "523300000000";
  assert.ok(esNumeroAdmin("5213300000000") && esNumeroAdmin("+52 33 0000 0000"));
  assert.equal(esNumeroAdmin("523311111111"), false);
  process.env.WHATSAPP_MASTER_ADMIN_NUMBERS = antes ?? "";
  const src = readFileSync("lib/whatsapp/avisos-admin.ts", "utf8");
  assert.equal(src.match(/await conversacionDeAdmin\(db/g)?.length, 2, "al abrir y al recordar");
});

test("un solo aviso al empezar la conversación: prospectos, pruebas y anuncios; clientes activos no", () => {
  assert.equal(tituloInicio("ventas", null), "Nueva conversación");
  assert.match(tituloInicio("noticiero", null)!, /anuncio/);
  assert.match(tituloInicio("asistente", "prueba")!, /en prueba/);
  assert.match(tituloInicio("asistente", "vencido")!, /terminó/);
  assert.equal(tituloInicio("asistente", "activo"), null);
  const w = readFileSync("app/api/whatsapp/webhook/route.ts", "utf8");
  assert.match(w, /avisarVentas = async \(\) => \{ if \(primero\)/);
  assert.match(w, /!avisado && await esPrimerMensaje\(convId\)/);
});

test("la contraseña y el enlace de un solo uso no quedan en el historial", () => {
  assert.equal(ocultarSecretos("CONTRASEÑA tienda2026", claveEnTexto("CONTRASEÑA tienda2026")), "CONTRASEÑA ••••");
  assert.equal(ocultarSecretos("contraseña mi clave 1", claveEnTexto("contraseña mi clave 1")), "contraseña ••••");
  assert.equal(claveEnTexto("¿cómo pongo mi contraseña?"), null);
  assert.equal(ocultarSecretos("https://nasus.mx/asistente/abc/entrar?c=0123456789abcdef hola"), "https://nasus.mx/asistente/abc/entrar?c=•••• hola");
});

test("el inbox dice quién escribió cada mensaje", () => {
  const s = (sender_type: string, admin_actor: string | null) => autorMensaje({ direccion: "saliente", sender_type, admin_actor });
  assert.deepEqual([s("ai", "ventas"), s("ai", "asistente"), s("ai", "automatizacion"), s("system", "aviso"), s("human", "admin"), s("ai", null)],
    ["IA de ventas", "Nasus Assistant", "Automatización", "Aviso al admin", "Humano · admin", "IA"]);
  assert.equal(autorMensaje({ direccion: "entrante", sender_type: "contact" }), "Contacto");
});

test("la consola saluda sin gastar IA y manda lo general a Nasus IA", async () => {
  assert.equal(await atenderConsola({ text: "Hola!", conversationId: "x", adminNumber: "1" }), SALUDO_CONSOLA);
  assert.ok(esSaludo("Buenos días") && !esSaludo("hola, ¿quién escribió?"));
  const r = await runMasterAgent({ text: "¿quién escribió hoy?", conversationId: "x", adminNumber: "1" }, {
    repository: { getState: async () => null } as unknown as MasterAgentRepository,
    callAgent: async () => ({ content: [{ type: "text", text: "GENERAL" }], usage: { input_tokens: 1, output_tokens: 1 }, stop_reason: "end_turn", usedProvider: "claude" }),
    general: async (t) => `IA: ${t}`,
  });
  assert.equal(r, "IA: ¿quién escribió hoy?");
});

test("desde el asistente se puede pedir a Nasus, con cualquier rol o módulo", () => {
  for (const dueno of [true, false]) assert.ok(herramientasPara([], dueno).some((t) => t.name === "hablar_con_nasus"));
});

test("preguntar por la contraseña da la ayuda fija y dice dónde está", () => {
  for (const t of ["Como pongo mi contraseña?", "Definir contraseña", "¿Dónde cambio la contraseña?", "olvidé mi contraseña"]) assert.equal(parseComandoClave(t)?.accion, "ayuda", t);
  assert.deepEqual(parseComandoClave("CONTRASEÑA tienda2026"), { accion: "poner", clave: "tienda2026" });
  assert.equal(parseComandoClave("quitar mi contraseña")?.accion, "quitar");
  assert.equal(parseComandoClave("vendí 3 cajas"), null);
  assert.ok(claveValida("tienda2026") && !claveValida("corta") && !claveValida("con espacio") && !claveValida(123456));
  assert.match(readFileSync("app/asistente/[token]/ajustes/page.tsx", "utf8"), /<Clave token/);
});
