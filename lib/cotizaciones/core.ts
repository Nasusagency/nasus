/**
 * Piezas puras del cotizador (sin red ni base de datos, para poder probarlas).
 * El formato sigue la cotización de Baldo (nov-2026): 1 a 3 opciones con conceptos y precio,
 * tabla de qué incluye cada una, recomendación, avisos y términos fijos.
 */

export type EstadoCotizacion = "generando" | "borrador" | "aprobada" | "enviada" | "aceptada" | "rechazada" | "error";

export interface Concepto { nombre: string; precio: number }
export interface Opcion {
  clave: string;          // "A", "B", "C"
  nombre: string;         // "Sitio web y visor de muebles"
  resumen: string;        // una línea bajo el título de la opción
  incluye: string[];      // viñetas de qué se entrega
  conceptos: Concepto[];  // desglose con precio (sin IVA)
}
export interface FilaComparativa { concepto: string; incluidoEn: string[] }
export interface Punto { titulo: string; texto: string }
export interface Demo { titulo: string; url: string; descripcion: string }
export interface Terminos {
  ajustes: string;
  adicionales: string[];
  cambios: string;
  pago: string[];
  aceptar: string;
}

export interface ContenidoCotizacion {
  titulo: string;
  intro: string;
  opciones: Opcion[];
  comparativa: FilaComparativa[];
  /** Notas cortas bajo las opciones (p. ej. costo mensual que se informa aparte). */
  notas: string[];
  /** Recuadros destacados (p. ej. "Dominio no incluido"). */
  avisos: Punto[];
  recomendacion: { texto: string; puntos: Punto[] };
  terminos: Terminos;
  siguientePaso: string;
  demos: Demo[];
}

