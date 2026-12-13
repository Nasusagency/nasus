/**
 * Lanzar anuncios en Meta (puro, docs/asistente-anuncios-meta.md). Fase 1: conectar la cuenta publicitaria
 * del negocio con su propio permiso. Los topes ya quedan aquí para que las fases siguientes los usen desde código,
 * nunca desde el prompt.
 */
import type { Plan } from "./core";

/** Topes por plan (MXN). El dueño puede bajarlos, nunca subirlos. */
export const TOPES_ANUNCIOS: Record<Plan, { diario: number; porCampana: number; dias: number; activas: number } | null> = {
  basica: null,
  pro: null,
  promax: { diario: 500, porCampana: 5000, dias: 30, activas: 3 },
};

/** Cuántas cuentas publicitarias puede conectar un espacio. */
export const MAX_CUENTAS_ANUNCIOS = 5;

export interface CuentaAnunciosMeta { cuentaId: string; nombre: string | null; moneda: string | null; zonaHoraria: string | null; estadoMeta: number | null }

const limpio = (v: unknown, max: number) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) || null : null;

/** «act_123» o «123» → «123»; cualquier otra cosa → null. */
export function limpiarCuentaAds(v: unknown): string | null {
  const s = typeof v === "number" ? String(v) : typeof v === "string" ? v.trim().replace(/^act_/i, "") : "";
  return /^[0-9]{5,20}$/.test(s) ? s : null;
}

/** Lo que regresa /me/adaccounts → cuentas limpias, sin repetidas y hasta el máximo. */
export function transformarCuentasAds(data: unknown, max = MAX_CUENTAS_ANUNCIOS): CuentaAnunciosMeta[] {
  const out: CuentaAnunciosMeta[] = [];
  for (const c of Array.isArray(data) ? data as Record<string, unknown>[] : []) {
    const cuentaId = limpiarCuentaAds(c?.account_id ?? c?.id);
    if (!cuentaId || out.some((x) => x.cuentaId === cuentaId)) continue;
    const moneda = typeof c.currency === "string" && /^[A-Z]{3}$/.test(c.currency) ? c.currency : null;
    const estado = typeof c.account_status === "number" && Number.isInteger(c.account_status) ? c.account_status : null;
    out.push({ cuentaId, nombre: limpio(c.name, 120), moneda, zonaHoraria: limpio(c.timezone_name, 60), estadoMeta: estado });
    if (out.length >= max) break;
  }
  return out;
}

/** account_status de Meta → texto para el dueño. Solo 1 (activa) puede lanzar anuncios. */
export function textoEstadoCuenta(estado: number | null): { ok: boolean; txt: string } {
  switch (estado) {
    case 1: return { ok: true, txt: "Activa" };
    case 2: return { ok: false, txt: "Desactivada por Meta" };
    case 3: return { ok: false, txt: "Tiene un pago pendiente en Meta" };
    case 7: return { ok: false, txt: "En revisión de Meta" };
    case 8: return { ok: false, txt: "Pendiente de liquidar en Meta" };
    case 9: return { ok: false, txt: "En periodo de gracia" };
    case 100: case 101: return { ok: false, txt: "Cerrada" };
    default: return { ok: false, txt: "Revisa la cuenta en Meta" };
  }
}

/** Errores que se le muestran al dueño al regresar de Meta (código → texto). */
export const ERRORES_ANUNCIOS: Record<string, string> = {
  cancelado: "Cancelaste el permiso. Puedes intentarlo de nuevo cuando quieras.",
  sin_cuentas: "No encontramos cuentas publicitarias. Crea una en Meta (con tarjeta) y vuelve a intentarlo.",
  vencido: "El permiso tardó demasiado. Vuelve a intentarlo.",
  no_incluido: "Lanzar anuncios desde Nasus viene en Pro Max con el módulo de anuncios encendido.",
  no_disponible: "Lanzar anuncios desde Nasus todavía no está disponible.",
  sin_permiso: "Solo el dueño o un encargado, con su propia sesión, pueden conectar la cuenta.",
  fallo: "Meta no respondió como esperábamos. Intenta de nuevo en un momento.",
};

