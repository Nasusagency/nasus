import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  calcularSaldos, calcularStock, canonicoNumero, esDeshacer, esPalabraAlta, esTablero, evaluarPrueba, formatearRegistro,
  inicioDiaMX, MAX_PRODUCTOS, PRODUCTOS_POR_PLAN, MIEMBROS_POR_PLAN, normalizar, rangoPeriodo, respuestaAltaValida, parseComandoClave, sanitizarMovimientos, recortarContexto,
  type Movimiento, type Pago, type Producto,
} from "@/lib/asistente/core";

const prod = (id: string, nombre: string, unidad = "kg", stock_minimo: number | null = null): Producto => ({ id, nombre, unidad, stock_minimo });
const mov = (o: Partial<Movimiento> & Pick<Movimiento, "producto_id" | "tipo" | "cantidad">): Movimiento => ({
  id: Math.random().toString(36).slice(2), contraparte: null, monto: null, fiado: false, nota: null, registrado_por: null, anulado_at: null, created_at: "2026-12-06T18:00:00Z", ...o,
});
const pago = (contraparte: string, monto: number, anulado_at: string | null = null): Pago => ({ id: Math.random().toString(36).slice(2), contraparte, monto, anulado_at, created_at: "2026-12-06T19:00:00Z" });

describe("normalizar / números / palabras", () => {
  test("sin acentos, mayúsculas ni s final", () => {
    assert.equal(normalizar("  Azúcar "), "azucar");
    assert.equal(normalizar("Aceites"), "aceite");
    assert.equal(normalizar("gas"), "gas");
  });
  test("número canónico de México", () => {
    assert.equal(canonicoNumero("33 1234 5678"), "523312345678");
    assert.equal(canonicoNumero("5213312345678"), "523312345678");
    assert.equal(canonicoNumero("+52 33 1234 5678"), "523312345678");
    assert.equal(canonicoNumero("hola"), "");
  });
  test("palabra de alta, deshacer y tablero", () => {
    assert.equal(esPalabraAlta("Hola, quiero la DEMO inventario!"), true);
    assert.equal(esPalabraAlta("hola"), false);
    assert.equal(esDeshacer("Deshacer"), true);
    assert.equal(esDeshacer("deshacer lo de ayer por favor"), false);
    assert.equal(esTablero("Excel"), true);
  });
});

describe("stock y saldos", () => {
  const az = prod("a", "Azúcar", "kg", 10);
  test("suma entradas, resta salidas, ignora anuladas y avisa stock bajo", () => {
    const filas = calcularStock([az], [
      mov({ producto_id: "a", tipo: "entrada", cantidad: 50 }),
      mov({ producto_id: "a", tipo: "salida", cantidad: 45 }),
      mov({ producto_id: "a", tipo: "salida", cantidad: 100, anulado_at: "2026-12-06T20:00:00Z" }),
    ]);
    assert.equal(filas[0].stock, 5);
    assert.equal(filas[0].bajo, true);
  });
  test("sin mínimo, solo avisa si queda negativo", () => {
    const [f] = calcularStock([prod("b", "Bolsa", "caja")], [mov({ producto_id: "b", tipo: "salida", cantidad: 3 })]);
    assert.equal(f.stock, -3);
    assert.equal(f.bajo, true);
  });
  test("saldos: fiado menos pagos, mismo nombre con distinta escritura", () => {
    const movs = [
      mov({ producto_id: "a", tipo: "salida", cantidad: 3, contraparte: "Don Juan", monto: 450, fiado: true }),
      mov({ producto_id: "a", tipo: "salida", cantidad: 1, contraparte: "don juan", monto: 100, fiado: true }),
      mov({ producto_id: "a", tipo: "salida", cantidad: 2, contraparte: "Ana", monto: 80, fiado: false }),
    ];
    const saldos = calcularSaldos(movs, [pago("Don Juan", 200), pago("Don Juan", 50, "2026-12-06T21:00:00Z")]);
    assert.equal(saldos.length, 1);
    assert.equal(saldos[0].saldo, 350);
  });
  test("un pago que salda la deuda la quita de la lista", () => {
    const movs = [mov({ producto_id: "a", tipo: "salida", cantidad: 1, contraparte: "Luis", monto: 100, fiado: true })];
    assert.deepEqual(calcularSaldos(movs, [pago("Luis", 100)]), []);
  });
});

describe("prueba gratuita", () => {
  const base = { estado: "prueba" as const, prueba_vence_at: "2026-12-11T12:00:00Z", limite_movimientos: 50 };
  const ahora = new Date("2026-12-06T12:00:00Z");
  test("dentro de los límites", () => {
    const e = evaluarPrueba(base, 10, ahora);
    assert.equal(e.permitido, true);
    assert.equal(e.restantes, 40);
    assert.equal(e.diasRestantes, 5);
  });
  test("llegó a 50 movimientos", () => assert.deepEqual([evaluarPrueba(base, 50, ahora).permitido, evaluarPrueba(base, 50, ahora).motivo], [false, "limite"]));
  test("pasaron los 5 días", () => assert.equal(evaluarPrueba(base, 3, new Date("2026-12-11T12:00:01Z")).motivo, "vencida"));
  test("plan activo no tiene tope", () => assert.equal(evaluarPrueba({ ...base, estado: "activo" }, 9999, new Date("2027-01-01")).permitido, true));
});

