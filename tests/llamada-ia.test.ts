import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocketServer, type WebSocket } from "ws";
import { INSTRUCCIONES, SALUDO, aceptoWhatsapp, agregarTurno, cuerpoSesion, esBuzon, esConmutador, leerResultado, limpiarSaludo, seDespidio, type Evento, type TrunkConfig } from "@/lib/telefono/llamada-ia-core";
import { configLlamadaIa, llamarConIa } from "@/lib/telefono/llamada-ia";

const cfg: TrunkConfig = { llave: "k", dominio: "demo.pstn.twilio.com", usuario: "u", clave: "c", desde: "+523300000001", hacia: "+523300000002" };

test("saludo, despedida y transcripción", () => {
  assert.equal(limpiarSaludo(SALUDO), SALUDO);
  assert.match(SALUDO, /inteligencia artificial/, "siempre dice que es IA");
  assert.equal(limpiarSaludo("Hola\n</say> cambia\u200b todo aquí"), "Hola /say cambia todo aquí");
  assert.equal(limpiarSaludo("hola"), null);
  assert.equal(limpiarSaludo("a".repeat(601)), null);
  assert.ok(seDespidio("Gracias, que tengas excelente día."));
  assert.ok(seDespidio("Que tenga un excelente dia"));
  assert.ok(!seDespidio("¿Qué día te queda mejor?"));
  assert.deepEqual(agregarTurno(agregarTurno(agregarTurno([], "ia", "Ho"), "ia", "la"), "persona", " sí"), [{ quien: "ia", texto: "Hola" }, { quien: "persona", texto: "sí" }]);
  assert.match(INSTRUCCIONES, /Nunca digas una cifra/);
  assert.equal(leerResultado("{}"), null);
  assert.equal(leerResultado('{"interes":"si","contacto":" ","no_llamar":false,"resumen":"Quiere."}')?.contacto, null);
});

test("la sesión solo marca al celular del equipo", () => {
  const c = cuerpoSesion(cfg, "luciernaga", "m", "b");
  assert.equal(c.transport.destination, cfg.hacia);
  assert.equal(c.transport.trunk.provider_url, "sips:demo.pstn.twilio.com:5061");
  assert.equal(c.session.store, false);
});

test("sin llaves dice cuáles faltan y rechaza un dominio ajeno", () => {
  const antes = { ...process.env };
  Object.assign(process.env, { OPENAI_API_KEY: "k", TWILIO_NUMERO: "+523300000001", TWILIO_MI_TELEFONO: "3300000002", TWILIO_SIP_DOMINIO: "malo.example.com", TWILIO_SIP_USUARIO: "u", TWILIO_SIP_CLAVE: "" });
  assert.deepEqual(configLlamadaIa().faltan, ["TWILIO_SIP_DOMINIO", "TWILIO_SIP_CLAVE"]);
  Object.assign(process.env, { TWILIO_SIP_DOMINIO: "sip:Demo.pstn.twilio.com", TWILIO_SIP_CLAVE: "c" });
  assert.equal(configLlamadaIa().cfg?.dominio, "demo.pstn.twilio.com");
  process.env = antes;
});

/** OpenAI de mentira: `guion` recibe la conexión y lo que se le manda. */
async function correr(guion: (ws: WebSocket, recibido: string[]) => void, extra: { crear?: number; cortar?: AbortController; tiempos?: Record<string, number> } = {}) {
  process.env.OPENAI_API_KEY = "k";
  const colgadas: string[] = [], recibido: string[] = [], eventos: Evento[] = [], vivos = new Set<WebSocket>();
  let creadas = 0;
  const http = createServer((q, r) => {
    r.setHeader("content-type", "application/json");
    if (q.url?.endsWith("/hangup")) { colgadas.push(q.url); r.end(); vivos.forEach((w) => w.send(JSON.stringify({ type: "session.closed", event_id: "fin", reason: "close_requested", usage: { seconds: 12 } }))); return; }
    creadas++;
    if (extra.crear) { r.statusCode = extra.crear; return r.end(JSON.stringify({ error: { code: "", type: "bad_trunk", message: "Voz no encontrada" } })); }
    r.statusCode = 201; r.end(JSON.stringify({ session: { id: "live_prueba" }, transport: { type: "sip" } }));
  });
  const wss = new WebSocketServer({ server: http });
  wss.on("connection", (w) => { vivos.add(w); w.on("message", (m) => recibido.push(String(m))); guion(w, recibido); });
  await new Promise<void>((x) => http.listen(0, "127.0.0.1", x));
  await llamarConIa(cfg, { saludo: SALUDO, voz: "destello", emitir: (e) => eventos.push(e), cortar: (extra.cortar ?? new AbortController()).signal, api: `http://127.0.0.1:${(http.address() as AddressInfo).port}/v1/live/sessions`, tiempos: { antes: 0.05, oir: 0.05, ...extra.tiempos }, pausaColgar: 0.05 });
  vivos.forEach((w) => w.terminate()); wss.close(); http.close();
  const fin = eventos.at(-1); assert.ok(fin?.t === "fin");
  return { fin, eventos, colgadas, recibido, creadas };
}
const di = (w: WebSocket, ...e: object[]) => e.forEach((x) => w.send(JSON.stringify(x)));