// ── Fase 2: campañas desde el tablero ───────────────────────────────────────

export type ObjetivoAnuncio = "trafico" | "reconocimiento";
export const OBJETIVOS_ANUNCIO: Record<ObjetivoAnuncio, { nombre: string; meta: string; optimizacion: string; descripcion: string }> = {
  trafico: { nombre: "Visitas a tu página", meta: "OUTCOME_TRAFFIC", optimizacion: "LINK_CLICKS", descripcion: "Que la gente toque el anuncio y entre a tu página o tienda." },
  reconocimiento: { nombre: "Que más gente te conozca", meta: "OUTCOME_AWARENESS", optimizacion: "REACH", descripcion: "Mostrar tu anuncio al mayor número de personas de tu zona." },
};

/** Presupuesto diario mínimo que aceptamos (MXN). Meta puede pedir más según la cuenta. */
export const MIN_DIARIO_MXN = 30;
/** Un borrador en pausa sin encender se descarta después de esto. */
export const VIGENCIA_BORRADOR_DIAS = 7;

export type ZonaAnuncio = { tipo: "pais" } | { tipo: "ciudad"; key: string; nombre: string; radioKm: number } | { tipo: "region"; key: string; nombre: string };
export type GeneroAnuncio = "todos" | "hombres" | "mujeres";

export interface CampanaValida {
  objetivo: ObjetivoAnuncio; nombre: string; texto: string; titulo: string | null; url: string | null;
  diario: number; dias: number; total: number; zona: ZonaAnuncio; edadMin: number; edadMax: number; genero: GeneroAnuncio;
}

export const ERRORES_CAMPANA: Record<string, string> = {
  no_incluido: "Promocionar viene en Pro Max con el módulo de anuncios encendido.",
  moneda: "Por ahora solo podemos lanzar anuncios en cuentas en pesos mexicanos (MXN).",
  cuenta_inactiva: "Tu cuenta publicitaria no está activa en Meta. Revísala ahí (método de pago o revisión).",
  objetivo: "Elige qué quieres lograr con el anuncio.",
  texto: "Escribe el texto del anuncio (hasta 600 caracteres).",
  titulo: "El título puede tener hasta 40 caracteres.",
  url: "Para visitas necesitamos la dirección de tu página (https://…).",
  diario: `El presupuesto diario debe ser de al menos $${MIN_DIARIO_MXN} y no pasar el tope de tu plan.`,
  dias: "La campaña dura de 1 a 30 días.",
  total: "El gasto total pasa el tope por campaña de tu plan. Baja el presupuesto o los días.",
  zona: "Elige dónde mostrar el anuncio.",
  edad: "La edad va de 18 a 65 años.",
  categoria_especial: "Los anuncios de vivienda, empleo, crédito o temas sociales y políticos tienen reglas especiales en Meta. Esos los hacemos contigo: pídelo en «Tus cuentas».",
  imagen: "Sube una imagen JPG, PNG o WEBP de hasta 4 MB.",
  pagina: "Conecta tu página de Facebook en «Tus cuentas» → Redes sociales: el anuncio sale a su nombre.",
  activas: "Ya tienes el máximo de campañas activas de tu plan. Pausa o espera a que termine una.",
  ocupado: "Ya estamos preparando otra campaña. Espera unos segundos.",
  vencido: "Este borrador ya venció. Descártalo y prepara uno nuevo.",
  confirmacion: "Escribe ANUNCIAR (en mayúsculas o minúsculas) para encenderlo.",
  solo_dueno: "Solo el dueño, con su propia sesión o la contraseña, puede preparar y encender anuncios.",
  sin_token: "Vuelve a conectar tu cuenta publicitaria en «Tus cuentas».",
  fallo: "Meta no respondió como esperábamos. Intenta de nuevo en un momento.",
};

