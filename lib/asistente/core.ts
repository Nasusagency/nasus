/**
 * Nasus Assistant · Básica (inventario por WhatsApp): partes puras, sin red ni base.
 * Stock, saldos por cobrar, límites de la prueba y textos de respuesta.
 */
import { normalizePhoneNumber } from "@/lib/whatsapp/groq-allowlist";
import type { Giro } from "./demo-core";

export const PRUEBA_DIAS = 5;
export const PRUEBA_MOVIMIENTOS = 50;
export type Plan = "basica" | "pro" | "promax";
/** Personas por plan: Básica = quien se registró (admin) + 1; Pro = 6; Pro Max = 20. */
export const MIEMBROS_POR_PLAN: Record<Plan, number> = { basica: 2, pro: 6, promax: 20 };
/** Productos distintos por negocio (hasta que haya búsqueda en catálogos grandes). */
export const MAX_PRODUCTOS = 100;
/** Productos distintos por plan (Básica = MAX_PRODUCTOS). */
export const PRODUCTOS_POR_PLAN: Record<Plan, number> = { basica: MAX_PRODUCTOS, pro: 300, promax: 1000 };
export const LLAMADAS_DIA_MAX = 150;
export const CONTEXTO_MAX_TURNOS = 4;
export const CONTEXTO_VIGENCIA_MS = 30 * 60_000;
export const ALTA_VIGENCIA_MS = 60 * 60_000;
/** Quien se registró en la web tiene más tiempo para pagar y abrir WhatsApp. */
export const ALTA_WEB_VIGENCIA_MS = 24 * 60 * 60_000;
export const PALABRA_ALTA_DEFAULT = "demo inventario";

export interface Producto {
  id: string; nombre: string; unidad: string; stock_minimo: number | null; extra?: Record<string, unknown> | null;
  /** Inventario avanzado (Pro): costo y precio por unidad, y SKU. */
  costo?: number | null; precio?: number | null; sku?: string | null;
}
export interface Movimiento {
  id: string; producto_id: string; tipo: "entrada" | "salida"; cantidad: number;
  contraparte: string | null; monto: number | null; fiado: boolean; nota: string | null;
  registrado_por: string | null; anulado_at: string | null; created_at: string;
  /** Campos propios del negocio (clave → valor), ya validados al guardar. */
  extra?: Record<string, unknown> | null;
  /** Solo ventas de la caja: forma de pago y la venta a la que pertenece la línea. */
  forma_pago?: FormaPago | null; venta_id?: string | null; folio?: number | null;
}
/** «mercadopago» solo lo pone el cobro con enlace (fase 3b); en la caja se eligen las otras tres. */
export type FormaPago = "efectivo" | "transferencia" | "tarjeta" | "mercadopago";
export interface Pago { id: string; contraparte: string; monto: number; anulado_at: string | null; created_at: string; registrado_por?: string | null; forma_pago?: FormaPago | null; venta_id?: string | null; folio?: number | null }
export interface EspacioPrueba { estado: "prueba" | "activo" | "vencido"; prueba_vence_at: string; limite_movimientos: number; mp_estado?: "pending" | "authorized" | "paused" | "cancelled" | null }

/** Minúsculas, sin acentos, sin signos y una sola `s` final fuera (aceites → aceite). */
export function normalizar(texto: string): string {
  const base = texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, " ").replace(/\s+/g, " ").trim();
  return base.length > 3 && base.endsWith("s") ? base.slice(0, -1) : base;
}

/** Número a su forma canónica (52 + 10 dígitos). Vacío si no parece un celular. */
export function canonicoNumero(texto: string): string {
  let n = normalizePhoneNumber(texto);
  if (n.length === 10) n = `52${n}`;
  return /^\d{10,15}$/.test(n) ? n : "";
}

export function esPalabraAlta(texto: string, palabra: string = PALABRA_ALTA_DEFAULT): boolean {
  const t = texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const p = palabra.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  return p.length > 0 && t.includes(p);
}

