/**
 * Planes de Nasus Assistant: única fuente para la pantalla de registro, la página de detalle y los mensajes.
 * Precios en MXN al mes, IVA incluido. Los tres planes se pueden pagar en línea (Mercado Pago, PayPal o Stripe); Pro y Pro Max además se configuran con el equipo,
 * por eso se contacta a la persona durante su prueba. Con pago registrado, el primer cobro sale solo al terminar los 5 días.
 */
export type PlanId = "basica" | "pro" | "promax";

/** Precio normal de Básica (ASISTENTE_PRECIO_MXN lo fija; con él se activa el paso de tarjeta). */
export const PRECIO_BASICA_DEFAULT = 235;
export const PRECIO_PRO = 1500;
export const PRECIO_PROMAX = 2500;

/**
 * Promociones por temporada: mientras una está vigente, Básica cuesta `basica`, se muestra el precio de lista
 * tachado con su % y un contador. Pro y Pro Max cobran lo mismo de siempre. Fuera de fechas todo regresa solo.
 * Precio congelado: la suscripción de Mercado Pago guarda el monto con el que se creó; quien entra con una
 * promoción lo conserva mientras siga activo. Para otra temporada (Buen Fin, Hot Sale…) se agrega aquí.
 */
export interface Promocion { id: string; desde: string; hasta: string; hastaTexto: string; etiqueta: string; emoji: string; basica: number }
export const PROMOCIONES: Promocion[] = [
  { id: "lanzamiento", desde: "2026-12-01T00:00:00-06:00", hasta: "2026-12-14T23:59:59-06:00", hastaTexto: "14 de diciembre", etiqueta: "Precio de lanzamiento", emoji: "🔥", basica: 140 },
  { id: "navidad", desde: "2026-12-15T00:00:00-06:00", hasta: "2026-12-25T23:59:59-06:00", hastaTexto: "25 de diciembre", etiqueta: "Precio de Navidad", emoji: "🎄", basica: 140 },
  { id: "ano-nuevo", desde: "2026-12-26T00:00:00-06:00", hasta: "2027-01-06T23:59:59-06:00", hastaTexto: "6 de enero", etiqueta: "Precio de Año Nuevo", emoji: "🎆", basica: 140 },
];
export const PRECIO_LISTA: Record<PlanId, number> = { basica: 235, pro: 2730, promax: 5000 };

/** La promoción que corre ahora (hora de México), o null. */
export const promocionVigente = (ahora: number = Date.now()): Promocion | null =>
  PROMOCIONES.find((p) => ahora >= Date.parse(p.desde) && ahora <= Date.parse(p.hasta)) ?? null;
export const lanzamientoVigente = (ahora: number = Date.now()) => promocionVigente(ahora) !== null;

/** Lo que se cobra hoy por Básica: el de la promoción vigente (nunca más que el normal); si no hay, el normal. */
export const precioBasicaHoy = (normal: number, ahora: number = Date.now()) => {
  const promo = promocionVigente(ahora);
  return promo ? Math.min(promo.basica, normal) : normal;
};

/** % de descuento contra el precio de lista (entero). 0 fuera del lanzamiento o si el precio no es menor. */
export const descuentoLanzamiento = (id: PlanId, precio: number, ahora: number = Date.now()) =>
  lanzamientoVigente(ahora) && precio < PRECIO_LISTA[id] ? Math.round((1 - precio / PRECIO_LISTA[id]) * 100) : 0;
export const DETALLE_PLANES_PATH = "/asistente/planes";

/** Prefijo de una línea del resumen que aún no está lista: el registro la pinta distinto (○ en vez de ✓). */
export const PRONTO = "Llega pronto: ";

export interface BloquePlan { titulo: string; items: string[] }

/**
 * Funciones que dependen de una cuenta o aprobación externa (Meta, Mercado Pago, Facturama, Twilio…). Una función pasa
 * sola de «Pronto» a ✓ cuando sus llaves están puestas y alguien del equipo la marcó como probada en
 * `/admin/configuracion` (ver `disponibilidad.ts`). Nada de esto se cambia a mano aquí.
 */
export const FUNCIONES = ["cobro_mp", "factura", "wa_propio", "redes", "telefono", "anuncios_crear", "redes_mas", "clientes_anuncio", "voz_sitio"] as const;
export type FuncionId = (typeof FUNCIONES)[number];
export const esFuncionId = (v: unknown): v is FuncionId => FUNCIONES.includes(v as FuncionId);
/** Renglón de un plan que depende de una función. `bloque` = dónde va cuando ya está encendida. */
export interface Pendiente { id: FuncionId; bloque: string; texto: string }