const limpioTexto = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁠-⁤﻿]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return s && s.length <= max ? s : null;
};

/** Categorías especiales de Meta (vivienda, empleo, crédito, temas sociales o políticos): en v1 se rechazan. */
const ESPECIALES = /\b(renta(mos)?\s+(casa|depa|departamento)|venta\s+de\s+(casa|terreno|departamento)|inmobiliari|bienes\s+ra[ií]ces|vacante|empleo|contratamos|se\s+solicita|bolsa\s+de\s+trabajo|cr[eé]dito|pr[eé]stamo|financiamiento|tarjeta\s+de\s+cr[eé]dito|elecci[oó]n|candidat|partido\s+pol[ií]tico|vota\s+por|campa[nñ]a\s+pol[ií]tica)/i;
export const esCategoriaEspecial = (texto: string) => ESPECIALES.test(texto.normalize("NFC"));

/** Solo https, sin usuario ni contraseña en la URL, con dominio de verdad. */
export function limpiarUrlAnuncio(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 300) return null;
  try {
    const u = new URL(v.trim());
    if (u.protocol !== "https:" || u.username || u.password || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)) return null;
    return u.toString();
  } catch { return null; }
}

function zonaValida(v: unknown): ZonaAnuncio | null {
  const z = v as Record<string, unknown> | null;
  if (!z || typeof z !== "object") return null;
  if (z.tipo === "pais") return { tipo: "pais" };
  const key = typeof z.key === "string" && /^[0-9]{1,15}$/.test(z.key) ? z.key : null;
  const nombre = limpioTexto(z.nombre, 100);
  if (!key || !nombre) return null;
  if (z.tipo === "region") return { tipo: "region", key, nombre };
  if (z.tipo === "ciudad") {
    const radio = Number(z.radioKm);
    return { tipo: "ciudad", key, nombre, radioKm: Number.isInteger(radio) && radio >= 10 && radio <= 80 ? radio : 25 };
  }
  return null;
}

/** Valida lo que manda el tablero contra los topes del plan. El código decide, nunca la IA ni el navegador. */
export function validarCampana(input: unknown, plan: Plan, moneda: string | null, estadoCuenta: number | null): { ok: true; campana: CampanaValida } | { ok: false; error: string } {
  const topes = TOPES_ANUNCIOS[plan];
  if (!topes) return { ok: false, error: "no_incluido" };
  if (moneda !== "MXN") return { ok: false, error: "moneda" };
  if (estadoCuenta !== 1) return { ok: false, error: "cuenta_inactiva" };
  const b = (input ?? {}) as Record<string, unknown>;
  const objetivo = b.objetivo === "trafico" || b.objetivo === "reconocimiento" ? b.objetivo : null;
  if (!objetivo) return { ok: false, error: "objetivo" };
  const texto = limpioTexto(b.texto, 600);
  if (!texto) return { ok: false, error: "texto" };
  const titulo = b.titulo == null || b.titulo === "" ? null : limpioTexto(b.titulo, 40);
  if (b.titulo && !titulo) return { ok: false, error: "titulo" };
  if (esCategoriaEspecial(`${texto} ${titulo ?? ""}`)) return { ok: false, error: "categoria_especial" };
  const url = b.url == null || b.url === "" ? null : limpiarUrlAnuncio(b.url);
  if ((objetivo === "trafico" && !url) || (b.url && !url)) return { ok: false, error: "url" };
  const diario = Number(b.diario), dias = Number(b.dias);
  if (!Number.isInteger(diario) || diario < MIN_DIARIO_MXN || diario > topes.diario) return { ok: false, error: "diario" };
  if (!Number.isInteger(dias) || dias < 1 || dias > topes.dias) return { ok: false, error: "dias" };
  const total = diario * dias;
  if (total > topes.porCampana) return { ok: false, error: "total" };
  const zona = zonaValida(b.zona);
  if (!zona) return { ok: false, error: "zona" };
  const edadMin = b.edadMin == null ? 18 : Number(b.edadMin), edadMax = b.edadMax == null ? 65 : Number(b.edadMax);
  if (![edadMin, edadMax].every((n) => Number.isInteger(n) && n >= 18 && n <= 65) || edadMin > edadMax) return { ok: false, error: "edad" };
  const genero: GeneroAnuncio = b.genero === "hombres" || b.genero === "mujeres" ? b.genero : "todos";
  const nombre = (limpioTexto(b.nombre, 60) ?? `${OBJETIVOS_ANUNCIO[objetivo].nombre} · ${new Date().toISOString().slice(0, 10)}`).slice(0, 60);
  return { ok: true, campana: { objetivo, nombre, texto, titulo, url, diario, dias, total, zona, edadMin, edadMax, genero } };
}

