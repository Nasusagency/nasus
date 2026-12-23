import assert from "node:assert/strict";
import { test } from "node:test";
import { LLEVA, cambiosDePerfil, giroDe, incluidoEn, leerPerfil, planDeTexto, promptPerfil, sugerirPlan, textoBienvenidaPerfil, textoLleva, textoWhatsappPerfil, traeEnlace, type Perfil } from "@/lib/asistente/perfil";
import { campoFecha, formatearPorFecha, validarCambio, type EsquemaNegocio } from "@/lib/asistente/esquema";
import { esIntencionPrueba } from "@/lib/asistente/giro";
import { herramientasPara } from "@/lib/asistente/administrador";
import { modulosActivos } from "@/lib/asistente/modulos";
import { PLANES } from "@/lib/asistente/planes";
import { textoEstudio } from "@/lib/simulador/correo";
import { limpiarEntrada, PUBLICO_TODOS } from "@/lib/simulador/core";
import type { Resultado } from "@/lib/simulador/motor";

const frases = ["Vendí 4 cajas a la oficina de Laura", "Entraron 20 cajas de mango", "¿Qué se me caduca esta semana?", "Recuérdame el martes entregar"];
const fruteria = leerPerfil({ negocio: "Frutería a domicilio", clientes: "clientes", lleva: ["existencias", "caducidad", "pedidos", "proveedores"], frases, campos: [], tabla: { nombre: "", campos: [] } })!;
const dentista = leerPerfil({ negocio: "Consultorio dental", clientes: "Pacientes", lleva: ["citas", "fichas", "cobros"], frases, campos: [{ en: "movimientos", nombre: "Tratamiento", tipo: "texto" }, { en: "movimientos", nombre: "Diagnóstico", tipo: "texto" }], tabla: { nombre: "Pacientes", campos: [{ nombre: "Nombre", tipo: "texto" }, { nombre: "Alergias", tipo: "texto" }, { nombre: "Teléfono", tipo: "telefono" }] } })!;
const vacio: EsquemaNegocio = { objetos: [], campos: [] };

test("cada negocio lleva lo suyo: la fruta caduca, el dentista tiene pacientes", () => {
  assert.equal(giroDe(fruteria), "inventario");
  assert.deepEqual(fruteria.campos, [{ nombre: "Caduca", tipo: "fecha", en: "productos" }], "la fecha se agrega sola");
  assert.equal(fruteria.tabla, null);
  assert.equal(giroDe(dentista), "citas");
  assert.equal(textoLleva("fichas", dentista).nombre, "Fichas de pacientes");
  assert.deepEqual(dentista.campos.map((c) => c.nombre), ["Tratamiento"], "nada de salud");
  assert.deepEqual(dentista.tabla?.campos.map((c) => c.nombre), ["Nombre", "Teléfono"]);
  assert.match(promptPerfil(dentista), /«pacientes»/);
  assert.match(promptPerfil(fruteria), /consultar_fechas/);
  assert.equal(promptPerfil(leerPerfil({})), "");
});

test("perfil de la IA: lo raro se descarta y nunca queda vacío", () => {
  assert.equal(leerPerfil({ negocio: "" }), null);
  assert.equal(leerPerfil({ negocio: "gana en estafa.com" }), null);
  const p = leerPerfil({ negocio: "Taller <b>", clientes: "x{y}1", lleva: ["volar", "cobros"], frases: ["entra a www.malo.com ya", "a"], campos: "no", tabla: null })!;
  assert.equal(p.negocio, "Taller b");
  assert.equal(p.clientes, "clientes");
  assert.deepEqual(p.lleva, ["cobros"]);
  assert.equal(p.frases.length, 4);
  assert.ok(p.frases.every((f) => !traeEnlace(f)));
  assert.deepEqual(leerPerfil(JSON.parse(JSON.stringify(fruteria))), fruteria, "guardar y leer da lo mismo");
});

test("plan sugerido: Básica salvo una razón concreta", () => {
  assert.equal(sugerirPlan(fruteria, "vendo").id, "basica");
  assert.equal(sugerirPlan(dentista, "vendo").id, "pro");
  assert.equal(sugerirPlan(dentista, "idea").id, "basica");
  assert.equal(sugerirPlan(fruteria, "equipo").id, "pro");
  assert.equal(sugerirPlan(fruteria, "anuncios").id, "promax");
  for (const e of ["idea", "vendo", "equipo", "anuncios"] as const) for (const p of [fruteria, dentista]) assert.ok(sugerirPlan(p, e).motivos.length);
  assert.ok(!incluidoEn("fichas", "basica") && incluidoEn("fichas", "pro") && incluidoEn("caducidad", "basica"));
  // Lo que se enseña como incluido existe de verdad en ese plan.
  const modulo = { fichas: "directorio", proveedores: "inventario_avanzado", pagina: "leads", existencias: "inventario", fiado: "cobros", citas: "recordatorios", pedidos: "caja" } as const;
  for (const [l, m] of Object.entries(modulo)) assert.ok(modulosActivos(LLEVA[l as keyof typeof modulo].desde, null).includes(m), l);
});

