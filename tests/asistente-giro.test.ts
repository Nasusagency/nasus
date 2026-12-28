import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { enlaceWhatsappAlta, esGiroAlta, esIntencionPrueba, giroDePalabraAlta, QUE_REGISTRAR_GIRO } from "@/lib/asistente/giro";
import { calcularStock, formatearFaltantes, TEXTO_PREGUNTA_NEGOCIO, textoBienvenida, textoPreguntaNegocio, type Movimiento } from "@/lib/asistente/core";
import { bloqueBienvenidaPlan } from "@/lib/asistente/correo-bienvenida";
import { columnasConPropias, generarPdfTablero, MAX_COLUMNAS_PROPIAS, textoPdf } from "@/lib/asistente/pdf";
import type { EsquemaNegocio } from "@/lib/asistente/esquema";
import { textoAHtml } from "@/lib/email/core";

describe("giro de la web a WhatsApp", () => {
  test("el texto prellenado trae el giro", () => {
    assert.equal(giroDePalabraAlta("demo inventario"), "inventario");
    assert.equal(giroDePalabraAlta("Demo Pedidos"), "pedidos");
    assert.equal(giroDePalabraAlta("hola, demo ventas"), "pedidos");
    assert.equal(giroDePalabraAlta("demo citas"), "citas");
    assert.equal(giroDePalabraAlta("DEMO AGENDA"), "citas");
    assert.equal(giroDePalabraAlta("quiero una demo"), null);
    assert.equal(giroDePalabraAlta("pedidos"), null);
  });
  test("enlace a WhatsApp con un mensaje humano (no una contraseña)", () => {
    const texto = (u: string) => decodeURIComponent(u.split("text=")[1]);
    assert.equal(texto(enlaceWhatsappAlta(null)), "Hola, quiero probar Nasus Assistant 5 días gratis");
    assert.equal(texto(enlaceWhatsappAlta("pedidos")), "Hola, quiero probar Nasus Assistant 5 días gratis para mis pedidos y ventas");
    assert.ok(esIntencionPrueba(texto(enlaceWhatsappAlta(null))));
    assert.equal(giroDePalabraAlta(texto(enlaceWhatsappAlta(null))), null, "sin giro elegido: sin giro");
    for (const g of ["inventario", "pedidos", "citas"] as const) assert.equal(giroDePalabraAlta(decodeURIComponent(enlaceWhatsappAlta(g).split("text=")[1])), g);
  });
  test("intención de probar: el texto prellenado aunque lo editen, sin confundir a prospectos de la agencia", () => {
    for (const t of ["hola quiero probar nasus assistant", "Nasus Assistant prueba?", "demo inventario", "Hola, quiero probar Nasus Assistant 5 días gratis para mis citas"]) assert.ok(esIntencionPrueba(t), t);
    for (const t of ["hola", "¿tienen prueba gratis?", "quiero probarlo gratis", "vi lo de Nasus Assistant pero quiero algo a la medida", "quiero un asistente de whatsapp para mi empresa", "quiero una demo", "precio"]) assert.ok(!esIntencionPrueba(t), t);
    assert.equal(giroDePalabraAlta("quiero probar nasus assistant gratis para mi inventario"), "inventario");
    assert.equal(giroDePalabraAlta("nasus assistant prueba para mis ventas"), "pedidos");
  });
  test("esGiroAlta solo acepta los tres", () => {
    assert.ok(esGiroAlta("citas"));
    assert.ok(!esGiroAlta("1"));
    assert.ok(!esGiroAlta(null));
  });
  test("saludo y bienvenida según el giro", () => {
    assert.equal(textoPreguntaNegocio(null), TEXTO_PREGUNTA_NEGOCIO);
    assert.match(textoPreguntaNegocio("citas"), /tus citas/);
    assert.match(textoPreguntaNegocio("pedidos"), /pedidos y ventas/);
    const vence = new Date(Date.now() + 5 * 86_400_000).toISOString();
    assert.match(textoBienvenida("Spa Luna", vence, 50, "https://x", "citas"), /Cita con Laura/);
    assert.match(textoBienvenida("Pastelería", vence, 50, "https://x", "pedidos"), /Pedido de Laura/);
    assert.match(textoBienvenida("Abarrotes", vence, 50, "https://x"), /200 kg de azúcar/);
    assert.ok(QUE_REGISTRAR_GIRO.citas.length > 5);
  });
  test("con giro conocido el alta no vuelve a preguntar qué registrar", () => {
    const src = readFileSync("lib/asistente/agente.ts", "utf8");
    assert.match(src, /if \(alta\.giro\) return darBienvenida/);
    assert.match(src, /if \(giro\) return darBienvenida/);
    assert.match(src, /olvidarCorreoAlta/);
  });
});