/** Lo que se le muestra al dueño antes de encender: el monto máximo exacto (se manda a Meta como presupuesto total). */
export const fmtMXN = (n: number) => `$${n.toLocaleString("es-MX", { maximumFractionDigits: 2 })}`;
export const textoResumenCampana = (c: { diario_mxn?: number; diario?: number; dias: number }) => {
  const d = c.diario ?? c.diario_mxn ?? 0;
  return `${fmtMXN(d)} diarios × ${c.dias} ${c.dias === 1 ? "día" : "días"} = ${fmtMXN(d * c.dias)} máximo`;
};
export const nombreZona = (z: ZonaAnuncio) => z.tipo === "pais" ? "Todo México" : z.tipo === "ciudad" ? `${z.nombre} (${z.radioKm} km)` : z.nombre;

/** Segmentación de Meta: solo zona, edad y género (sin listas de clientes ni audiencias personalizadas). */
export function segmentacionMeta(c: CampanaValida): Record<string, unknown> {
  const geo = c.zona.tipo === "pais" ? { countries: ["MX"] }
    : c.zona.tipo === "ciudad" ? { cities: [{ key: c.zona.key, radius: c.zona.radioKm, distance_unit: "kilometer" }] }
    : { regions: [{ key: c.zona.key }] };
  const t: Record<string, unknown> = { geo_locations: { ...geo, location_types: ["home", "recent"] }, age_min: c.edadMin, age_max: c.edadMax, targeting_automation: { advantage_audience: 0 } };
  if (c.genero !== "todos") t.genders = [c.genero === "hombres" ? 1 : 2];
  return t;
}

/** MXN → centavos (Meta pide la unidad mínima de la moneda). */
export const centavos = (mxn: number) => Math.round(mxn * 100);

/** La palabra exacta para encender. «sí», «ok» o «ya» no cuentan. */
export const esConfirmacionAnunciar = (v: unknown) => typeof v === "string" && v.trim().toUpperCase() === "ANUNCIAR";

export type EstadoCampana = "creando" | "en_pausa" | "activando" | "activa" | "pausada" | "rechazada" | "terminada" | "descartada" | "error";

/** effective_status del anuncio en Meta + fecha de fin → nuestro estado (solo para campañas ya encendidas). */
export function estadoDesdeMeta(efectivo: string | null, actual: EstadoCampana, finAt: string | null, ahora = Date.now()): EstadoCampana {
  if (finAt && Date.parse(finAt) <= ahora) return "terminada";
  switch (efectivo) {
    case "DISAPPROVED": return "rechazada";
    case "ACTIVE": case "PENDING_REVIEW": case "IN_PROCESS": case "WITH_ISSUES": case "PREAPPROVED": case "PENDING_BILLING_INFO": return "activa"; // si Meta dice que corre, cuenta como activa
    case "PAUSED": case "CAMPAIGN_PAUSED": case "ADSET_PAUSED": return "pausada";
    case "DELETED": case "ARCHIVED": return "terminada";
    default: return actual;
  }
}