const limpio = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z\s]/g, "").trim();
/** Respuesta útil en el alta (negocio o qué registrar): ni saludos, ni monosílabos, ni relleno como «xxx». */
const RELLENO_ALTA = /^(hola|holi|buenas|buen dia|buenos dias|buenas tardes|buenas noches|que tal|hey|hi|hello|ok|okay|va|si|no|gracias|nada|test|prueba|demo|demo inventario|asdf|x+|a+)$/;
export function respuestaAltaValida(t: string): boolean {
  const l = limpio(t).replace(/\s+/g, " ");
  if (l.replace(/ /g, "").length < 3) return false;
  if (RELLENO_ALTA.test(l)) return false;
  if (new Set(l.replace(/ /g, "")).size < 2) return false; // «xxx», «aaaa»
  return true;
}
export const TEXTO_ALTA_NO_ENTENDI = "No te entendí bien. ";
/**
 * Contraseña del tablero por WhatsApp. «CONTRASEÑA tienda2026» la pone; «QUITAR CONTRASEÑA» la quita;
 * «CONTRASEÑA» sola pide ayuda. La clave conserva mayúsculas: se toma tal cual del mensaje.
 */
export const CLAVE_MIN = 6, CLAVE_MAX = 64;
export const claveValida = (c: unknown): c is string => typeof c === "string" && !/\s/.test(c) && c.length >= CLAVE_MIN && c.length <= CLAVE_MAX;
export type ComandoClave = { accion: "poner"; clave: string } | { accion: "quitar" } | { accion: "ayuda" } | { accion: "invalida" };
export function parseComandoClave(texto: string): ComandoClave | null {
  const t = texto.trim();
  const sinAcentos = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
  if (/^(quitar|borrar|eliminar|sin) (la |mi )?(contrasena|password)( del tablero)?[.!]?$/.test(sinAcentos)) return { accion: "quitar" };
  // «¿Cómo pongo mi contraseña?», «definir contraseña», «olvidé mi contraseña»: ayuda fija. La IA no sabe dónde se pone.
  if (sinAcentos.length <= 90 && /\b(contrasena|password)\b/.test(sinAcentos) && /^[¿¡ ]*(como|donde|quiero|puedo|necesito|poner|pongo|definir|crear|cambiar|cambio|olvide|se me olvido)\b/.test(sinAcentos)) return { accion: "ayuda" };
  const m = /^(?:contrase[ñn]a|password)(?: del tablero)?(?:\s*[:=]\s*|\s+|$)([\s\S]*)$/i.exec(t.normalize("NFC"));
  if (!m) return null;
  const clave = m[1].trim();
  if (!clave) return { accion: "ayuda" };
  if (!claveValida(clave)) return { accion: "invalida" };
  return { accion: "poner", clave };
}
export const TEXTO_CLAVE_AYUDA = `Se pone en tu tablero → Ajustes → Contraseña (escribe TABLERO y te mando el enlace para entrar). También puedes hacerlo aquí: escribe CONTRASEÑA y tu clave, sin espacios y de ${CLAVE_MIN} a ${CLAVE_MAX} caracteres. Por ejemplo: «CONTRASEÑA tienda2026». Para quitarla: QUITAR CONTRASEÑA.`;

export const esDeshacer = (t: string) => /^(deshacer|deshaz|anular|cancelar ultimo|borrar ultimo)$/.test(limpio(t));
export const esTablero = (t: string) => /^(tablero|excel|reporte|descargar|descargar excel|descargar pdf|pdf|exportar)$/.test(limpio(t));
export const esEntrar = (t: string) => /^(entrar|acceso|login|iniciar sesion|entrar al tablero)$/.test(limpio(t));
export const esCerrarSesiones = (t: string) => /^cerrar (sesiones|sesion|todas las sesiones)$/.test(limpio(t));
export const esAyuda = (t: string) => /^(ayuda|menu|help|como funciona)$/.test(limpio(t));

// ── Cálculos ────────────────────────────────────────────────────────────────

export interface FilaStock { producto: Producto; stock: number; bajo: boolean }

