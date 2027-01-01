import test from "node:test";
import assert from "node:assert/strict";
import { bandejaDeD } from "@/lib/academia/distribuidora-bandeja";
import { CIUDADES, ENCARGOS, SURTIDOS, genteD, leerDistribuidora, mundoDeD, type Distribuidora } from "@/lib/academia/distribuidora-mundo";
import { diaDe } from "@/lib/academia/dias";
import { LISTA_PUESTOS } from "@/lib/academia/futbol";
import { guionDe } from "@/lib/academia/guion";
import { nombreDe, type Negocio } from "@/lib/academia/negocio";
import { bienEscrita, textos } from "./academia-historia";

const D = (giro: string, lugar: string, problema: string, mas: Partial<Distribuidora> = {}) => ({ tipo: "distribuidora", giro, lugar, problema, ...mas }) as Distribuidora;
const PROPIAS = [["las", "flores", "florerías", "Tlaquepaque"], ["los", "tornillos", "carpinteros", "el norte"], ["las", "telas", "costureras", "la costa"]].map(([art, cosas, clientes, donde], i) => D("otro", "otro", ENCARGOS[i].id, { art: art as "los" | "las", cosas, clientes, donde }));
/** Todos los giros, todas las ciudades y todos los problemas, cada uno varias veces, y tres inventadas por quien guía. */
const MUESTRA = [...SURTIDOS.flatMap((g, i) => [0, 3, 7].map((k) => D(g.id, CIUDADES[(i + k) % CIUDADES.length].id, ENCARGOS[(i + k) % ENCARGOS.length].id))), ...PROPIAS], UNA = D("medicinas", "guadalajara", "desorden");

bienEscrita({ muestra: MUESTRA, una: UNA, correos: 4, textos: 50_000, talleres: ["conteo", "pedir", "facturas", "liquida", "memoria", "necesita", "repetidos", "contesta", "ruta", "carga"] });

test("lo que escribe quien guía: solo letras y números, y sin eso la distribuidora no se arma", () => {
  const bien = PROPIAS[0]; assert.ok(leerDistribuidora(bien)); assert.ok(leerDistribuidora(UNA));
  for (const mal of [null, "medicinas", {}, { ...UNA, tipo: "empresa" }, { ...UNA, problema: "otro" }, { ...UNA, lugar: "" }, { ...bien, cosas: "" }, { ...bien, clientes: "ab" }, { ...bien, cosas: "<b>pan</b>" }, { ...bien, clientes: "${x}" }, { ...bien, donde: "https://x.com" }]) assert.equal(leerDistribuidora(mal), null, JSON.stringify(mal));
  assert.deepEqual([leerDistribuidora({ ...bien, cosas: "las Flores" })!.cosas, leerDistribuidora({ ...bien, clientes: "Las Florerías" })!.clientes, leerDistribuidora({ ...bien, art: "<i>" })!.art], ["flores", "florerías", "los"]);
  assert.equal("nombre" in leerDistribuidora({ ...UNA, nombre: "Otro", llave: 1 })!, false, "el nombre lo pone el servidor");
});

const cruda = (n: Negocio) => { const x = mundoDeD(n as Distribuidora, nombreDe(n)); return bandejaDeD(x, genteD(x)); };
test("cuarenta pendientes: ocho por puesto, con fecha que se puede cumplir y con quien sepa lo que falta", () => {
  const b = cruda(UNA), g = guionDe({ semilla: 5, empresa: UNA }), semana = ["lunes", "martes", "miércoles", "jueves", "viernes"]; assert.equal(b.length, 40); assert.equal(new Set(b.map((a) => a.id)).size, 40);
  const otros = new Set([...g.acuerdos.map((a) => a.id), ...LISTA_PUESTOS.flatMap((p) => Array.from({ length: 15 }, (_, i) => g.taller!(p, i + 1).id as string))]);
  for (const a of b) {
    assert.match(a.id, /^[a-z-]{3,20}$/); assert.ok(!otros.has(a.id), a.id); assert.ok(a.dia >= 2 && a.vence >= a.dia + 2 && a.vence <= 15, `${a.id}: da tiempo de preguntar y de que contesten`);
    const dias = semana.filter((d) => a.dice.toLowerCase().includes(d)); assert.ok(!dias.length || dias.some((d) => d === diaDe(a.vence).toLowerCase()), `${a.id} vence el ${diaDe(a.vence)} y dice: ${a.dice}`);
    assert.ok(!(a.falta && a.toca), a.id); if (a.falta) assert.match(a.falta.pregunta, /^¿.+\?$/); assert.ok(a.opciones.every((o) => o.horas === 1 || o.horas === 2), a.id); assert.equal(new Set(a.opciones.map((o) => o.texto)).size, 3);
    // Quien sabe lo que falta se entera el mismo día, en sus mensajes. Nadie tiene que adivinar.
    if (a.toca) { assert.notEqual(a.toca.p, a.p); assert.ok(g.turnos[a.toca.p][a.dia - 1].notas.some((n) => n.texto === a.toca!.sabe && n.de === a.toca!.de && !n.si && !n.oficina), a.id); }
    // Que se le pasara la fecha se cuenta en la noche, sin decir a quién.
    assert.ok(!/[.]$|(?<!\p{L})(tú|tu|tus|te|ti|contigo)(?!\p{L})/u.test(a.tarde.paso), `${a.id}: ${a.tarde.paso}`);
  }
  for (const p of LISTA_PUESTOS) {
    const suyos = b.filter((a) => a.p === p); assert.equal(suyos.length, 8, p); assert.equal(new Set(suyos.map((a) => a.dia)).size, 8, `${p}: uno al día a lo más`);
    assert.ok(suyos.filter((a) => a.falta || a.toca).length >= 6, `${p}: con qué saber si pregunta antes de decidir`); assert.ok(suyos.some((a) => !a.falta && !a.toca), `${p}: también le llegan completos`); assert.ok(new Set(suyos.flatMap((a) => (a.toca ? [a.toca.p] : []))).size >= 2, `${p}: no siempre sabe la misma persona`);
    for (let d = 2; d <= 15; d++) assert.ok(suyos.filter((a) => a.dia <= d && a.vence >= d).length <= 3, `${p} trae demasiados el día ${d}`);
  }
});

test("lo que dice un pendiente se entiende en un celular, con cualquier giro", () => {
  for (const n of MUESTRA) for (const a of cruda(n)) {
    for (const [, t] of textos([a.dice, a.ves, a.falta?.dice, a.toca?.sabe, a.opciones.map((o) => o.paso), a.tarde.paso])) assert.ok(t.length <= 190, `${a.id}: ${t.length} letras: ${t}`);
    for (const o of a.opciones) { assert.ok(o.texto.length <= 64, `${a.id}: ${o.texto}`); assert.ok(!/[.]$/.test(o.texto), o.texto); } assert.ok(a.asunto.length <= 34, a.asunto);
  }
});
