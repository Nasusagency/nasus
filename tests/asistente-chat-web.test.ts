import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { menuTablero } from "@/lib/asistente/menu-tablero";
import { puedeVer } from "@/lib/asistente/roles";

const T = "a".repeat(64);
const api = readFileSync("app/api/asistente/[token]/chat/route.ts", "utf8");
const lib = readFileSync("lib/asistente/chat-web.ts", "utf8");

test("el chat vive en el botón de ayuda, no en el menú; /chat lleva a Inicio con el chat abierto", () => {
  for (const rol of ["dueno", "encargado", "equipo"] as const) {
    const m = menuTablero(T, "basica", {}, { tablas: false, rol });
    assert.ok(!m.some((i) => i.href.endsWith("/chat")), rol);
    assert.ok(puedeVer(rol, "inicio"));
  }
  const shell = readFileSync("app/asistente/[token]/_tablero/Shell.tsx", "utf8");
  assert.match(shell, /<Ayuda /);
  assert.match(readFileSync("app/asistente/[token]/chat/page.tsx", "utf8"), /\?ayuda=chat/);
});

test("la API exige mismo origen, acceso de la persona y rechaza al soporte", () => {
  assert.match(api, /origen !== new URL\(req\.url\)\.origin/);
  assert.match(api, /await accesoApi\(token, espacio\)/);
  assert.match(api, /quien\.via === "soporte"/);
  assert.match(api, /texto\.length > CHAT_MAX/);
  assert.doesNotMatch(api, /console\.\w+\([^)]*texto/);
});

test("usa el mismo motor que WhatsApp y no manda nada por WhatsApp", () => {
  assert.match(lib, /manejarAsistente\(\{/);
  assert.match(lib, /enviar: async \(_to, t\) => \{ respuestas\.push\(t\); \}/);
  assert.match(lib, /quien\.via === "soporte"\) return null/);
  // Con sesión, el número sale del miembro de ESTE espacio.
  assert.match(lib, /\.eq\("espacio_id", espacioId\)/);
});
