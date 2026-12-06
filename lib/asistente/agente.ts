import "server-only";

import { callLLM, createGroqCallBudget, CLAUDE_HAIKU_MODEL } from "@/lib/llm/provider";
import type { LLMContentBlock, LLMToolDefinition, LLMToolUseBlock } from "@/lib/llm/provider";
import { sendWhatsAppText } from "@/lib/whatsapp/client";
import {
  LLAMADAS_DIA_MAX, MAX_PRODUCTOS, MIEMBROS_POR_PLAN, PALABRA_ALTA_DEFAULT,
  TEXTO_PREGUNTA_NEGOCIO, TEXTO_PREGUNTA_REGISTRO,
  calcularSaldos, calcularStock, canonicoNumero, esAyuda, esDeshacer, esPalabraAlta, esTablero, evaluarPrueba,
  fechaMX, formatearDeudas, formatearRegistro, formatearResumen, formatearStock, normalizar, rangoPeriodo,
  recortarContexto, sanitizarMovimientos, textoAyuda, textoBienvenida, textoBloqueo,
  type LineaRegistro, type Turno,
} from "./core";
import * as store from "./store";
import type { Espacio, Miembro } from "./store";

/**
 * Nasus Assistant · Básica. El webhook de WhatsApp le pasa primero cada mensaje:
 * si el número es de un espacio (o escribe la palabra de alta) lo atiende y devuelve true;
 * si no, devuelve false y el flujo normal de Nasus sigue igual. Apagado por defecto.
 * Haiku solo decide qué herramienta usar; las respuestas las arma el código.
 */

const MAX_RESPUESTA = 3800;

export const asistenteActivo = () => process.env.ASISTENTE_ACTIVO === "true";
const palabraAlta = () => process.env.ASISTENTE_PALABRA_ALTA?.trim() || PALABRA_ALTA_DEFAULT;
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
export const enlaceTablero = (token: string) => `${sitio()}/asistente/${token}`;

export async function manejarAsistente(input: { from: string; text: string; tieneMedia: boolean }): Promise<boolean> {
  if (!asistenteActivo()) return false;
  const numero = canonicoNumero(input.from);
  if (!numero) return false;

  const miembro = await store.getMiembro(numero);
  if (!miembro) return atenderAlta(input.from, numero, input.text);

  const espacio = await store.getEspacio(miembro.espacio_id);
  const responder = (texto: string) => sendWhatsAppText(input.from, texto.slice(0, MAX_RESPUESTA));

  if (!input.text) {
    await responder("Por ahora solo entiendo texto. Escríbeme lo que entró o salió, por ejemplo: «Entraron 50 kg de azúcar».");
    return true;
  }
  if (esDeshacer(input.text)) {
    const r = await store.anularUltimo(espacio.id, numero);
    await responder(r ?? "No encontré nada reciente tuyo que anular.");
    return true;
  }
  if (esTablero(input.text)) {
    await responder(`Tu tablero y el Excel (botón «Descargar Excel»):\n${enlaceTablero(espacio.token)}`);
    return true;
  }
  if (esAyuda(input.text)) {
    await responder(textoAyuda(enlaceTablero(espacio.token)));
    return true;
  }

  const hoy = fechaMX();
  if ((await store.contarLlamadaDia(miembro, hoy)) > LLAMADAS_DIA_MAX) {
    await responder("Hoy ya usaste muchos mensajes con el asistente. Mañana seguimos; lo que registraste está en tu tablero.");
    return true;
  }

  let respuesta: string;
  try {
    respuesta = await correrAgente(input.text, miembro, espacio);
  } catch (err) {
    console.error("[asistente] agente:", err instanceof Error ? err.message : "error");
    respuesta = "No pude entender eso. ¿Me lo escribes con producto y cantidad? Por ejemplo: «Entraron 50 kg de azúcar».";
  }
  await responder(respuesta);
  const turnos: Turno[] = [...store.contextoVigente(miembro), { r: "u" as const, t: input.text }, { r: "a" as const, t: respuesta }];
  await store.guardarContexto(miembro.id, recortarContexto(turnos));
  return true;
}