export interface Cotizacion {
  id: string;
  slug: string;
  contact_id: string | null;
  cliente: string;
  estado: EstadoCotizacion;
  origen: "manual" | "whatsapp" | "llamada" | "reunion";
  contexto: string;
  contenido: ContenidoCotizacion;
  vigencia_dias: number;
  iva_pct: number;
  version: number;
  modelo: string | null;
  error_generacion: string | null;
  aceptada_opcion: string | null;
  aprobada_at: string | null;
  enviada_at: string | null;
  canales_envio: string[];
  vista_at: string | null;
  vistas: number;
  respondio_at: string | null;
  cerrada_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Términos de la cotización de Baldo: no los redacta la IA, se copian a cada cotización. */
export const TERMINOS_DEFAULT: Terminos = {
  ajustes: "El precio incluye hasta dos rondas de ajustes estéticos menores sobre lo entregado: colores, textos, imágenes y acomodo de secciones.",
  adicionales: [
    "Funciones nuevas o cambios a lo entregado.",
    "Procesos nuevos o integraciones con otros sistemas.",
    "Mejoras que cambian el alcance de lo acordado.",
  ],
  cambios: "Los cambios se piden por escrito (WhatsApp o correo) y cada trabajo adicional se acepta por escrito antes de iniciar.",
  pago: [
    "Anticipo del 50% al aceptar y 50% contra entrega.",
    "Precios en pesos mexicanos, sin IVA.",
    "Se emite factura (CFDI) por cada pago. El cliente envía su Constancia de Situación Fiscal.",
    "Pago por transferencia SPEI a la cuenta que Nasus indique, o por link de pago.",
  ],
  aceptar: "Basta responder por escrito (WhatsApp o correo) con la opción elegida. Esa respuesta y esta cotización sirven como acuerdo de trabajo.",
};

export const MAX_OPCIONES = 3;
const CLAVES = ["A", "B", "C"];

const txt = (v: unknown, max = 2000): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const lista = (v: unknown, max = 30, largo = 500): string[] =>
  Array.isArray(v) ? v.map(x => txt(x, largo)).filter(Boolean).slice(0, max) : [];
const puntos = (v: unknown, max = 8): Punto[] =>
  Array.isArray(v)
    ? v.map(p => ({ titulo: txt((p as Punto)?.titulo, 120), texto: txt((p as Punto)?.texto, 1000) })).filter(p => p.texto).slice(0, max)
    : [];

/** Precio entero en pesos, nunca negativo ni NaN. */
export function precio(v: unknown): number {
  const n = typeof v === "string" ? Number(v.replace(/[$,\s]/g, "")) : Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** Valida y limpia un contenido que viene de la IA o del editor. Nunca lanza. */
export function normalizarContenido(raw: unknown, previo?: Partial<ContenidoCotizacion>): ContenidoCotizacion {
  const r = (raw ?? {}) as Record<string, unknown>;
  const opciones: Opcion[] = (Array.isArray(r.opciones) ? r.opciones : []).slice(0, MAX_OPCIONES).map((o, i) => {
    const x = (o ?? {}) as Record<string, unknown>;
    return {
      clave: CLAVES[i],
      nombre: txt(x.nombre, 120) || `Opción ${CLAVES[i]}`,
      resumen: txt(x.resumen, 400),
      incluye: lista(x.incluye, 12),
      conceptos: (Array.isArray(x.conceptos) ? x.conceptos : []).slice(0, 12)
        .map(c => ({ nombre: txt((c as Concepto)?.nombre, 160), precio: precio((c as Concepto)?.precio) }))
        .filter(c => c.nombre),
    };
  });
  const claves = new Set(opciones.map(o => o.clave));
  const comparativa = (Array.isArray(r.comparativa) ? r.comparativa : []).slice(0, 15).map(f => {
    const x = (f ?? {}) as Record<string, unknown>;
    return { concepto: txt(x.concepto, 160), incluidoEn: lista(x.incluidoEn, 3, 2).map(c => c.toUpperCase()).filter(c => claves.has(c)) };
  }).filter(f => f.concepto);
  const rec = (r.recomendacion ?? {}) as Record<string, unknown>;
  const t = (r.terminos ?? previo?.terminos ?? {}) as Record<string, unknown>;
  const terminos: Terminos = {
    ajustes: txt(t.ajustes, 1000) || TERMINOS_DEFAULT.ajustes,
    adicionales: lista(t.adicionales, 10) .length ? lista(t.adicionales, 10) : TERMINOS_DEFAULT.adicionales,
    cambios: txt(t.cambios, 1000) || TERMINOS_DEFAULT.cambios,
    pago: lista(t.pago, 10).length ? lista(t.pago, 10) : TERMINOS_DEFAULT.pago,
    aceptar: txt(t.aceptar, 1000) || TERMINOS_DEFAULT.aceptar,
  };
  const demosRaw = Array.isArray(r.demos) ? r.demos : (previo?.demos ?? []);
  const demos: Demo[] = demosRaw.slice(0, 6).map(d => ({
    titulo: txt((d as Demo)?.titulo, 120),
    url: txt((d as Demo)?.url, 500),
    descripcion: txt((d as Demo)?.descripcion, 400),
  })).filter(d => /^https:\/\/\S+$/.test(d.url));
  return {
    titulo: txt(r.titulo, 140) || "Cotización",
    intro: txt(r.intro, 1500),
    opciones,
    comparativa,
    notas: lista(r.notas, 6),
    avisos: puntos(r.avisos, 4),
    recomendacion: { texto: txt(rec.texto, 1500), puntos: puntos(rec.puntos, 6) },
    terminos,
    siguientePaso: txt(r.siguientePaso, 1000),
    demos,
  };
}

export function totalOpcion(o: Opcion): number {
  return o.conceptos.reduce((s, c) => s + precio(c.precio), 0);
}

export function conIva(monto: number, ivaPct: number): number {
  return Math.round(monto * (1 + ivaPct / 100) * 100) / 100;
}

export function mxn(n: number): string {
  return `$${n.toLocaleString("es-MX", { maximumFractionDigits: n % 1 ? 2 : 0, minimumFractionDigits: n % 1 ? 2 : 0 })}`;
}

/** Qué falta para poder aprobar; vacío = lista. */
export function faltantesParaAprobar(c: ContenidoCotizacion): string[] {
  const f: string[] = [];
  if (!c.opciones.length) f.push("Agrega al menos una opción.");
  for (const o of c.opciones) {
    if (!o.conceptos.length) f.push(`La opción ${o.clave} no tiene conceptos.`);
    else if (o.conceptos.some(x => x.precio <= 0)) f.push(`La opción ${o.clave} tiene conceptos sin precio.`);
  }
  if (!c.intro) f.push("Falta la introducción.");
  return f;
}

/** Visible para el cliente en /propuesta/<slug>. */
export function esPublica(estado: EstadoCotizacion): boolean {
  return estado === "aprobada" || estado === "enviada" || estado === "aceptada" || estado === "rechazada";
}

export function venceEl(c: Pick<Cotizacion, "aprobada_at" | "created_at" | "vigencia_dias">): Date {
  const base = new Date(c.aprobada_at ?? c.created_at);
  return new Date(base.getTime() + c.vigencia_dias * 86_400_000);
}

// ---------------------------------------------------------------------------
// Envío (entrega 3)

export type CanalEnvio = "correo" | "whatsapp" | "manual";

export interface MensajesEnvio {
  asunto: string;
  correo: string;
  whatsapp: string;
}

export const MAX_ASUNTO = 160;
export const MAX_CORREO = 4000;
export const MAX_WHATSAPP = 1500;

/** Texto base para el envío; la persona lo edita o lo mejora con IA antes de mandar. */
export function mensajesBase(p: { nombre: string; titulo: string; enlace: string; opciones: number; vence: Date }): MensajesEnvio {
  const saludo = p.nombre ? `Hola ${p.nombre},` : "Hola,";
  const fecha = p.vence.toLocaleDateString("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" });
  const cual = p.opciones > 1 ? "Incluye las opciones que platicamos con el detalle de lo que cubre cada una." : "Incluye el detalle de lo que cubre y cómo trabajaríamos.";
  return {
    asunto: `Cotización: ${p.titulo}`.slice(0, MAX_ASUNTO),
    correo: [
      saludo,
      "",
      `Te comparto la cotización de ${p.titulo.charAt(0).toLowerCase()}${p.titulo.slice(1)}. ${cual}`,
      "",
      p.enlace,
      "",
      `Está vigente hasta el ${fecha}. Si tienes dudas o quieres ajustar algo, responde este correo o escríbenos por WhatsApp.`,
    ].join("\n"),
    whatsapp: `${saludo} te comparto la cotización que platicamos 👇\n${p.enlace}\n\nVigente hasta el ${fecha}. Cualquier duda o ajuste, me dices por aquí.`,
  };
}

/** Limpia lo que manda el editor (o la IA) y garantiza que el enlace vaya en ambos textos. */
export function normalizarMensajes(raw: unknown, enlace: string): MensajesEnvio {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const txt = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
  let correo = txt(r.correo, MAX_CORREO);
  let whatsapp = txt(r.whatsapp, MAX_WHATSAPP);
  if (correo && !correo.includes(enlace)) correo = `${correo}\n\n${enlace}`;
  if (whatsapp && !whatsapp.includes(enlace)) whatsapp = `${whatsapp}\n${enlace}`;
  return { asunto: txt(r.asunto, MAX_ASUNTO).replace(/\s+/g, " "), correo, whatsapp };
}

/** "Acepto Opción B", "acepto la opcion a", "aceptamos opción C." → "B". */
export function opcionAceptada(texto: string | null | undefined): string | null {
  if (!texto) return null;
  const t = texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const m = t.match(/\bacept(?:o|amos)\s+(?:la\s+)?opcion\s+([abc])\b/);
  return m ? m[1].toUpperCase() : null;
}

/** Una vez que el cliente respondió, no repetir el aviso antes de este tiempo. */
export const AVISO_RESPUESTA_CADA_MS = 6 * 3_600_000;
/** Ventana en la que un mensaje del contacto cuenta como respuesta a la cotización enviada. */
export const DIAS_SEGUIMIENTO = 30;

export function debeAvisarRespuesta(p: { ultimoAviso: string | null; ahora: Date; aceptaOpcion: boolean }): boolean {
  if (p.aceptaOpcion || !p.ultimoAviso) return true;
  return p.ahora.getTime() - new Date(p.ultimoAviso).getTime() >= AVISO_RESPUESTA_CADA_MS;
}