export interface PlanInfo {
  id: PlanId;
  nombre: string;
  /** Promesa del plan en una línea (lo que logras, no la lista de funciones). */
  para: string;
  /** Resumen de 3 líneas para la pantalla de elección. Solo lo que ya funciona. */
  resumen: string[];
  /** Lo que incluye y YA funciona, agrupado por lo que logras (página de detalle). */
  bloques: BloquePlan[];
  /** Lo mismo que `bloques`, en una lista: correo de bienvenida y guía. */
  incluye: string[];
  /** Lo que depende de una función externa: «Llega pronto» hasta que se enciende (`conFunciones`); nunca en el correo. */
  proximamente: Pendiente[];
  soporte: string;
  personas: string;
  /** true: lo configura el equipo contigo. */
  conEquipo: boolean;
}

/**
 * Regla: `bloques` y `resumen` solo dicen lo que hoy hace el sistema EN PRODUCCIÓN (módulos en `modulos.ts`).
 * Lo que espera una cuenta o aprobación externa va en `proximamente` con su `FuncionId`.
 * Personas: MIEMBROS_POR_PLAN en core.ts; productos: PRODUCTOS_POR_PLAN; publicaciones: PUBLICACIONES_MES.
 */
type PlanBase = Omit<PlanInfo, "incluye">;
const BASE: PlanBase[] = [
  {
    id: "basica", nombre: "Básica", para: "Lleva tu negocio desde WhatsApp",
    resumen: ["Ventas, entradas y cobros por WhatsApp, audio o foto", "Caja con ticket y corte del día", "Inventario, quién te debe y recordatorios"],
    bloques: [
      { titulo: "Registra", items: [
        "Ventas, entradas y cobros escribiendo como hablas, con nota de voz o foto del ticket",
        "Sube tu Excel de productos, compras o ventas y lo acomoda solo",
      ] },
      { titulo: "Cobra", items: [
        "Caja: cobras con tus productos, descuentos, lector de código de barras y ticket por WhatsApp",
        "Apartados con anticipo y corte del día por efectivo, transferencia y tarjeta",
      ] },
      { titulo: "No se te pasa nada", items: [
        "Inventario al momento, «¿qué me falta?» y «quién me debe»",
        "Recordatorios: «recuérdame cobrarle a Don Juan el viernes» y te avisa por WhatsApp",
        "Tablero con Excel y PDF; campos a tu medida con tu confirmación (hasta 5 ajustes por semana)",
      ] },
      { titulo: "Para ti", items: ["Tú y una persona más, hasta 100 productos"] },
    ],
    proximamente: [
      { id: "cobro_mp", bloque: "Cobra", texto: "Cobra con QR de Mercado Pago en tu propia cuenta: la venta se registra sola al pagar" },
      { id: "factura", bloque: "Cobra", texto: "Facturas automáticas con tu cuenta de Facturama: tu cliente la pide desde su ticket y la factura global del mes sale sola" },
    ],
    soporte: "Asistente 24/7 y ayuda por WhatsApp en horario laboral",
    personas: "2 personas",
    conEquipo: false,
  },
  {
    id: "pro", nombre: "Pro", para: "Tu negocio completo, en un solo lugar",
    resumen: ["Todo lo de Básica, para tu equipo", "Márgenes, qué pedir y a qué proveedor", "Leads de tu página y correos a tus contactos"],
    bloques: [
      { titulo: "Controla", items: [
        "Costo, precio y margen de cada producto, y cuánto te dejó lo que vendiste",
        "Te dice qué pedir, cuánto y a qué proveedor, con mínimos que calcula según lo que vendes",
        "Clientes y proveedores: la ficha de cada uno se arma sola con lo que compra o surte y cuánto debe",
      ] },
      { titulo: "Atiende", items: [
        "Leads de tu página: formulario o botón para tu web y enlace para tus redes; te avisamos por WhatsApp de cada contacto",
        "Responde por correo a tus contactos y manda novedades a quien aceptó recibirlas",
      ] },
      { titulo: "Tu equipo", items: [
        "Hasta 6 personas, cada una con su acceso y rol (encargado o equipo) y 300 productos",
        "Campos y tablas a tu medida sin tope semanal; enciendes o apagas cada función",
      ] },
      { titulo: "Con nosotros", items: ["Lo implementamos contigo durante tu prueba: tú te enfocas en tu negocio"] },
    ],
    proximamente: [
      { id: "wa_propio", bloque: "Atiende", texto: "Tu propio número de WhatsApp: el asistente contesta a tus clientes con tus productos y precios, y tú tomas la conversación o les llamas desde el tablero" },
      { id: "redes", bloque: "Atiende", texto: "Publica en Facebook, Instagram y Threads desde el tablero o mandando la foto por WhatsApp (20 al mes)" },
      { id: "telefono", bloque: "Atiende", texto: "Llama por teléfono a tus clientes desde su ficha con tu propio número de Twilio; la llamada queda registrada" },
    ],
    soporte: "Soporte 24/7",
    personas: "Hasta 6 personas",
    conEquipo: true,
  },
  {
    id: "promax", nombre: "Pro Max", para: "Tu negocio consiguiendo clientes",
    resumen: ["Todo lo de Pro, hasta 20 personas", "Qué sienten y piden tus clientes, y si conviene lanzar algo nuevo", "Reporte de anuncios, artículos para Google y automatizaciones"],
    bloques: [
      { titulo: "Mide", items: [
        "Opinión de clientes: sube tus chats o llamadas transcritas y ve quién quedó contento o molesto, qué los frena y a quién escribirle",
        "Estudio de lanzamiento: antes de sacar un producto nuevo ves cuántos clientes ya te lo pidieron, quién lo vende en México y a cuánto (con la fuente), cómo contestarían y cuánto te deja",
        "Simula cómo contestarían personas hechas a partir de tus propios clientes antes de anunciarles algo nuevo",
        "Reporte de tus anuncios de Google y Meta: gasto, clics y, si los hay, resultados y costo por resultado, en tu WhatsApp, tablero, Excel y PDF",
      ] },
      { titulo: "Aparece", items: [
        "Artículos para buscadores escritos con la información de tu negocio, publicados solo con tu aprobación",
      ] },
      { titulo: "Se maneja solo", items: [
        "Automatizaciones: «cada lunes mándame qué pedir» o «avísame cuando alguien me pague», con tu confirmación",
      ] },
      { titulo: "Tu equipo", items: [
        "Hasta 20 personas con su propio acceso y 1,000 productos: todo tu equipo registra desde su WhatsApp",
        "Lo implementamos contigo durante tu prueba: tú te enfocas en tu negocio",
      ] },
    ],
    proximamente: [
      { id: "anuncios_crear", bloque: "Aparece", texto: "Lanza anuncios en Facebook e Instagram mandando la foto con «anúnciala»: ves el máximo a gastar y respondes ANUNCIAR (el gasto en Meta lo pagas con tu tarjeta)" },
      { id: "redes_mas", bloque: "Aparece", texto: "60 publicaciones al mes y más redes: YouTube, TikTok, X, LinkedIn y Pinterest" },
      { id: "clientes_anuncio", bloque: "Mide", texto: "Cuántos clientes te trae cada anuncio: del clic a tu WhatsApp y a la venta" },
      { id: "wa_propio", bloque: "Mide", texto: "Opinión de clientes automática: cada noche lee el WhatsApp de tu negocio y las llamadas que decidas transcribir" },
      { id: "voz_sitio", bloque: "Aparece", texto: "Asistente de voz para tu sitio: tus clientes le hablan y responde con la información de tu negocio" },
    ],
    soporte: "Soporte 24/7",
    personas: "Hasta 20 personas",
    conEquipo: true,
  },
];