// ── Alta conversacional: negocio → a qué se dedica y qué registrar → prueba ─

async function atenderAlta(from: string, numero: string, text: string): Promise<boolean> {
  const alta = await store.getAlta(numero);
  const responder = (t: string) => sendWhatsAppText(from, t);
  if (esPalabraAlta(text, palabraAlta())) {
    await store.iniciarAlta(numero);
    await responder(TEXTO_PREGUNTA_NEGOCIO);
    return true;
  }
  if (!alta || !text) return false;
  if (alta.paso === 1) {
    await store.avanzarAlta(numero, text.trim().slice(0, 120), "");
    await responder(TEXTO_PREGUNTA_REGISTRO);
    return true;
  }
  const detalle = text.trim().slice(0, 500);
  const espacio = await store.crearEspacio({ nombre: alta.nombre || "Mi negocio", sector: detalle.slice(0, 200), queRegistrar: detalle, numero });
  await store.borrarAlta(numero);
  await responder(textoBienvenida(espacio.nombre, espacio.prueba_vence_at, espacio.limite_movimientos, enlaceTablero(espacio.token)));
  return true;
}

// ── Agente ──────────────────────────────────────────────────────────────────

const PROMPT_REGLAS = `Eres el asistente de inventario de un negocio mexicano. Hablas por WhatsApp con el dueño o un empleado.
Convierte cada mensaje en llamadas a herramientas. No contestes con texto suelto: usa "responder" solo para pedir un dato que falta, saludar o explicar qué puedes hacer.
Reglas:
- Entrada: "entraron", "llegó", "compré", "recibí". "Tengo 200 kg de azúcar" es inventario inicial: entrada con nota "inventario inicial".
- Salida: "salieron", "vendí", "entregué", "se llevó", "mandé". contraparte = el cliente al que salió, si lo dicen.
- Si dicen que quedó a deber, fiado o a crédito y dan el monto: fiado=true y monto. Si dan monto sin decir fiado: fiado=false. monto es el TOTAL de esa línea; si dan precio unitario, multiplícalo por la cantidad.
- "X pagó $N" o "X abonó $N" es registrar_pago.
- Si el producto ya está en la lista, usa EXACTAMENTE ese nombre aunque lo escriban distinto ("azucar" = "Azúcar"). Si es nuevo, nombre corto en singular y la unidad que dijeron (kg, caja, bolsa, pza, litro).
- Varias cosas en un mensaje: una sola llamada a registrar_movimientos con varios movimientos.
- Si falta producto o cantidad, no adivines: usa "responder" y pregunta solo lo que falta. Usa el contexto de los mensajes anteriores para completar respuestas cortas ("5" después de "¿cuántas cajas?").
- Si el mensaje no trata de inventario, cobros o pedidos, usa "responder" para decir brevemente qué sabes hacer. No des consejos legales, fiscales ni médicos. No inventes cifras.`;