export function calcularStock(productos: Producto[], movimientos: Movimiento[]): FilaStock[] {
  const total = new Map<string, number>();
  for (const m of movimientos) {
    if (m.anulado_at) continue;
    total.set(m.producto_id, (total.get(m.producto_id) ?? 0) + (m.tipo === "entrada" ? m.cantidad : -m.cantidad));
  }
  return productos
    .map((producto) => {
      const stock = redondear(total.get(producto.id) ?? 0);
      return { producto, stock, bajo: producto.stock_minimo != null ? stock <= producto.stock_minimo : stock < 0 };
    })
    .sort((a, b) => a.producto.nombre.localeCompare(b.producto.nombre, "es"));
}

export interface Saldo { contraparte: string; saldo: number }

/** Lo que cada contraparte debe: salidas fiadas con monto − pagos. Solo saldos positivos. */
export function calcularSaldos(movimientos: Movimiento[], pagos: Pago[]): Saldo[] {
  const mapa = new Map<string, Saldo>();
  const sumar = (nombre: string, delta: number) => {
    const clave = normalizar(nombre);
    if (!clave) return;
    const actual = mapa.get(clave) ?? { contraparte: nombre, saldo: 0 };
    actual.saldo += delta;
    mapa.set(clave, actual);
  };
  for (const m of movimientos) {
    if (m.anulado_at || m.tipo !== "salida" || !m.fiado || !m.contraparte || !m.monto) continue;
    sumar(m.contraparte, m.monto);
  }
  for (const p of pagos) if (!p.anulado_at) sumar(p.contraparte, -p.monto);
  return [...mapa.values()].map((s) => ({ ...s, saldo: redondear(s.saldo, 2) })).filter((s) => s.saldo > 0.009).sort((a, b) => b.saldo - a.saldo);
}

export function redondear(n: number, decimales = 3): number {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
}

// ── Prueba gratuita ─────────────────────────────────────────────────────────

export interface EstadoPrueba { permitido: boolean; motivo: "vencida" | "limite" | null; restantes: number; diasRestantes: number }

export function evaluarPrueba(espacio: EspacioPrueba, movimientosUsados: number, ahora: Date = new Date()): EstadoPrueba {
  const restantes = Math.max(0, espacio.limite_movimientos - movimientosUsados);
  const diasRestantes = Math.max(0, Math.ceil((new Date(espacio.prueba_vence_at).getTime() - ahora.getTime()) / 86_400_000));
  if (espacio.estado === "activo") return { permitido: true, motivo: null, restantes: Infinity, diasRestantes: Infinity };
  // Con tarjeta autorizada la prueba sigue sin tope de movimientos: el cobro llega solo al terminar los 5 días.
  if (espacio.estado === "prueba" && espacio.mp_estado === "authorized") return { permitido: true, motivo: null, restantes: Infinity, diasRestantes };
  if (espacio.estado === "vencido" || new Date(espacio.prueba_vence_at).getTime() <= ahora.getTime()) return { permitido: false, motivo: "vencida", restantes, diasRestantes: 0 };
  if (restantes <= 0) return { permitido: false, motivo: "limite", restantes: 0, diasRestantes };
  return { permitido: true, motivo: null, restantes, diasRestantes };
}

// ── Fechas (México no tiene horario de verano desde 2022: UTC-6 fijo) ───────

const MX_OFFSET_MS = 6 * 3_600_000;
export function inicioDiaMX(ahora: Date = new Date()): Date {
  const local = ahora.getTime() - MX_OFFSET_MS;
  return new Date(Math.floor(local / 86_400_000) * 86_400_000 + MX_OFFSET_MS);
}
export function fechaMX(ahora: Date = new Date()): string {
  return new Date(ahora.getTime() - MX_OFFSET_MS).toISOString().slice(0, 10);
}
export function rangoPeriodo(periodo: "hoy" | "ayer" | "semana", ahora: Date = new Date()): { desde: Date; hasta: Date } {
  const hoy = inicioDiaMX(ahora);
  const dia = 86_400_000;
  if (periodo === "ayer") return { desde: new Date(hoy.getTime() - dia), hasta: hoy };
  if (periodo === "semana") return { desde: new Date(hoy.getTime() - 6 * dia), hasta: new Date(hoy.getTime() + dia) };
  return { desde: hoy, hasta: new Date(hoy.getTime() + dia) };
}