export const PLANES: PlanInfo[] = BASE.map((p) => ({ ...p, incluye: [...(p.id === "basica" ? [] : [`Todo lo de ${p.id === "pro" ? "Básica" : "Pro"}`]), ...p.bloques.flatMap((b) => b.items)] }));

/** Tabla comparativa de /asistente/planes. Una fila con `depende` sale como «pronto» hasta que esa función se enciende; null = no incluye. */
export type Celda = "si" | "pronto" | null;
export interface FilaComparativa { grupo: string; funcion: string; depende: FuncionId | null; incluye: Record<PlanId, boolean> }
const NIVEL: Record<PlanId, number> = { basica: 0, pro: 1, promax: 2 };
const fila = (grupo: string, funcion: string, desde: PlanId, depende: FuncionId | null = null): FilaComparativa =>
  ({ grupo, funcion, depende, incluye: { basica: NIVEL[desde] <= 0, pro: NIVEL[desde] <= 1, promax: true } });
export const COMPARATIVA: FilaComparativa[] = [
  fila("Vende", "Registro por WhatsApp, audio y foto", "basica"),
  fila("Vende", "Caja: ticket, descuentos, código de barras y corte", "basica"),
  fila("Vende", "Apartados con anticipo", "basica"),
  fila("Vende", "Cobro con QR de Mercado Pago", "basica", "cobro_mp"),
  fila("Vende", "Facturas automáticas (CFDI)", "basica", "factura"),
  fila("Controla", "Inventario, faltantes, fiado y recordatorios", "basica"),
  fila("Controla", "Márgenes y qué pedir a qué proveedor", "pro"),
  fila("Controla", "Clientes y proveedores", "pro"),
  fila("Atiende", "Leads de tu página web", "pro"),
  fila("Atiende", "Correos a tus contactos", "pro"),
  fila("Atiende", "Tu propio WhatsApp con llamadas", "pro", "wa_propio"),
  fila("Atiende", "Publicaciones en Facebook, Instagram y Threads", "pro", "redes"),
  fila("Atiende", "Llamadas por teléfono desde la ficha", "pro", "telefono"),
  fila("Entiende", "Opinión de clientes: chats y llamadas que subes", "promax"),
  fila("Entiende", "Estudio de lanzamiento: tus mensajes, el mercado y tu ganancia", "promax"),
  fila("Entiende", "Simulación con tus propios clientes", "promax"),
  fila("Entiende", "Lectura diaria del WhatsApp de tu negocio", "promax", "wa_propio"),
  fila("Atrae", "Reporte de anuncios de Google y Meta", "promax"),
  fila("Atrae", "Artículos para buscadores", "promax"),
  fila("Atrae", "Automatizaciones", "promax"),
  fila("Atrae", "Lanzar anuncios desde WhatsApp", "promax", "anuncios_crear"),
  fila("Atrae", "YouTube, TikTok, X, LinkedIn y Pinterest", "promax", "redes_mas"),
  fila("Atrae", "Cuántos clientes te trae cada anuncio", "promax", "clientes_anuncio"),
  fila("Atrae", "Asistente de voz en tu sitio", "promax", "voz_sitio"),
];
export const celda = (f: FilaComparativa, plan: PlanId, listas: ReadonlySet<FuncionId>): Celda =>
  !f.incluye[plan] ? null : f.depende && !listas.has(f.depende) ? "pronto" : "si";