const TOOLS: LLMToolDefinition[] = [
  {
    name: "registrar_movimientos",
    description: "Registra entradas y salidas de producto.",
    input_schema: {
      type: "object",
      properties: {
        movimientos: {
          type: "array",
          items: {
            type: "object",
            properties: {
              tipo: { type: "string", enum: ["entrada", "salida"] },
              producto: { type: "string" },
              cantidad: { type: "number" },
              unidad: { type: "string", description: "kg, caja, bolsa, pza, litro…" },
              contraparte: { type: "string", description: "Cliente al que salió o proveedor de quien entró." },
              monto: { type: "number", description: "Total en pesos de esa línea." },
              fiado: { type: "boolean", description: "true si quedó a deber." },
              nota: { type: "string" },
            },
            required: ["tipo", "producto", "cantidad"],
          },
        },
      },
      required: ["movimientos"],
      additionalProperties: false,
    },
  },
  {
    name: "consultar_stock",
    description: "Dice cuánto hay de un producto, o de todos si no se indica.",
    input_schema: { type: "object", properties: { producto: { type: "string" } }, required: [], additionalProperties: false },
  },
  {
    name: "consultar_deudas",
    description: "Dice quién debe y cuánto, o lo de una contraparte.",
    input_schema: { type: "object", properties: { contraparte: { type: "string" } }, required: [], additionalProperties: false },
  },
  {
    name: "registrar_pago",
    description: "Registra que una contraparte pagó o abonó dinero.",
    input_schema: { type: "object", properties: { contraparte: { type: "string" }, monto: { type: "number" } }, required: ["contraparte", "monto"], additionalProperties: false },
  },
  {
    name: "resumen",
    description: "Resumen de movimientos, cobros y pendientes.",
    input_schema: { type: "object", properties: { periodo: { type: "string", enum: ["hoy", "ayer", "semana"] } }, required: [], additionalProperties: false },
  },
  {
    name: "agregar_miembro",
    description: "Agrega a un empleado al asistente por su celular (solo lo puede pedir el dueño).",
    input_schema: { type: "object", properties: { numero: { type: "string" }, nombre: { type: "string" } }, required: ["numero"], additionalProperties: false },
  },
  {
    name: "deshacer_ultimo",
    description: "Anula lo último que registró esta persona.",
    input_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
  },
  {
    name: "responder",
    description: "Contesta con texto: pide un dato que falta, saluda o explica.",
    input_schema: { type: "object", properties: { texto: { type: "string" } }, required: ["texto"], additionalProperties: false },
  },
];

async function correrAgente(text: string, miembro: Miembro, espacio: Espacio): Promise<string> {
  const productos = await store.listarProductos(espacio.id);
  const lista = productos.length ? productos.slice(0, 120).map((p) => `${p.nombre} (${p.unidad})`).join(", ") : "ninguno todavía";
  const previos = store.contextoVigente(miembro);
  while (previos.length && previos[0].r !== "u") previos.shift();
  const respuesta = await callLLM({
    model: CLAUDE_HAIKU_MODEL,
    max_tokens: 800,
    system: [
      { type: "text", text: PROMPT_REGLAS, cache_control: { type: "ephemeral" } },
      { type: "text", text: `Negocio: ${espacio.nombre}. Hoy es ${fechaMX()}. Productos existentes: ${lista}.` },
    ],
    messages: [
      ...previos.map((t) => ({ role: (t.r === "u" ? "user" : "assistant") as "user" | "assistant", content: t.t })),
      { role: "user", content: text.slice(0, 1500) },
    ],
    tools: TOOLS,
    tool_choice: { type: "required" },
    feature: "asistente_inventario",
    cliente: espacio.id,
  }, createGroqCallBudget());

  const usos = respuesta.content.filter((b): b is LLMToolUseBlock => b.type === "tool_use");
  if (!usos.length) {
    const libre = respuesta.content.filter((b): b is Extract<LLMContentBlock, { type: "text" }> => b.type === "text").map((b) => b.text).join("\n").trim();
    return libre.slice(0, 600) || "¿Me lo escribes con producto y cantidad?";
  }
  const partes: string[] = [];
  for (const uso of usos.slice(0, 4)) partes.push(await ejecutar(uso, miembro, espacio));
  return partes.filter(Boolean).join("\n\n");
}