// ── Entrada de la IA → movimientos válidos ──────────────────────────────────

export interface ItemMovimiento {
  tipo: "entrada" | "salida"; producto: string; cantidad: number; unidad: string;
  contraparte: string | null; monto: number | null; fiado: boolean; nota: string | null;
  /** Campos propios tal como los mandó la IA: se validan contra el esquema antes de guardar. */
  extra?: unknown;
}

const texto = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const numeroPositivo = (v: unknown, max = 1e9): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[$,\s]/g, "")) : NaN;
  return Number.isFinite(n) && n > 0 && n <= max ? n : null;
};

/** Descarta lo que no sea un movimiento claro: nunca se registra algo a medias. */
export function sanitizarMovimientos(raw: unknown): ItemMovimiento[] {
  if (!Array.isArray(raw)) return [];
  const out: ItemMovimiento[] = [];
  for (const r of raw.slice(0, 20)) {
    const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
    const tipo = o.tipo === "entrada" || o.tipo === "salida" ? o.tipo : null;
    const producto = texto(o.producto, 80);
    const cantidad = numeroPositivo(o.cantidad);
    if (!tipo || !producto || cantidad == null) continue;
    const monto = numeroPositivo(o.monto);
    out.push({
      tipo, producto, cantidad: redondear(cantidad), unidad: texto(o.unidad, 20) ?? "pza",
      contraparte: texto(o.contraparte, 80), monto: monto == null ? null : redondear(monto, 2),
      fiado: tipo === "salida" && o.fiado === true && monto != null, nota: texto(o.nota, 200),
      ...(o.extra && typeof o.extra === "object" ? { extra: o.extra } : {}),
    });
  }
  return out;
}

export interface Turno { r: "u" | "a"; t: string }
export function recortarContexto(turnos: Turno[]): Turno[] {
  const ult = turnos.slice(-CONTEXTO_MAX_TURNOS).map((x) => ({ r: x.r, t: x.t.slice(0, 300) }));
  return ult;
}

// ── Textos ──────────────────────────────────────────────────────────────────

export function fmtCantidad(n: number): string {
  return new Intl.NumberFormat("es-MX", { maximumFractionDigits: 3 }).format(n);
}
export function fmtMonto(n: number): string {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 2 }).format(n);
}
export function fmtFecha(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" }).format(new Date(iso));
}

export const TEXTO_PREGUNTA_NEGOCIO =
  "¡Hola! Soy el asistente de inventario de Nasus. Voy a armar tu prueba gratis de 5 días.\n\nPrimero dime: ¿cómo se llama tu negocio?";
const QUE_LLEVA: Record<Giro, string> = { inventario: "tu inventario", pedidos: "tus pedidos y ventas", citas: "tus citas" };
/** Pregunta del negocio según lo que eligió en la web («demo pedidos», «demo citas»…). */
export function textoPreguntaNegocio(giro: Giro | null | undefined): string {
  if (!giro || giro === "inventario") return TEXTO_PREGUNTA_NEGOCIO;
  return `¡Hola! Soy el asistente de Nasus para llevar ${QUE_LLEVA[giro]}. Voy a armar tu prueba gratis de 5 días.\n\nPrimero dime: ¿cómo se llama tu negocio?`;
}
export const TEXTO_PREGUNTA_REGISTRO =
  "Gracias. ¿A qué se dedica y qué te gustaría registrar por aquí? (por ejemplo: lo que entra, lo que sale, pedidos de clientes, cobros pendientes)";