export const TEXTO_ESTADO_CAMPANA: Record<EstadoCampana, string> = {
  creando: "Preparando…", en_pausa: "Lista, en pausa", activando: "Encendiendo…", activa: "Activa", pausada: "Pausada",
  rechazada: "Meta la rechazó", terminada: "Terminada", descartada: "Descartada", error: "Con error",
};

// ── Fase 3: por WhatsApp ────────────────────────────────────────────────────

const sinAcentosA = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const palabras = (t: string) => sinAcentosA(t).replace(/[¡!¿?.,;:«»"']/g, " ").replace(/\s+/g, " ").trim();

/** «PAUSAR ANUNCIOS» (y variantes exactas): el botón de pánico por WhatsApp. */
export function esPausarAnuncios(t: string | null | undefined): boolean {
  if (!t || t.length > 60) return false;
  return /^(pausar|pausa|pausa todos|apagar|apaga|detener|deten|parar|para|quitar|quita)( todos)?( mis| los)? anuncios( ya| ahora)?$/.test(palabras(t));
}

/** ¿El pie de la foto pide un anuncio? («anúnciala», «promociónala», «hazle un anuncio»…) */
export function pideAnunciar(pie: string | null | undefined): boolean {
  if (!pie) return false;
  return /\b(anunciala|anuncialo|anunciar(la|lo)?|anuncia(me)? (esto|esta|este)|promocionala|promocionalo|promocionar(la|lo)?|haz(me|le)? un anuncio|hazle anuncio|ponle (un )?anuncio|lanza(r)? (un )?anuncio|anuncio (en|para) (face|facebook|insta|instagram|meta))\b/.test(sinAcentosA(pie));
}

/** Respuesta a la propuesta de anuncio: solo ANUNCIAR o DESCARTAR (nunca «sí» u «ok»: un anuncio gasta dinero). */
export function respuestaAnuncio(t: string | null | undefined): "anunciar" | "descartar" | null {
  if (!t || t.length > 40) return null;
  const s = palabras(t);
  if (s === "anunciar") return "anunciar";
  if (/^(descartar|descartala|descartalo|no anunciar|no lo anuncies|no la anuncies)$/.test(s)) return "descartar";
  return null;
}

export const DIARIO_DEFAULT_MXN = 50;
export const DIAS_DEFAULT = 7;

export interface PedidoAnuncio { diario: number | null; dias: number | null; total: number | null; url: string | null; lugar: string | null; idea: string }

const NUM = "(\\d{1,3}(?:[,.]\\d{3})*|\\d+)";
const num = (s: string) => Number(s.replace(/[,.](?=\d{3}\b)/g, ""));

/**
 * Lee del pie lo que la persona dijo de dinero, días, página y zona. Es código, no IA: lo que no se entienda se
 * queda en el valor por omisión y la persona lo ve en el resumen antes de ANUNCIAR.
 */
export function pedidoDesdePie(pie: string | null | undefined): PedidoAnuncio {
  const crudo = (pie ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 600);
  const s = sinAcentosA(crudo);
  let diario: number | null = null, dias: number | null = null, total: number | null = null;
  const d = new RegExp(`\\$?\\s?${NUM}\\s*(?:pesos|mxn|varos)?\\s*(?:diarios?|al dia|por dia|cada dia|x dia)`).exec(s);
  if (d) diario = num(d[1]);
  const t = new RegExp(`(?:total(?: de)?|en total|maximo(?: de)?|presupuesto(?: de)?)\\s*\\$?\\s?${NUM}|\\$?\\s?${NUM}\\s*(?:pesos|mxn)?\\s*(?:en total|de total|totales)`).exec(s);
  if (t) total = num(t[1] ?? t[2]);
  const n = /(?:por|durante|x)?\s*(\d{1,2})\s*dias?\b/.exec(s.replace(/al dia|por dia|cada dia|x dia/g, " "));
  if (n) dias = Number(n[1]);
  else if (/\b(una|1) semana\b/.test(s)) dias = 7;
  else if (/\b(dos|2) semanas\b/.test(s)) dias = 14;
  else if (/\b(tres|3) semanas\b/.test(s)) dias = 21;
  else if (/\b(un|1) mes\b/.test(s)) dias = 30;
  else if (/\bfin de semana\b/.test(s)) dias = 2;
  if (!diario && total && (dias ?? DIAS_DEFAULT) > 0) diario = Math.floor(total / (dias ?? DIAS_DEFAULT));
  const u = /\bhttps:\/\/[^\s<>"]+|\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|mx|com\.mx|shop|store|net|org|online|site|lat)(?:\/[^\s<>"]*)?/i.exec(crudo);
  const url = u ? limpiarUrlAnuncio(u[0].startsWith("https://") ? u[0].replace(/[).,;]+$/, "") : `https://${u[0].replace(/[).,;]+$/, "")}`) : null;
  let lugar: string | null = null;
  if (/\btodo (el )?(pais|mexico)\b/.test(s)) lugar = "todo méxico";
  else {
    const l = /\b(?:solo en|en|para gente de|para la gente de|de la zona de|cerca de|alrededor de)\s+([a-zñ][a-zñ ]{2,40}?)(?=\s*(?:$|[,.;:!?\d$]|\bpor\b|\bdurante\b|\bcon\b|\by\b|\bhttps?\b))/.exec(s);
    const malas = /^(mis |las |los |el |la |redes|face|facebook|insta|instagram|meta|ig|fb|threads|whatsapp|linea|internet|oferta|promocion|venta|total|pesos)/;
    if (l && !malas.test(l[1].trim())) lugar = l[1].trim();
  }
  const idea = crudo
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/(^|\s)(an[uú]nciala|an[uú]ncialo|anunciar(la|lo)?|promoci[oó]nala|promoci[oó]nalo|promocionar(la|lo)?|haz(me|le)? un anuncio|ponle (un )?anuncio)(?=$|[\s,.;:!])/gi, " ")
    .replace(/\$?\s?\d[\d,.]*\s*(pesos|mxn)?\s*(diarios?|al d[ií]a|por d[ií]a|en total|totales)?/gi, " ")
    .replace(/(por|durante)\s+(\d+\s*d[ií]as?|una semana|dos semanas|un mes)/gi, " ")
    .replace(/\s+/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "").trim().slice(0, 300);
  return { diario, dias, total, url, lugar, idea };
}