async function ejecutar(uso: LLMToolUseBlock, miembro: Miembro, espacio: Espacio): Promise<string> {
  const entrada = uso.input ?? {};
  switch (uso.name) {
    case "registrar_movimientos": return registrarMovimientos(entrada.movimientos, miembro, espacio);
    case "registrar_pago": return registrarPago(entrada, miembro, espacio);
    case "consultar_stock": {
      const [productos, movs] = await Promise.all([store.listarProductos(espacio.id), store.listarMovimientos(espacio.id)]);
      const filtro = typeof entrada.producto === "string" ? entrada.producto.trim() : "";
      let filas = calcularStock(productos, movs);
      if (filtro) {
        const q = normalizar(filtro);
        filas = filas.filter((f) => normalizar(f.producto.nombre).includes(q) || q.includes(normalizar(f.producto.nombre)));
        if (!filas.length) return `No tengo registrado «${filtro}». Dime cuánto tienes, por ejemplo: «Tengo 20 kg de ${filtro}».`;
      }
      return formatearStock(filas, filtro || undefined);
    }
    case "consultar_deudas": {
      const [movs, pagos] = await Promise.all([store.listarMovimientos(espacio.id), store.listarPagos(espacio.id)]);
      const filtro = typeof entrada.contraparte === "string" ? entrada.contraparte.trim() : "";
      let saldos = calcularSaldos(movs, pagos);
      if (filtro) saldos = saldos.filter((s) => normalizar(s.contraparte).includes(normalizar(filtro)) || normalizar(filtro).includes(normalizar(s.contraparte)));
      return formatearDeudas(saldos, filtro || undefined);
    }
    case "resumen": {
      const periodo = entrada.periodo === "ayer" || entrada.periodo === "semana" ? entrada.periodo : "hoy";
      const { desde, hasta } = rangoPeriodo(periodo);
      const [productos, todos, delPeriodo, pagosPeriodo, pagosTodos] = await Promise.all([
        store.listarProductos(espacio.id), store.listarMovimientos(espacio.id),
        store.listarMovimientos(espacio.id, { desde, hasta }), store.listarPagos(espacio.id, { desde, hasta }), store.listarPagos(espacio.id),
      ]);
      return formatearResumen(periodo === "semana" ? "de los últimos 7 días" : periodo === "ayer" ? "de ayer" : "de hoy", delPeriodo, pagosPeriodo, productos, calcularSaldos(todos, pagosTodos), calcularStock(productos, todos));
    }
    case "agregar_miembro": {
      if (miembro.rol !== "dueno") return "Solo el dueño puede agregar personas.";
      const nuevo = canonicoNumero(String(entrada.numero ?? ""));
      if (!nuevo) return "Ese número no parece un celular. Escríbelo con 10 dígitos.";
      const tope = MIEMBROS_POR_PLAN[espacio.plan] ?? MIEMBROS_POR_PLAN.basica;
      if ((await store.contarMiembros(espacio.id)) >= tope) {
        return espacio.plan === "basica"
          ? `Tu plan incluye ${tope} personas: tú y una más. Con el plan Pro pueden usarlo hasta ${MIEMBROS_POR_PLAN.pro}.`
          : `Tu plan incluye hasta ${tope} personas.`;
      }
      const nombre = typeof entrada.nombre === "string" ? entrada.nombre.trim() : null;
      const r = await store.agregarMiembro(espacio.id, nuevo, nombre || null);
      return r === "existe" ? "Ese número ya está registrado en un negocio." : `Listo${nombre ? `, agregué a ${nombre}` : ""}. Que me escriba por este mismo WhatsApp y ya queda dentro.`;
    }
    case "deshacer_ultimo": return (await store.anularUltimo(espacio.id, miembro.numero)) ?? "No encontré nada reciente tuyo que anular.";
    case "responder": return typeof entrada.texto === "string" ? entrada.texto.slice(0, 600) : "";
    default: return "";
  }
}

async function permitirEscritura(espacio: Espacio, soloVigencia = false) {
  const usados = await store.contarMovimientos(espacio.id);
  const estado = evaluarPrueba(espacio, usados);
  const bloqueado = soloVigencia ? estado.motivo === "vencida" : !estado.permitido;
  if (bloqueado && estado.motivo === "vencida") await store.marcarVencido(espacio.id);
  return { usados, estado, bloqueado };
}