/** Lo que puede pedirle al asistente, por giro: bienvenida de WhatsApp y correo de bienvenida. */
export const EJEMPLOS_GIRO: Record<Giro, string[]> = {
  inventario: [
    "• «Tengo 200 kg de azúcar» (para empezar tu inventario)",
    "• «Entraron 50 kg de azúcar» · «Salieron 3 cajas a Don Juan, a deber $450»",
    "• «¿Qué me falta?» · «¿Cuánto azúcar queda?» · «¿Quién me debe?»",
    "• «Recuérdame en 1 hora cobrarle a Don Juan»",
    "• «Hazme el resumen del día»",
    "También puedes mandarme audios o fotos de tus notas.",
  ],
  pedidos: [
    "• «Pedido de Laura: 2 pasteles de chocolate, $900, me dejó $300»",
    "• «Vendí 5 docenas de tamales a Don Juan, a deber» · «Laura pagó $600»",
    "• «¿Quién me debe?» · «¿Qué me falta?»",
    "• «Recuérdame en 1 hora entregar el pedido de Laura»",
    "• «Hazme el resumen del día»",
    "También puedes mandarme audios o fotos de tus notas.",
  ],
  citas: [
    "• «Cita con Laura el viernes a las 4»",
    "• «Recuérdame en 1 hora confirmarle a Don Juan»",
    "• «¿Qué citas tengo?» · «Cancela la cita de Laura»",
    "• «Laura pagó $350» · «¿Quién me debe?»",
    "• «Hazme el resumen del día»",
    "Te aviso por aquí a la hora de cada recordatorio. También puedes mandarme audios.",
  ],
};

export function textoBienvenida(nombreNegocio: string, venceISO: string, limite: number, enlace: string, giro?: Giro | null): string {
  return [
    `Listo, ${nombreNegocio} ya tiene su prueba: ${PRUEBA_DIAS} días (hasta el ${fmtFecha(venceISO)}) y hasta ${limite} movimientos.`,
    "",
    "Escríbeme como a un empleado:",
    ...EJEMPLOS_GIRO[giro ?? "inventario"],
    "",
    "Puedes agregar a una persona más para que lo pruebe contigo: «Agrega a 33 1234 5678».",
    "Si me equivoco, escribe DESHACER. Para tu tablero (Excel y PDF), escribe TABLERO.",
    `Tablero: ${enlace}`,
    "Al terminar la prueba te escribo para ver si seguimos con un plan.",
  ].join("\n");
}

/** Nombre provisional cuando la prueba empieza con el primer mensaje (se cambia con «Mi negocio se llama …»). */
export const NOMBRE_PROVISIONAL = "Mi negocio";

const PRIMER_USO: Record<Giro, string> = {
  inventario: "«Vendí 3 refrescos a Don Juan, me quedó a deber 60»",
  pedidos: "«Pedido de Laura: 2 pasteles de chocolate, 900 pesos, me dejó 300»",
  citas: "«Cita con Laura el viernes a las 4»",
};

/**
 * Bienvenida cuando la prueba empieza con el primer mensaje: sin preguntas antes; lo primero es usarlo.
 * El nombre del negocio va al final y es opcional.
 */
export function textoBienvenidaRapida(venceISO: string, limite: number, enlace: string, giro?: Giro | null): string {
  const g = giro ?? "inventario";
  return [
    `¡Listo! Tu prueba gratis de Nasus Assistant ya empezó: ${PRUEBA_DIAS} días (hasta el ${fmtFecha(venceISO)}), sin tarjeta y sin compromiso.`,
    "",
    `Pruébalo ahora: mándame un audio 🎤 como si ${g === "citas" ? "agendaras una cita" : g === "pedidos" ? "anotaras un pedido" : "registraras una venta"}, por ejemplo:`,
    PRIMER_USO[g],
    "O escríbelo, como le dirías a un empleado. Yo lo anoto y te digo cómo vas.",
    "",
    "Más cosas que puedes pedirme:",
    ...EJEMPLOS_GIRO[g].slice(1, 4),
    "",
    `Hasta ${limite} movimientos en la prueba. Si me equivoco, escribe DESHACER. Tu tablero (Excel y PDF): ${enlace}`,
    "¿Cómo se llama tu negocio? Cuando quieras escríbeme «Mi negocio se llama …».",
  ].join("\n");
}

/** Primer mensaje para quien llega del simulador: lo que ya probó, ya está listo para venderse. */
export function textoBienvenidaSimulacion(producto: string, precio: number | null): string {
  return [
    `¡Hola! Ya sé qué vendes: *${producto}*${precio === null ? "" : ` a $${precio.toLocaleString("es-MX")}`}. Lo puse en tu inventario y tu simulación quedó guardada en tu tablero.`,
    `Ahora sí, a venderlo. Cuando vendas uno, escríbeme «vendí 1 ${producto}» y yo llevo la cuenta.`,
  ].join("\n");
}

