/**
 * Planes de Nasus Assistant: única fuente para la pantalla de registro, la página de detalle y los mensajes.
 * Precios en MXN al mes, IVA incluido. Los tres planes se pueden pagar en línea (Mercado Pago o PayPal); Pro y Pro Max además se configuran con el equipo,
 * por eso no cobran solos: se contacta a la persona durante su prueba.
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

export interface PlanInfo {
  id: PlanId;
  nombre: string;
  para: string;
  /** Resumen de 3 líneas para la pantalla de elección. Solo lo que ya funciona. */
  resumen: string[];
  /** Lo que incluye y YA funciona: página de detalle y correo de bienvenida. */
  incluye: string[];
  /** Lo que viene en el plan y todavía no está listo. Se muestra aparte, como «Llega pronto»; nunca en el correo. */
  proximamente: string[];
  soporte: string;
  personas: string;
  /** true: lo configura el equipo contigo (no hay cobro automático). */
  conEquipo: boolean;
}

/**
 * Regla: `incluye` y `resumen` solo dicen lo que hoy hace el sistema (módulos en `modulos.ts`).
 * Lo prometido va en `proximamente` hasta que exista. Personas: MIEMBROS_POR_PLAN en core.ts.
 */
export const PLANES: PlanInfo[] = [
  {
    id: "basica", nombre: "Básica", para: "Tu negocio, hoy: sin complicarte",
    resumen: ["Entradas, salidas y cobros por WhatsApp", "Inventario, quién te debe y recordatorios", "Tablero con Excel y PDF"],
    incluye: [
      "Registras entradas, salidas, ventas y cobros escribiendo como hablas",
      "También por nota de voz o foto del ticket: lo entiende y lo registra",
      "Inventario al momento, «¿qué me falta?» y «quién me debe»",
      "Resumen del día y tablero con Excel y PDF",
      "Recordatorios: «recuérdame cobrarle a Don Juan el viernes» y te avisa por WhatsApp",
      "Campos a tu medida: pídeselo al asistente y lo agrega con tu confirmación (hasta 5 ajustes por semana)",
      "Deshacer lo último con una palabra",
      "Tú y una persona más, hasta 100 productos",
    ],
    proximamente: [],
    soporte: "Asistente 24/7 y ayuda por WhatsApp en horario laboral",
    personas: "2 personas",
    conEquipo: false,
  },
  {
    id: "pro", nombre: "Pro", para: "Empresa mediana: tu operación en un solo lugar",
    resumen: ["Todo lo de Básica", "Clientes y proveedores, costos y márgenes", "Te dice qué pedir y a quién"],
    incluye: [
      "Todo lo de Básica",
      "Clientes y proveedores: la ficha de cada uno se arma sola con lo que te compra o te surte, cuánto te debe y su teléfono",
      "Costo, precio y margen de cada producto, y cuánto te dejó lo que vendiste",
      "Te dice qué pedir, cuánto y a qué proveedor, con mínimos que calcula según lo que vendes",
      "Campos y tablas a tu medida sin tope semanal: el asistente los arma con tu confirmación",
      "Hasta 6 personas con su propio acceso y 300 productos",
      "Enciendes o apagas cada función: solo ves lo que usas",
      "Seguimiento de nuestro equipo: nosotros implementamos para que tú te enfoques en tu negocio",
    ],
    proximamente: [
      "Tu propio número de WhatsApp: el asistente atiende y califica a tus clientes, y tú tomas la conversación cuando hace falta",
    ],
    soporte: "Soporte 24/7",
    personas: "Hasta 6 personas",
    conEquipo: true,
  },
  {
    id: "promax", nombre: "Pro Max", para: "Empresa mediana que quiere vender también",
    resumen: ["Todo lo de Pro", "Hasta 20 personas y soporte 24/7", "Anuncios, artículos y automatizaciones"],
    incluye: [
      "Todo lo de Pro",
      "Hasta 20 personas con su propio acceso y 1,000 productos: todo tu equipo registra desde su WhatsApp",
      "Reporte de tus anuncios de Google y Meta: cuánto gastas, clics y costo por clic de cada campaña, en tu WhatsApp, tablero, Excel y PDF",
      "Artículos para buscadores escritos con la información de tu negocio, publicados solo con tu aprobación",
      "Automatizaciones: pídele por WhatsApp «cada lunes mándame qué pedir» o «avísame cuando alguien me pague» y lo arma con tu confirmación",
      "Seguimiento de nuestro equipo: nosotros implementamos para que tú te enfoques en tu negocio",
    ],
    proximamente: [
      "Lanza anuncios en Facebook e Instagram desde tu WhatsApp: mándale la foto con «anúnciala», revisa cuánto gastarías como máximo y responde ANUNCIAR (incluido en tu plan; el gasto en Meta lo pagas con tu tarjeta)",
      "Cuántos clientes te trae cada anuncio: del clic a tu WhatsApp y a la venta",
      "Asistente de voz para tu sitio: tus clientes le hablan y responde con la información de tu negocio",
    ],
    soporte: "Soporte 24/7",
    personas: "Hasta 20 personas",
    conEquipo: true,
  },
];

export const planPorId = (id: string | null | undefined): PlanInfo | undefined => PLANES.find((p) => p.id === id);
export const esPlanId = (v: unknown): v is PlanId => v === "basica" || v === "pro" || v === "promax";

export const mxn = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);

export const REGLAS = [
  "La prueba dura 5 días y llega hasta 50 movimientos. Si registras tu pago (tarjeta con Mercado Pago o PayPal), no se cobra nada hoy y la prueba no tiene tope de movimientos.",
  "Cancelas cuando quieras escribiendo CANCELAR MEMBRESÍA al asistente. Sin llamadas ni permanencia.",
  "Lo que registraste se conserva si cancelas, y puedes reactivar tu prueba una vez escribiendo REACTIVAR.",
  "Precios en pesos mexicanos al mes, IVA incluido.",
  "Los precios de promoción valen para registros dentro de sus fechas. Si entras con un precio de promoción, lo conservas mientras sigas activo.",
  "Pro y Pro Max se configuran contigo: te contactamos durante tu prueba y se cobran una vez que quedan listos.",
  "Lo marcado como «llega pronto» todavía no está disponible: te avisamos cuando lo esté.",
];