async function registrarMovimientos(raw: unknown, miembro: Miembro, espacio: Espacio): Promise<string> {
  const items = sanitizarMovimientos(raw);
  if (!items.length) return "No alcancé a entender qué registrar. ¿Me dices producto y cantidad? Por ejemplo: «Entraron 50 kg de azúcar».";
  const { usados, estado, bloqueado } = await permitirEscritura(espacio);
  if (bloqueado) return textoBloqueo(estado.motivo ?? "limite", espacio.limite_movimientos, process.env.ASISTENTE_ENLACE_PAGO);

  const cupo = Number.isFinite(estado.restantes) ? estado.restantes : items.length;
  const candidatos = items.slice(0, cupo);
  // Política de catálogo: hasta MAX_PRODUCTOS productos distintos por negocio; uno nuevo que no cabe se rechaza.
  const conocidos = new Set((await store.listarProductos(espacio.id)).map((p) => normalizar(p.nombre)));
  const aplicar: typeof candidatos = [];
  const nuevos = new Set<string>();
  const rechazados: string[] = [];
  for (const item of candidatos) {
    const norm = normalizar(item.producto);
    if (!conocidos.has(norm)) {
      if (conocidos.size >= MAX_PRODUCTOS) { rechazados.push(item.producto); continue; }
      conocidos.add(norm);
      nuevos.add(norm);
    }
    aplicar.push(item);
  }
  if (!aplicar.length) return `No pude registrarlo: tu plan permite hasta ${MAX_PRODUCTOS} productos distintos y ya llegaste. Escribe TABLERO para revisarlos.`;
  const ids: string[] = [];
  for (const item of aplicar) {
    const producto = await store.productoPorNombre(espacio.id, item.producto, item.unidad);
    await store.insertarMovimiento(espacio.id, producto.id, item, miembro.numero);
    ids.push(producto.id);
  }
  const [productos, movs] = await Promise.all([store.listarProductos(espacio.id), store.listarMovimientos(espacio.id)]);
  const filas = new Map(calcularStock(productos, movs).map((f) => [f.producto.id, f]));
  const lineas: LineaRegistro[] = aplicar.map((item, i) => {
    const fila = filas.get(ids[i]);
    return {
      tipo: item.tipo, cantidad: item.cantidad, unidad: fila?.producto.unidad ?? item.unidad, producto: fila?.producto.nombre ?? item.producto,
      contraparte: item.contraparte, monto: item.monto, fiado: item.fiado, stock: fila?.stock ?? 0, aviso: fila?.bajo ?? false,
      nuevo: nuevos.has(normalizar(item.producto)),
    };
  });
  const limite = espacio.estado === "activo" ? null : espacio.limite_movimientos;
  const texto = formatearRegistro(lineas, usados + aplicar.length, limite, items.length - candidatos.length);
  return rechazados.length ? `${texto}\nNo agregué ${rechazados.slice(0, 5).join(", ")}: tu plan permite hasta ${MAX_PRODUCTOS} productos.` : texto;
}

async function registrarPago(entrada: Record<string, unknown>, miembro: Miembro, espacio: Espacio): Promise<string> {
  const contraparte = typeof entrada.contraparte === "string" ? entrada.contraparte.trim().slice(0, 80) : "";
  const monto = typeof entrada.monto === "number" && Number.isFinite(entrada.monto) && entrada.monto > 0 && entrada.monto <= 1e9 ? Math.round(entrada.monto * 100) / 100 : null;
  if (!contraparte || monto == null) return "¿Quién pagó y cuánto? Por ejemplo: «Don Juan pagó $200».";
  const { estado, bloqueado } = await permitirEscritura(espacio, true);
  if (bloqueado) return textoBloqueo(estado.motivo ?? "vencida", espacio.limite_movimientos, process.env.ASISTENTE_ENLACE_PAGO);
  await store.insertarPago(espacio.id, contraparte, monto, miembro.numero);
  const [movs, pagos] = await Promise.all([store.listarMovimientos(espacio.id), store.listarPagos(espacio.id)]);
  const saldo = calcularSaldos(movs, pagos).find((s) => normalizar(s.contraparte) === normalizar(contraparte));
  const dinero = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
  return `💵 Pago de ${contraparte}: ${dinero.format(monto)}.\n${saldo ? `Todavía debe ${dinero.format(saldo.saldo)}.` : "No le queda deuda registrada."}`;
}