/**
 * «Mi negocio se llama Abarrotes Lupita» → «Abarrotes Lupita». Las formas cortas («Se llama …», «Nombre: …»)
 * solo cuentan mientras el negocio tiene el nombre provisional: si no, pueden ser respuesta a otra pregunta.
 */
export function parseNombreNegocio(texto: string, provisional = false): string | null {
  const largo = /^\s*(?:mi negocio se llama|el negocio se llama|mi tienda se llama|el nombre de mi negocio es)\s+(.+?)\s*[.!]*\s*$/i.exec(texto);
  const corto = provisional ? /^\s*(?:se llama|nombre del negocio\s*:?|nombre\s*:)\s+(.+?)\s*[.!]*\s*$/i.exec(texto) : null;
  const m = largo ?? corto;
  if (!m) return null;
  const n = m[1].replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
  return n.length >= 2 && n.length <= 80 ? n : null;
}

export function textoAyuda(enlace: string): string {
  return [
    "Puedo registrar entradas, salidas, cobros y decirte tu inventario.",
    "• «Entraron 50 kg de azúcar»",
    "• «Salieron 3 cajas a Don Juan, fiado $450»",
    "• «Don Juan pagó $200»",
    "• «¿Cuánto azúcar queda?» · «¿Quién me debe?» · «Resumen de hoy»",
    "• «Recuérdame cobrarle a Don Juan el viernes» · «¿Qué recordatorios tengo?»",
    "• También entiendo notas de voz y fotos de tus notas o remisiones.",
    "• DESHACER anula lo último. TABLERO te manda el enlace, el Excel y el PDF.",
    "• CONTRASEÑA y tu clave protege el tablero (solo el dueño). QUITAR CONTRASEÑA la quita.",
    `Tablero: ${enlace}`,
  ].join("\n");
}

export function textoBloqueo(motivo: "vencida" | "limite", limite: number, enlacePago?: string): string {
  const base = motivo === "limite"
    ? `Llegaste a los ${limite} movimientos de la prueba.`
    : "Tu prueba de 5 días terminó.";
  return [
    base,
    "Lo que ya registraste sigue guardado y puedes verlo en el tablero o descargarlo en Excel (escribe TABLERO).",
    enlacePago ? `Para seguir registrando, activa tu plan aquí: ${enlacePago}` : "Para seguir registrando, escribe TABLERO y, en Ajustes → Membresía, activa tu plan con tarjeta, PayPal o Link (o escríbele a Nasus y te ayudamos).",
    "¿Quieres saber más de los planes Básica, Pro y Pro Max? https://nasus.mx/asistente/planes",
  ].join("\n");
}

/** Desde cuántos movimientos restantes se avisa en cada registro. */
export const AVISO_MOVIMIENTOS_RESTANTES = 10;

export interface LineaRegistro { tipo: "entrada" | "salida"; cantidad: number; unidad: string; producto: string; contraparte: string | null; monto: number | null; fiado: boolean; stock: number; aviso: boolean; nuevo?: boolean }

export function formatearRegistro(lineas: LineaRegistro[], usados: number, limite: number | null, omitidos = 0): string {
  const out: string[] = [];
  for (const l of lineas) {
    const cabeza = l.tipo === "entrada" ? "📥 Entrada" : "📤 Salida";
    const quien = l.contraparte ? ` → ${l.contraparte}` : "";
    const dinero = l.monto != null ? `, ${fmtMonto(l.monto)}${l.fiado ? " a deber" : ""}` : "";
    out.push(`${cabeza}: ${fmtCantidad(l.cantidad)} ${l.unidad} de ${l.producto}${l.nuevo ? " (producto nuevo)" : ""}${quien}${dinero}`);
    out.push(`   Ahora hay ${fmtCantidad(l.stock)} ${l.unidad}${l.aviso ? " ⚠️" : ""}`);
  }
  if (omitidos > 0) out.push(`(No cupieron ${omitidos} por el límite de la prueba.)`);
  // El contador de la prueba solo aparece cuando ya importa; DESHACER se explica en la bienvenida y en AYUDA.
  const quedan = limite == null ? Infinity : Math.max(0, limite - usados);
  if (quedan <= AVISO_MOVIMIENTOS_RESTANTES) out.push(quedan === 0 ? "Llegaste al límite de movimientos de la prueba." : `Te ${quedan === 1 ? "queda 1 movimiento" : `quedan ${quedan} movimientos`} de la prueba.`);
  return out.join("\n");
}