describe("¿qué me falta?", () => {
  const prods = [{ id: "a", nombre: "Azúcar", unidad: "kg", stock_minimo: null }, { id: "b", nombre: "Bolsa", unidad: "caja", stock_minimo: 10 }, { id: "c", nombre: "Café", unidad: "kg", stock_minimo: null }];
  const m = (producto_id: string, tipo: "entrada" | "salida", cantidad: number): Movimiento => ({ id: producto_id + tipo + cantidad, producto_id, tipo, cantidad, contraparte: null, monto: null, fiado: false, nota: null, registrado_por: null, anulado_at: null, created_at: new Date().toISOString() });
  test("lista lo que se acabó o quedó bajo su mínimo", () => {
    const t = formatearFaltantes(calcularStock(prods, [m("a", "entrada", 5), m("a", "salida", 5), m("b", "entrada", 8), m("c", "entrada", 3)]));
    assert.match(t, /Azúcar: se acabó/);
    assert.match(t, /Bolsa: quedan 8 caja/);
    assert.doesNotMatch(t, /Café/);
  });
  test("sin faltantes", () => {
    assert.match(formatearFaltantes(calcularStock(prods.slice(2), [m("c", "entrada", 3)])), /No te falta nada/);
  });
  test("el prompt lo manda a consultar_stock con faltantes", () => {
    const src = readFileSync("lib/asistente/herramientas.ts", "utf8");
    assert.match(src, /¿Qué me falta\?».*faltantes=true/);
  });
  test("las sugerencias del chat de prueba son lo que puede hacer", () => {
    const src = readFileSync("app/asistente/Demo.tsx", "utf8");
    for (const s of ["Recuérdame en 1 hora", "¿Qué me falta?", "Hazme el resumen del día", "Entrada de 50 kg de azúcar"]) assert.ok(src.includes(s), s);
    assert.doesNotMatch(readFileSync("lib/asistente/demo.ts", "utf8"), /citas \? \[/); // recordatorios en todos los giros
  });
});

describe("correo de bienvenida por plan", () => {
  test("Básica con tarjeta: precio, cancelar y ejemplos del giro", () => {
    const b = bloqueBienvenidaPlan("basica", "citas", true);
    assert.match(b, /Cita con Laura/);
    assert.match(b, /Tu plan Básica incluye/);
    assert.match(b, /CANCELAR MEMBRESÍA/);
  });
  test("Pro: se empieza solo, sin prometer que alguien escribirá", () => {
    const b = bloqueBienvenidaPlan("pro", null, false);
    assert.match(b, /Tu plan Pro incluye/);
    assert.doesNotMatch(b, /Nuestro equipo te escribe/);
    assert.match(b, /200 kg de azúcar/);
  });
  test("el registro lo manda una vez por número", () => {
    const src = readFileSync("app/api/asistente/registro/route.ts", "utf8");
    assert.match(src, /plantillaSlug: "asistente_bienvenida"/);
    assert.match(src, /idempotencyKey: `asistente_bienvenida:\$\{numero\}`/);
  });
});

describe("PDF del tablero", () => {
  test("quita lo que Helvetica no puede dibujar", () => {
    assert.equal(textoPdf("Bolsa 🛍️ grande\nÑandú"), "Bolsa grande Ñandú");
  });
  test("genera un PDF válido aun con emojis y muchos movimientos", async () => {
    const movs = Array.from({ length: 120 }, (_, i) => ({ id: String(i), producto_id: "a", tipo: i % 2 ? "salida" : "entrada", cantidad: i + 1, contraparte: "Don Juan 😀", monto: 10, fiado: true, nota: null, registrado_por: null, anulado_at: null, created_at: new Date().toISOString() })) as Movimiento[];
    const pdf = await generarPdfTablero("Tienda 🏪", [{ id: "a", nombre: "Azúcar", unidad: "kg", stock_minimo: null }], movs, []);
    assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), "%PDF-");
    assert.ok(pdf.length > 2000);
  });
  test("incluye campos propios y tablas del negocio sin romperse", async () => {
    const c = (objeto: string, clave: string, nombre: string, tipo = "texto") => ({ objeto, clave, nombre, tipo, opciones: [] });
    const campos = [
      ...Array.from({ length: 6 }, (_, i) => c("productos", `p${i}`, `Campo ${i}`)),
      c("movimientos", "codigo", "Código cliente"),
      c("o:mascotas", "nombre", "Nombre 🐶"), c("o:mascotas", "peso", "Peso", "numero"),
    ] as unknown as EsquemaNegocio["campos"];
    const esquema = { objetos: [{ clave: "mascotas", nombre: "Mascotas" }], campos } as unknown as EsquemaNegocio;
    const movs = [{ id: "1", producto_id: "a", tipo: "salida", cantidad: 2, contraparte: null, monto: 30, fiado: false, nota: null, registrado_por: null, anulado_at: null, created_at: new Date().toISOString(), extra: { codigo: "C-12" } }] as Movimiento[];
    const pdf = await generarPdfTablero("Vete", [{ id: "a", nombre: "Croquetas", unidad: "kg", stock_minimo: null, extra: { p0: "Adulto" } }], movs, [], new Date(),
      { esquema, tablas: [{ clave: "mascotas", nombre: "Mascotas", registros: [{ datos: { nombre: "Firulais 🐕", peso: 12 }, created_at: new Date().toISOString() }] }] });
    assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), "%PDF-");
  });
  test("reparte el ancho: base + 4 propias caben en la hoja y el resto se anota", () => {
    const base = [{ t: "A", w: 260 }, { t: "B", w: 272 }];
    const propias = Array.from({ length: 6 }, (_, i) => ({ clave: `c${i}`, nombre: `C${i}`, tipo: "texto" })) as unknown as EsquemaNegocio["campos"];
    const r = columnasConPropias(base, propias);
    assert.equal(r.mostradas.length, MAX_COLUMNAS_PROPIAS);
    assert.equal(r.fuera, 2);
    assert.ok(r.columnas.reduce((s, x) => s + x.w, 0) <= 532);
    assert.deepEqual(columnasConPropias(base, []).columnas, base);
  });
});