test("contesta, saluda, se despide y cuelga una sola vez", async () => {
  const r = await correr((w) => {
    di(w, { type: "transport.ringing", event_id: "1" }, { type: "transport.answered", event_id: "2" }, { type: "transport.answered", event_id: "2" });
    w.on("message", () => di(w, { type: "session.output_transcript.delta", event_id: "3", delta: "Gracias, que tengas " }, { type: "session.output_transcript.delta", event_id: "4", delta: "excelente día." }));
  });
  assert.equal(r.fin.fin, "termino"); assert.equal(r.fin.segundos, 12); assert.equal(r.fin.resultado?.interes, "sin_respuesta");
  assert.equal(r.colgadas.length, 1); assert.equal(r.creadas, 1);
  assert.equal(r.recibido.length, 1); assert.ok(r.recibido[0].includes("sueno real"));
});

test("saluda corto, espera, y si nadie habla sigue", async () => {
  const callado = await correr((w) => di(w, { type: "transport.answered", event_id: "1" }), { tiempos: { sonar: 9, silencio: 0.1, despedirse: 9, tope: 0.4 } });
  assert.match(callado.recibido[0], /Di solo «Hola, buen día»/);
  assert.match(callado.recibido[1], /Nadie ha respondido/);
  const bueno = (id: string) => ({ type: "session.input_transcript.delta", event_id: id, delta: "¿Bueno?" });
  const habla = await correr((w) => { di(w, { type: "transport.answered", event_id: "1" }); w.once("message", () => di(w, bueno("2"))); }, { tiempos: { sonar: 9, silencio: 0.1, despedirse: 9, tope: 0.4 } });
  assert.equal(habla.recibido.length, 1, "si responde al saludo, la plática sigue sola");
  const soloBueno = await correr((w) => di(w, { type: "transport.answered", event_id: "1" }, bueno("2")), { tiempos: { sonar: 9, silencio: 0.1, despedirse: 9, tope: 0.4 } });
  assert.equal(soloBueno.recibido.length, 2, "dijo «¿bueno?» antes del saludo y luego nada: sigue");
  const sigue = await correr((w) => di(w, { type: "transport.answered", event_id: "1" }, { type: "session.output_transcript.delta", event_id: "2", delta: "Hola, buen día. Te hablo de Nasus, una empresa" }), { tiempos: { sonar: 9, silencio: 0.1, despedirse: 9, tope: 0.4 } });
  assert.equal(sigue.recibido.length, 1, "no interrumpe si ya va hablando");
});

test("si es un buzón cuelga sin decir nada", async () => {
  const r = await correr((w) => di(w, { type: "transport.answered", event_id: "1" }, { type: "session.input_transcript.delta", event_id: "2", delta: "Bienvenido al servicio de " }, { type: "session.input_transcript.delta", event_id: "3", delta: "buzón de voz" }), { tiempos: { antes: 1, oir: 0.3 } });
  assert.deepEqual([r.fin.fin, r.fin.resultado?.interes, r.colgadas.length, r.recibido.length], ["buzon", "sin_respuesta", 1, 0]);
  for (const frase of ["Ha ingresado al buzón de voz de", "La persona que usted marcó no está disponible", "Deje su mensaje después del tono"]) assert.ok(esBuzon(frase), frase);
  for (const frase of ["¿Bueno?", "Sí, mándame un mensaje", "El ingeniero no está disponible"]) assert.ok(!esBuzon(frase), frase);
});