/** «¿Qué me falta?»: lo que se acabó (0 o menos) o quedó bajo su mínimo. */
export const esFaltante = (f: FilaStock) => f.bajo || f.stock <= 0;
export function formatearFaltantes(filas: FilaStock[]): string {
  if (!filas.length) return "Todavía no hay productos. Dime lo que tienes, por ejemplo: «Tengo 200 kg de azúcar».";
  const faltan = filas.filter(esFaltante);
  if (!faltan.length) return "No te falta nada por ahora: todo tiene existencias. ✅";
  const lista = faltan.slice(0, 25).map((f) => `• ${f.producto.nombre}: ${f.stock <= 0 ? "se acabó" : `quedan ${fmtCantidad(f.stock)} ${f.producto.unidad}`}`);
  return ["Te falta:", ...lista, ...(faltan.length > 25 ? [`…y ${faltan.length - 25} más (están en el tablero).`] : [])].join("\n");
}

export function formatearStock(filas: FilaStock[], filtro?: string): string {
  if (!filas.length) return "Todavía no hay productos. Dime lo que tienes, por ejemplo: «Tengo 200 kg de azúcar».";
  const lista = filas.slice(0, 25).map((f) => `• ${f.producto.nombre}: ${fmtCantidad(f.stock)} ${f.producto.unidad}${f.bajo ? " ⚠️ bajo" : ""}`);
  const extra = filas.length > 25 ? [`…y ${filas.length - 25} más (están en el tablero).`] : [];
  return [filtro ? `Inventario de «${filtro}»:` : "Inventario actual:", ...lista, ...extra].join("\n");
}

export function formatearDeudas(saldos: Saldo[], filtro?: string): string {
  if (!saldos.length) return filtro ? `${filtro} no debe nada.` : "Nadie te debe nada por ahora. 🎉";
  const total = redondear(saldos.reduce((s, x) => s + x.saldo, 0), 2);
  const lista = saldos.slice(0, 25).map((s) => `• ${s.contraparte}: ${fmtMonto(s.saldo)}`);
  return [filtro ? `Lo que debe ${filtro}:` : "Te deben:", ...lista, ...(filtro ? [] : [`Total: ${fmtMonto(total)}`])].join("\n");
}

export function formatearResumen(titulo: string, movimientos: Movimiento[], pagos: Pago[], productos: Producto[], saldos: Saldo[], filasStock: FilaStock[]): string {
  const nombre = new Map(productos.map((p) => [p.id, p]));
  const vivos = movimientos.filter((m) => !m.anulado_at);
  const sumaPor = (tipo: "entrada" | "salida") => {
    const t = new Map<string, number>();
    for (const m of vivos.filter((x) => x.tipo === tipo)) t.set(m.producto_id, (t.get(m.producto_id) ?? 0) + m.cantidad);
    return [...t.entries()].map(([id, c]) => `${fmtCantidad(redondear(c))} ${nombre.get(id)?.unidad ?? ""} de ${nombre.get(id)?.nombre ?? "?"}`);
  };
  const entradas = sumaPor("entrada");
  const salidas = sumaPor("salida");
  const cobrado = redondear(pagos.filter((p) => !p.anulado_at).reduce((s, p) => s + p.monto, 0), 2);
  const fiado = redondear(vivos.filter((m) => m.tipo === "salida" && m.fiado && m.monto).reduce((s, m) => s + (m.monto ?? 0), 0), 2);
  const bajos = filasStock.filter((f) => f.bajo).map((f) => f.producto.nombre);
  const out = [`Resumen ${titulo}:`];
  out.push(entradas.length ? `📥 Entró: ${entradas.join(", ")}` : "📥 No entró nada.");
  out.push(salidas.length ? `📤 Salió: ${salidas.join(", ")}` : "📤 No salió nada.");
  if (fiado > 0) out.push(`🧾 Vendido a crédito: ${fmtMonto(fiado)}`);
  if (cobrado > 0) out.push(`💵 Cobrado: ${fmtMonto(cobrado)}`);
  if (saldos.length) out.push(`Pendiente de cobro: ${fmtMonto(redondear(saldos.reduce((s, x) => s + x.saldo, 0), 2))} (${saldos.length} ${saldos.length === 1 ? "cliente" : "clientes"})`);
  if (bajos.length) out.push(`⚠️ Poco stock: ${bajos.slice(0, 8).join(", ")}`);
  return out.join("\n");
}