/** Bloques de un plan con lo ya encendido en su lugar, y aparte lo que falta. Sirve en español y en inglés. */
export function conFunciones(p: { bloques: BloquePlan[]; proximamente: Pendiente[] }, listas: ReadonlySet<FuncionId>): { bloques: BloquePlan[]; pronto: string[] } {
  const on = p.proximamente.filter((x) => listas.has(x.id));
  return {
    bloques: p.bloques.map((b) => ({ ...b, items: [...b.items, ...on.filter((x) => x.bloque === b.titulo).map((x) => x.texto)] })),
    pronto: p.proximamente.filter((x) => !listas.has(x.id)).map((x) => x.texto),
  };
}

export const planPorId = (id: string | null | undefined): PlanInfo | undefined => PLANES.find((p) => p.id === id);
export const esPlanId = (v: unknown): v is PlanId => v === "basica" || v === "pro" || v === "promax";

export const mxn = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);

export const REGLAS = [
  "La prueba dura 5 días y llega hasta 50 movimientos. Si registras tu pago (tarjeta o Link, PayPal o Mercado Pago), no se cobra nada hoy y la prueba no tiene tope de movimientos.",
  "Cancelas cuando quieras escribiendo CANCELAR MEMBRESÍA al asistente, y sigues con tu plan hasta donde ya pagaste. Sin llamadas ni permanencia.",
  "Pagas o cambias de plan tú mismo: escríbele PAGAR a tu asistente. Si subes de plan, lo que ya habías pagado se te cuenta como días del plan nuevo.",
  "Lo que registraste se conserva si cancelas, y puedes reactivar tu prueba una vez escribiendo REACTIVAR.",
  "Precios en pesos mexicanos al mes, IVA incluido.",
  "Los precios de promoción valen para registros dentro de sus fechas. Si entras con un precio de promoción, lo conservas mientras sigas activo.",
  "Los tres planes los empiezas tú mismo. En Pro y Pro Max, si quieres, los configuramos contigo durante tu prueba. Si registras tu pago, el primer cobro sale al terminar los 5 días; si empiezas sin tarjeta, pagas cuando decidas quedarte.",
  "Lo marcado como «llega pronto» todavía no está disponible: te avisamos cuando lo esté.",
];