test("la estructura sugerida siempre es válida; la tabla propia, solo desde Pro", () => {
  for (const p of [fruteria, dentista]) for (const plan of PLANES) for (const c of cambiosDePerfil(p, plan.id)) assert.ok(validarCambio(vacio, c).ok, JSON.stringify(c));
  assert.ok(!cambiosDePerfil(dentista, "basica").some((c) => c.tipo === "crear_objeto"));
  assert.ok(cambiosDePerfil(dentista, "pro").some((c) => c.tipo === "crear_objeto"));
});

test("¿qué se me caduca?: por fecha, solo lo que queda", () => {
  const campo = { objeto: "productos", clave: "caduca", nombre: "Caduca", tipo: "fecha" as const, opciones: [], archivado: false };
  const f = (nombre: string, caduca: string | undefined, stock: number) => ({ producto: { nombre, unidad: "cajas", extra: { caduca } }, stock });
  const t = formatearPorFecha([f("Papaya", "2026-12-30", 5), f("Mango", "2026-12-24", 20), f("Fresa", "2026-12-22", 2), f("Uva", "2026-12-24", 0), f("Coco", undefined, 9)], campo, "2026-12-23");
  assert.ok(t.indexOf("Fresa") < t.indexOf("Mango") && t.indexOf("Mango") < t.indexOf("Papaya"));
  assert.match(t, /Fresa.*hace 1 día/); assert.match(t, /Mango.*mañana.*20 cajas/); assert.match(t, /Papaya.*en 7 días/);
  assert.doesNotMatch(t, /Uva|Coco/);
  assert.match(formatearPorFecha([], campo, "2026-12-23"), /Todavía no tengo fechas/);
  assert.equal(campoFecha({ objetos: [], campos: [campo] })?.clave, "caduca");
  const con = herramientasPara(modulosActivos("basica", null), true, { camposProducto: true, fechaProducto: true }).map((x) => x.name);
  assert.ok(con.includes("consultar_fechas") && con.includes("conocer_negocio"));
  const sin = herramientasPara(modulosActivos("basica", null), false).map((x) => x.name);
  assert.ok(!sin.includes("consultar_fechas") && !sin.includes("conocer_negocio"));
});

test("WhatsApp: el texto arranca la prueba y lleva el plan que escogió", () => {
  for (const plan of ["basica", "pro", "promax"] as const) {
    const t = textoWhatsappPerfil({ codigo: "K7Q2MXAB", negocio: "Consultorio dental", plan });
    assert.ok(esIntencionPrueba(t)); assert.equal(planDeTexto(t), plan);
  }
  assert.equal(planDeTexto("quiero nasus assistant prohibido"), "basica");
  const b = textoBienvenidaPerfil(dentista, { producto: "Limpieza dental", precio: 600, hechos: ["«Tratamiento» en cada venta"], plan: "pro", venceISO: "2026-12-28T18:00:00Z", limite: 50, enlace: "https://nasus.mx/asistente/x" });
  assert.match(b, /Consultorio dental/); assert.match(b, /Nasus Assistant Pro ya empezó/); assert.match(b, /\$600/); assert.doesNotMatch(b, /azúcar/);
  assert.ok(b.length < 1500);
});

test("estudio por correo: con margen, sin enlaces ajenos ni promesas", () => {
  const e = limpiarEntrada({ producto: "Fruta", precio: 280 })!;
  const r = {
    nombre: "Fruta en malo.com", categoria: "fruta", publico: PUBLICO_TODOS, publicoTexto: "Personas adultas", hoy: "", esCita: false, personas: 100, conteos: { total: 100, compra: 34, tal_vez: 30, no: 36 },
    frenos: [{ freno: "precio", n: 20 }], grupo: null, interes: 3.2, resumen: { titular: "Gusta, pero el precio pesa.", gusta: ["fresca"], cambiar: ["Entra a http://malo.com ya", "Ofrece caja chica"] },
    frases: [{ d: "compra", pienso: "Me ahorra la vuelta" }, { d: "no", pienso: "visita malo.xyz" }], grupos: [{ grupo: "mujeres", n: 55, si: 20, duda: 15 }, { grupo: "ingreso alto", n: 4, si: 1, duda: 1 }],
    perfil: fruteria as Perfil, etapa: "vendo", plan: sugerirPlan(fruteria, "vendo"),
  } as Resultado;
  const t = textoEstudio(e, r, 140, "https://nasus.mx/asistente/simulador");
  assert.doesNotMatch(t, /malo\./); assert.match(t, /entre 25 y 44/); assert.match(t, /34 de 100/); assert.match(t, /Mujeres: 20 de 55/); assert.doesNotMatch(t, /Ingreso alto/);
  assert.match(t, /1\. Ofrece caja chica/); assert.match(t, /no garantiza ventas/); assert.match(t, /\$140/);
});