export const esCancelarMembresia = (t: string) => /^(cancelar (mi )?(suscripcion|membresia|plan)|dar de baja (mi )?(suscripcion|membresia|plan))$/.test(limpio(t));

export function textoAvisoPrueba(nombre: string, conTarjeta: boolean, enlacePago?: string): string {
  const base = `Tu prueba de Nasus Assistant (${nombre}) termina mañana.`;
  if (conTarjeta) return `${base} Se cobrará tu membresía con la tarjeta que registraste y todo sigue igual. Si no quieres continuar, escribe CANCELAR MEMBRESÍA y no se cobra nada. Planes: https://nasus.mx/asistente/planes`;
  return `${base} Para seguir usándolo ${enlacePago ? `activa tu membresía aquí: ${enlacePago}` : "escribe TABLERO y actívala en Ajustes → Membresía (tarjeta, PayPal o Link)"}.`;
}

export const esReactivar = (t: string) => /^(reactivar|reactivar prueba|reactivar mi prueba|quiero reactivar|quiero probar de nuevo|probar de nuevo)$/.test(limpio(t));

// ── Recordatorios ───────────────────────────────────────────────────────────

export const MAX_RECORDATORIOS_PENDIENTES = 20;

/**
 * «2026-12-12T09:00» (hora de México) o «2026-12-12» (→ 9:00) a Date UTC. Null si no es válida, ya pasó
 * o está a más de un año. Es la ÚNICA conversión: la IA propone la fecha, el código la valida.
 */
export function parseFechaRecordatorio(texto: unknown, ahora: Date = new Date()): Date | null {
  if (typeof texto !== "string") return null;
  const m = texto.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const h = m[4] ? Number(m[4]) : 9, mi = m[5] ? Number(m[5]) : 0;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const fecha = new Date(Date.UTC(y, mo - 1, d, h, mi) + MX_OFFSET_MS);
  if (Number.isNaN(fecha.getTime()) || new Date(fecha.getTime() - MX_OFFSET_MS).getUTCDate() !== d) return null; // 31 de febrero, etc.
  if (fecha.getTime() <= ahora.getTime() + 60_000) return null;
  if (fecha.getTime() > ahora.getTime() + 366 * 86_400_000) return null;
  return fecha;
}

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
/** «viernes 12 de dic, 9:00 a. m.» en hora de México. */
export function formatearFechaMX(fecha: Date): string {
  const local = new Date(fecha.getTime() - MX_OFFSET_MS);
  const mes = new Intl.DateTimeFormat("es-MX", { month: "short", timeZone: "UTC" }).format(local).replace(".", "");
  const h = local.getUTCHours(), mi = String(local.getUTCMinutes()).padStart(2, "0");
  return `${DIAS[local.getUTCDay()]} ${local.getUTCDate()} de ${mes}, ${h % 12 === 0 ? 12 : h % 12}:${mi} ${h < 12 ? "a. m." : "p. m."}`;
}
/** «sábado 2026-12-12, 21:30» para el prompt: la IA resuelve «mañana» y «el viernes» con esto. */
export function ahoraMXTexto(ahora: Date = new Date()): string {
  const local = new Date(ahora.getTime() - MX_OFFSET_MS);
  return `${DIAS[local.getUTCDay()]} ${fechaMX(ahora)}, ${String(local.getUTCHours()).padStart(2, "0")}:${String(local.getUTCMinutes()).padStart(2, "0")} (hora de México)`;
}