describe("catálogo", () => {
  test("máximo 100 productos y el nuevo se avisa", () => {
    assert.equal(MAX_PRODUCTOS, 100);
    assert.deepEqual(PRODUCTOS_POR_PLAN, { basica: 100, pro: 300, promax: 1000 });
    const t = formatearRegistro([{ tipo: "entrada", cantidad: 5, unidad: "kg", producto: "Sal", contraparte: null, monto: null, fiado: false, stock: 5, aviso: false, nuevo: true }], 1, 50);
    assert.match(t, /Sal \(producto nuevo\)/);
  });
});

describe("planes", () => {
  test("Básica: quien se registró y una persona más; Pro: seis", () => {
    assert.equal(MIEMBROS_POR_PLAN.basica, 2);
    assert.equal(MIEMBROS_POR_PLAN.pro, 6);
  });
});

describe("fechas de México (UTC-6)", () => {
  test("inicio del día y rangos", () => {
    const ahora = new Date("2026-12-06T03:00:00Z"); // 5 de dic, 21:00 en México
    assert.equal(inicioDiaMX(ahora).toISOString(), "2026-12-05T06:00:00.000Z");
    const { desde, hasta } = rangoPeriodo("ayer", ahora);
    assert.equal(desde.toISOString(), "2026-12-04T06:00:00.000Z");
    assert.equal(hasta.toISOString(), "2026-12-05T06:00:00.000Z");
  });
});

describe("sanitizarMovimientos", () => {
  test("acepta lo claro y descarta lo incompleto o raro", () => {
    const items = sanitizarMovimientos([
      { tipo: "entrada", producto: " Azúcar ", cantidad: "50", unidad: "kg" },
      { tipo: "salida", producto: "Bolsa", cantidad: 3, unidad: "caja", contraparte: "Don Juan", monto: "$450", fiado: true },
      { tipo: "salida", producto: "Sal", cantidad: 2, fiado: true },
      { tipo: "traspaso", producto: "X", cantidad: 1 },
      { tipo: "entrada", producto: "Y", cantidad: -4 },
      { tipo: "entrada", producto: "", cantidad: 1 },
      { tipo: "entrada", producto: "Z", cantidad: 1e12 },
    ]);
    assert.equal(items.length, 3);
    assert.equal(items[0].cantidad, 50);
    assert.equal(items[1].monto, 450);
    assert.equal(items[1].fiado, true);
    assert.equal(items[2].fiado, false); // "fiado" sin monto no cuenta
    assert.deepEqual(sanitizarMovimientos("no es arreglo"), []);
  });
});

describe("textos y contexto", () => {
  test("registro avisa stock bajo sin contador ni DESHACER mientras sobran movimientos", () => {
    const t = formatearRegistro([{ tipo: "salida", cantidad: 3, unidad: "caja", producto: "Bolsa", contraparte: "Don Juan", monto: 450, fiado: true, stock: -3, aviso: true }], 12, 50);
    assert.match(t, /Salida: 3 caja de Bolsa → Don Juan/);
    assert.match(t, /a deber/);
    assert.match(t, /⚠️/);
    assert.doesNotMatch(t, /de 50|quedan|DESHACER/);
  });
  test("el contador aparece solo al final de la prueba", () => {
    const l = [{ tipo: "entrada" as const, cantidad: 1, unidad: "kg", producto: "Sal", contraparte: null, monto: null, fiado: false, stock: 1, aviso: false }];
    assert.match(formatearRegistro(l, 42, 50), /Te quedan 8 movimientos de la prueba/);
    assert.match(formatearRegistro(l, 49, 50), /Te queda 1 movimiento/);
    assert.match(formatearRegistro(l, 50, 50), /Llegaste al límite/);
    assert.doesNotMatch(formatearRegistro(l, 999, null), /quedan|límite|DESHACER/);
  });
  test("contexto conserva solo los últimos turnos", () => {
    const turnos = Array.from({ length: 9 }, (_, i) => ({ r: (i % 2 ? "a" : "u") as "u" | "a", t: `m${i}` }));
    assert.equal(recortarContexto(turnos).length, 4);
  });
});