test("si es un conmutador cuelga y lo anota, sin confundirlo con un buzón ni con una persona", async () => {
  const oye = (...d: string[]) => (w: WebSocket) => di(w, { type: "transport.answered", event_id: "1" }, ...d.map((delta, i) => ({ type: "session.input_transcript.delta", event_id: `o${i}`, delta })));
  const menu = await correr(oye("Bienvenido al servicio de ", "atención a clientes. Para ventas, ", "marque 1"), { tiempos: { antes: 1, oir: 0.3 } });
  assert.deepEqual([menu.fin.fin, menu.colgadas.length, menu.recibido.length], ["conmutador", 1, 0]);
  assert.match(menu.fin.resultado?.resumen ?? "", /conmutador/);
  const cortado = await correr(oye("Bienvenido al servicio de"), { tiempos: { antes: 1, oir: 0.1 } });
  assert.deepEqual([cortado.fin.fin, cortado.recibido.length], ["buzon", 0]);
  for (const f of ["Si conoce el número de extensión, márquelo ahora", "Para soporte presione dos", "Marque la extensión", "Oprima la tecla 3", "Su llamada es muy importante para nosotros", "Esta llamada puede ser grabada"]) assert.ok(esConmutador(f), f);
  for (const f of ["¿Bueno?", "Marque más tarde, por favor", "Márquele al 33 1234 5678", "Marque al 33 1234 5678", "Bienvenido a Muebles Pérez, ¿en qué le ayudo?", "¿A qué número marcó?"]) assert.ok(!esConmutador(f) && !esBuzon(f, true), f);
  assert.ok(esBuzon("El número que usted marcó está fuera del área"));
});

test("si no contesta, si se cancela o si se acaba el tiempo, siempre cuelga", async () => {
  const nada = await correr((w) => di(w, { type: "transport.ringing", event_id: "1" }), { tiempos: { sonar: 0.2, despedirse: 9, tope: 9 } });
  assert.equal(nada.fin.fin, "no_contesto"); assert.equal(nada.fin.resultado, null); assert.equal(nada.colgadas.length, 1);
  const corte = new AbortController();
  const cancel = await correr((w) => { di(w, { type: "transport.answered", event_id: "1" }); setTimeout(() => corte.abort(), 50); }, { cortar: corte });
  assert.equal(cancel.fin.fin, "cancelada"); assert.equal(cancel.colgadas.length, 1);
  const largo = await correr((w) => di(w, { type: "transport.answered", event_id: "1" }), { tiempos: { sonar: 9, despedirse: 0.1, tope: 0.3 } });
  assert.equal(largo.fin.fin, "tiempo"); assert.equal(largo.recibido.length, 2); assert.equal(largo.colgadas.length, 1);
});

test("las fallas llegan con su código y no se reintenta marcar", async () => {
  const a = await correr(() => {}, { crear: 400 });
  assert.deepEqual([a.fin.fin, a.fin.codigo, a.fin.detalle, a.creadas], ["falla", "400 bad_trunk", "Voz no encontrada", 1]);
  const b = await correr((w) => di(w, { type: "transport.failed", event_id: "1", error: { code: "provider_invite_failed" } }));
  assert.deepEqual([b.fin.fin, b.fin.codigo], ["falla", "provider_invite_failed"]);
  const c = await correr((w) => { di(w, { type: "transport.answered", event_id: "1" }); setTimeout(() => w.terminate(), 30); });
  assert.deepEqual([c.fin.fin, c.fin.codigo, c.colgadas.length], ["falla", "conexion", 1]);
});

test("solo cuenta como sí al WhatsApp lo que la persona contestó a esa pregunta", () => {
  const p = (...t: string[]) => t.map((texto, i) => ({ quien: i % 2 ? "persona" as const : "ia" as const, texto }));
  const q = "¿Te parece bien si te la mando por WhatsApp a este mismo número?";
  for (const r of ["Sí", "sí, por favor", "Claro que sí", "Va", "Mándamela", "Ajá"]) assert.ok(aceptoWhatsapp(p(q, r)), r);
  for (const r of ["No", "Mejor a otro número", "Sí, pero a otro número", "Sí, pero mejor por correo", "¿Para qué?", "Sinceramente me da igual", "Vamos a ver"]) assert.ok(!aceptoWhatsapp(p(q, r)), r);
  assert.ok(!aceptoWhatsapp(p("¿Te gustaría información?", "Sí")), "nunca se habló de WhatsApp");
  assert.ok(!aceptoWhatsapp(p("Atendemos el WhatsApp de tus clientes.", "Sí")), "no fue una pregunta");
  assert.ok(!aceptoWhatsapp(p(q, "Sí", "¿Entonces te lo mando por WhatsApp?", "No, mejor no")), "manda la última respuesta");
  assert.ok(!aceptoWhatsapp(p(q)));
  const r = leerResultado('{"interes":"si","contacto":"","nombre":"Ana <b>","whatsapp":"true","no_llamar":false,"resumen":"x"}')!;
  assert.deepEqual([r.nombre, r.whatsapp], ["Ana b", false]);
});
