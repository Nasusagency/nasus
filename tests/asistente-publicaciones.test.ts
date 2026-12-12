import { test } from "node:test";
import assert from "node:assert/strict";
import { validarArchivo, limpiarTexto, validarCuando, horarioSugerido, estadoFinal, recorteInstagram, codigoError, textoError, PUBLICACIONES_MES, type Destino } from "../lib/asistente/publicaciones";
import { menuTablero } from "../lib/asistente/menu-tablero";
import { ayudaDeSeccion } from "../lib/asistente/manual";

const d = (estado: Destino["estado"]): Destino => ({ cuenta: "c", red: "instagram", cuenta_id: "1", nombre: null, estado });

test("publicaciones: archivo, texto y fecha", () => {
  assert.deepEqual(validarArchivo("image/jpeg", 1000), { tipo: "imagen", ext: "jpg" });
  assert.deepEqual(validarArchivo("video/quicktime", 40 * 1024 * 1024), { tipo: "video", ext: "mov" });
  assert.equal(validarArchivo("image/gif", 10), "tipo");
  assert.equal(validarArchivo("image/png", 9 * 1024 * 1024), "tamano");
  assert.equal(validarArchivo("video/mp4", 0), "tamano");
  assert.equal(limpiarTexto("  Hola\u0000 mundo \n#pan "), "Hola mundo \n#pan");
  assert.equal(limpiarTexto("x".repeat(2201)), null);
  assert.equal(limpiarTexto(Array.from({ length: 31 }, (_, i) => `#h${i}`).join(" ")), null);
  assert.equal(limpiarTexto(""), "");
  const ahora = Date.parse("2026-12-12T18:00:00Z");
  assert.equal(validarCuando("ahora", ahora), new Date(ahora).toISOString());
  assert.equal(validarCuando("2026-12-13T01:00:00Z", ahora), "2026-12-13T01:00:00.000Z");
  assert.equal(validarCuando("2026-12-12T10:00:00Z", ahora), null, "pasado");
  assert.equal(validarCuando("2027-03-01T10:00:00Z", ahora), null, "más de 60 días");
  assert.equal(validarCuando("mañana", ahora), null);
});

test("publicaciones: horario sugerido 1 p.m. o 7 p.m. de México", () => {
  // 12:00 CDMX → 13:00 CDMX (19:00 UTC)
  assert.equal(horarioSugerido(Date.parse("2026-12-12T18:00:00Z")), "2026-12-12T19:00:00.000Z");
  // 12:45 CDMX → falta < 30 min para la 1 → 7 p.m. (01:00 UTC del día siguiente)
  assert.equal(horarioSugerido(Date.parse("2026-12-12T18:45:00Z")), "2026-12-13T01:00:00.000Z");
  // 22:00 CDMX → 1 p.m. del día siguiente
  assert.equal(horarioSugerido(Date.parse("2026-12-13T04:00:00Z")), "2026-12-13T19:00:00.000Z");
});

test("publicaciones: estado final, recorte y errores", () => {
  assert.equal(estadoFinal([d("publicada"), d("procesando")]), null);
  assert.equal(estadoFinal([d("publicada"), d("publicada")]), "publicada");
  assert.equal(estadoFinal([d("publicada"), d("error")]), "parcial");
  assert.equal(estadoFinal([d("error")]), "error");
  assert.equal(recorteInstagram(1080, 1350), null);
  assert.deepEqual(recorteInstagram(1080, 1920), { left: 0, top: 285, width: 1080, height: 1350 });
  assert.deepEqual(recorteInstagram(3000, 1000), { left: 545, top: 0, width: 1910, height: 1000 });
  assert.equal(codigoError("meta_190 <token>"), "meta_190token");
  assert.equal(codigoError(null), "fallo");
  assert.match(textoError("meta_190"), /venció/);
  assert.match(textoError("sin_token"), /conectada/);
  assert.equal(PUBLICACIONES_MES.basica, 0);
});

test("publicaciones: menú y ayuda", () => {
  const pro = menuTablero("t".repeat(64), "pro", {}, { tablas: false, rol: "dueno" });
  assert.ok(pro.some((i) => i.id === "publicaciones" && !i.bloqueado));
  const basica = menuTablero("t".repeat(64), "basica", {}, { tablas: false, rol: "dueno" });
  assert.ok(basica.some((i) => i.id === "publicaciones" && i.bloqueado));
  const equipo = menuTablero("t".repeat(64), "pro", {}, { tablas: false, rol: "equipo" });
  assert.ok(!equipo.some((i) => i.id === "publicaciones"));
  assert.equal(ayudaDeSeccion("publicaciones")[0].id, "publicaciones");
});