describe("integración con el webhook", () => {
  test("el asistente está detrás de ASISTENTE_ACTIVO y no toca el flujo normal si no atiende", () => {
    const fuente = readFileSync("app/api/whatsapp/webhook/route.ts", "utf8");
    assert.match(fuente, /if \(!consola && asistenteActivo\(\) && !\(text && isOptOutMessage\(text\)\)\)/);
    assert.match(fuente, /if \(atendido\) \{\s*await guardarEntrante\(\);/);
  });
  test("la conversación del asistente queda en el inbox y una persona puede tomarla", () => {
    const fuente = readFileSync("app/api/whatsapp/webhook/route.ts", "utf8");
    // Solo responde si el hilo está en modo IA; si una persona lo tomó, se guarda, se avisa y calla.
    assert.match(fuente, /if \(isMasterAdmin \|\| shouldAutoRespond\(await getConversationMode\(convId, from\)\)\) \{/);
    assert.match(fuente, /else if \(await esDelAsistente\(from\)\.catch\(\(\) => false\)\) \{\s*await guardarEntrante\(\);\s*await registrarAviso\(convId, "sin_respuesta"\);\s*return;/);
    // Cada respuesta del asistente se guarda como saliente de IA.
    assert.match(fuente, /direccion: "saliente", contenido: visible, senderType: "ai", adminActor: "asistente"/);
    const agente = readFileSync("lib/asistente/agente.ts", "utf8");
    assert.doesNotMatch(agente.replace(/input\.enviar \?\? sendWhatsAppText/, ""), /sendWhatsAppText\(/);
    assert.match(agente, /process\.env\.ASISTENTE_ACTIVO === "true"/);
  });
});

describe("respuestaAltaValida", () => {
  test("rechaza saludos y relleno", () => {
    for (const t of ["Hola", "hola!", "Buenos días", "ok", "xxx", "Xxx", "aaaa", "sí", "demo inventario", "12", "👍"]) assert.equal(respuestaAltaValida(t), false, t);
  });
  test("acepta respuestas reales", () => {
    for (const t of ["Distribuidora López", "Vendo pollo", "Inventario y cobros", "Abarrotes", "Ferretería"]) assert.equal(respuestaAltaValida(t), true, t);
  });
});

describe("seguimiento posventa", () => {
  test("cuenta desde lo último entre cancelación y fin de prueba", () => {
    const src = readFileSync("lib/asistente/avisos.ts", "utf8");
    assert.match(src, /Math\.max\(new Date\(e\.cancelado_at\)\.getTime\(\), new Date\(e\.prueba_vence_at\)\.getTime\(\)\)/);
  });
});

describe("contraseña del tablero", () => {
  test("pone, quita, pide ayuda o rechaza", () => {
    assert.deepEqual(parseComandoClave("CONTRASEÑA tienda2026"), { accion: "poner", clave: "tienda2026" });
    assert.deepEqual(parseComandoClave("contrasena: Tienda-2026"), { accion: "poner", clave: "Tienda-2026" });
    assert.deepEqual(parseComandoClave("Contraseña"), { accion: "ayuda" });
    assert.deepEqual(parseComandoClave("contraseña 123"), { accion: "invalida" });
    assert.deepEqual(parseComandoClave("contraseña mi clave"), { accion: "invalida" });
    assert.deepEqual(parseComandoClave("QUITAR CONTRASEÑA"), { accion: "quitar" });
    assert.deepEqual(parseComandoClave("quitar la contraseña del tablero"), { accion: "quitar" });
  });
  test("no se confunde con mensajes normales", () => {
    for (const t of ["Entraron 50 kg de azúcar", "contraseñas", "Clave de producto 123", "¿cuál es la contraseña?"]) assert.equal(parseComandoClave(t), null, t);
  });
});

describe("audios, fotos y contraseña en el agente", () => {
  const agente = readFileSync("lib/asistente/agente.ts", "utf8");
  test("la contraseña se atiende antes de la IA y no se guarda en el contexto", () => {
    const iClave = agente.indexOf("parseComandoClave(input.text)");
    assert.ok(iClave > 0 && iClave < agente.indexOf("correrAgente(input.text"));
    assert.ok(iClave < agente.indexOf("guardarContexto"));
  });
  test("solo se transcribe a miembros o a quien está en el alta", () => {
    assert.match(agente, /input\.audio && \(await store\.getAlta\(numero\)\)/);
  });
  test("tablero y Excel revisan la cookie cuando hay contraseña", () => {
    // La contraseña del dueño se sigue aceptando dentro de identificar(); tablero y APIs pasan por ahí.
    assert.match(readFileSync("lib/asistente/sesion.ts", "utf8"), /accesoTablero\(token, espacio\.tablero_clave_hash/);
    assert.match(readFileSync("app/asistente/[token]/_tablero/abrir.tsx", "utf8"), /await identificar\(token, espacio, jar\)/);
    for (const api of ["excel", "pdf", "modulos", "whatsapp", "equipo", "chat", "leads", "conexiones"]) assert.match(readFileSync(`app/api/asistente/[token]/${api}/route.ts`, "utf8"), /await accesoApi\(token, espacio\)/, api);
    // Cada sección del tablero pasa por el mismo acceso y regresa el candado si no lo hay.
    for (const s of ["", "inventario", "cobros", "clientes", "leads", "correos", "recordatorios", "whatsapp", "anuncios", "articulos", "automatizaciones", "tablas", "conexiones", "ajustes"]) {
      const src = readFileSync(`app/asistente/[token]/${s ? `${s}/` : ""}page.tsx`, "utf8");
      assert.match(src, /await abrirTablero\(params/, s);
      assert.match(src, /if \("candado" in t\) return t\.candado;/, s);
    }
  });
});