/** Resumen que se manda por WhatsApp antes de encender. */
export function textoPropuestaAnuncio(c: { texto: string; titulo: string | null; url: string | null; objetivo: ObjetivoAnuncio; zona: string; diario: number; dias: number; cuenta: string | null; notaZona?: string | null }): string {
  return [
    "📣 Tu anuncio está listo, EN PAUSA (todavía no gasta nada):",
    "",
    c.titulo ? `*${c.titulo}*` : null,
    c.texto,
    "",
    `• Objetivo: ${OBJETIVOS_ANUNCIO[c.objetivo].nombre}${c.url ? ` → ${c.url}` : ""}`,
    `• Dónde: ${c.zona}${c.notaZona ? ` (${c.notaZona})` : ""}`,
    `• Cuánto: ${textoResumenCampana({ diario: c.diario, dias: c.dias })}`,
    c.cuenta ? `• Cuenta: ${c.cuenta}` : null,
    "",
    "Responde *ANUNCIAR* en los próximos 30 minutos para encenderlo, o *DESCARTAR*. Para cambiar el monto, los días o la zona, descártalo y mándame la foto otra vez diciendo, por ejemplo: «anúnciala, $80 al día por 5 días en Zapopan». También lo encuentras en tu tablero → Anuncios.",
  ].filter((x) => x !== null).join("\n");
}