describe("correo con botón a WhatsApp", () => {
  test("el botón va en el HTML, escapado y solo https", () => {
    const html = textoAHtml("Hola", undefined, null, { texto: "Abrir WhatsApp", url: "https://wa.me/523329621602?text=demo%20citas&x=1" });
    assert.match(html, /<a href="https:\/\/wa\.me\/523329621602\?text=demo%20citas&amp;x=1"/);
    assert.match(html, />Abrir WhatsApp<\/a>/);
    assert.doesNotMatch(textoAHtml("Hola", undefined, null, { texto: "x", url: "javascript:alert(1)" }), /javascript/);
  });
  test("el correo se borra antes de enviarlo y una sola vez", () => {
    const src = readFileSync("lib/asistente/avisos.ts", "utf8");
    assert.match(src, /update\(\{ correo: null, correo_recordatorio_at/);
    assert.match(src, /plantillaSlug: "asistente_activa_prueba"/);
  });
});

describe("reloj de avisos (0047)", () => {
  test("seguimiento con greatest() y sin el resumen de la noche", () => {
    const sql = readFileSync("supabase/migrations/0047_asistente_bienvenida_sin_resumen.sql", "utf8");
    const cron = sql.slice(sql.indexOf("cron.schedule"));
    assert.match(cron, /greatest\(cancelado_at, prueba_vence_at\) <= now\(\) - interval '2 days'/);
    assert.match(cron, /correo is not null and updated_at <= now\(\) - interval '1 hour'/);
    assert.doesNotMatch(cron, /resumen/);
  });
});

describe("planes: solo prometen lo que existe", () => {
  test("lo pendiente va aparte y nunca en el correo de bienvenida", async () => {
    const { PLANES, PRONTO } = await import("@/lib/asistente/planes");
    const { MIEMBROS_POR_PLAN } = await import("@/lib/asistente/core");
    const todo = PLANES.flatMap((p) => p.incluye).join(" ");
    for (const pendiente of [/tu propio n[uú]mero/i, /sin l[ií]mite/i, /cotizador/i, /clientes te trae/i, /asistente de voz/i]) assert.doesNotMatch(todo, pendiente);
    // Anuncios y artículos ya existen, solo en Pro Max.
    const soloPromax = PLANES.filter((p) => p.id !== "promax").flatMap((p) => p.incluye).join(" ");
    assert.doesNotMatch(soloPromax, /anuncios|art[ií]culos/i);
    assert.ok(PLANES.find((p) => p.id === "pro")!.proximamente.some((x) => /WhatsApp/.test(x.texto)));
    assert.ok(PLANES.find((p) => p.id === "promax")!.proximamente.length > 0);
    assert.ok(PRONTO.length > 0);
    for (const p of PLANES) assert.match(p.personas, new RegExp(String(MIEMBROS_POR_PLAN[p.id])));
    const b = bloqueBienvenidaPlan("promax", "inventario", false);
    assert.doesNotMatch(b, /clientes te trae/i);
  });
});

import { parseNombreNegocio, textoBienvenidaRapida } from "../lib/asistente/core";

describe("prueba al primer mensaje", () => {
  test("nombre del negocio después", () => {
    assert.equal(parseNombreNegocio("Mi negocio se llama Abarrotes Lupita"), "Abarrotes Lupita");
    assert.equal(parseNombreNegocio("Mi tienda se llama La Esquina."), "La Esquina");
    assert.equal(parseNombreNegocio("Se llama Don Juan"), null, "respuesta a otra pregunta");
    assert.equal(parseNombreNegocio("Se llama La Esquina", true), "La Esquina", "con nombre provisional sí");
    assert.equal(parseNombreNegocio("Nombre: Pan <b>Rico</b>", true), "Pan b Rico /b");
    assert.equal(parseNombreNegocio("vendí 3 cocas"), null);
    assert.equal(parseNombreNegocio("mi negocio se llama x"), null);
  });
  test("la bienvenida guía el uso (audio) y no pregunta antes", () => {
    const t = textoBienvenidaRapida("2026-12-17T18:00:00Z", 50, "https://nasus.mx/asistente/x", "inventario");
    assert.match(t, /ya empezó/);
    assert.match(t, /audio/);
    assert.match(t, /sin tarjeta/);
    assert.match(t, /Mi negocio se llama/);
    assert.match(textoBienvenidaRapida("2026-12-17T18:00:00Z", 50, "u", "citas"), /agendaras una cita/);
  });
});

test("giro: campaña de anuncio de Nasus Assistant", async () => {
  const { esCampanaAsistente } = await import("../lib/asistente/giro");
  for (const n of ["Nasus Assistant · Inventario", "NasusAssistant dic", "Prueba NASUS ASSISTANT 5 días", "promo-nasusassistant", "nasus_assistant_ig"]) assert.equal(esCampanaAsistente(n), true, n);
  for (const n of ["Agencia · Leads", "Nasus WhatsApp Assistant · leads", "Asistente WhatsApp tiendas", "asistente_ig", "WhatsApp Assistant", "", null]) assert.equal(esCampanaAsistente(n as string), false, String(n));
});
