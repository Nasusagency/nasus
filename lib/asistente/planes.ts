/**
 * Planes de Nasus Assistant: única fuente para la pantalla de registro, la página de detalle y los mensajes.
 * Precios en MXN al mes, IVA incluido. Los tres planes se pueden pagar en línea (Mercado Pago, PayPal o Stripe); Pro y Pro Max además se configuran con el equipo,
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

export interface BloquePlan { titulo: string; items: string[] }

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
  /** Lo que viene en el plan y todavía no está listo. Se muestra aparte, como «Llega pronto»; nunca en el correo. */
  proximamente: string[];
  soporte: string;
  personas: string;
  /** true: lo configura el equipo contigo (no hay cobro automático). */
  conEquipo: boolean;
}

/**
 * Regla: `bloques` y `resumen` solo dicen lo que hoy hace el sistema EN PRODUCCIÓN (módulos en `modulos.ts`
 * y su bandera encendida). Lo construido pero apagado (espera revisión de Meta o llaves) va en `proximamente`
 * hasta que se encienda: tu WhatsApp (ASISTENTE_WA_PROPIO), redes (ASISTENTE_REDES), lanzar anuncios
 * (ASISTENTE_ANUNCIOS_CREAR), cobro con Mercado Pago (ASISTENTE_MP_COBROS) y factura (ASISTENTE_FACTURAS).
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
      "Cobra con QR de Mercado Pago en tu propia cuenta: la venta se registra sola al pagar",
      "Factura la venta desde la caja con tu cuenta de Facturama",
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
      "Tu propio número de WhatsApp: el asistente contesta a tus clientes con tus productos y precios, y tú tomas la conversación o les llamas desde el tablero",
      "Publica en Facebook, Instagram y Threads desde el tablero o mandando la foto por WhatsApp (20 al mes)",
    ],
    soporte: "Soporte 24/7",
    personas: "Hasta 6 personas",
    conEquipo: true,
  },
  {
    id: "promax", nombre: "Pro Max", para: "Tu negocio consiguiendo clientes",
    resumen: ["Todo lo de Pro, hasta 20 personas", "Reporte de tus anuncios de Google y Meta", "Artículos para Google y automatizaciones"],
    bloques: [
      { titulo: "Mide", items: [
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
      "Lanza anuncios en Facebook e Instagram mandando la foto con «anúnciala»: ves el máximo a gastar y respondes ANUNCIAR (el gasto en Meta lo pagas con tu tarjeta)",
      "60 publicaciones al mes y más redes: YouTube, TikTok, X, LinkedIn y Pinterest",
      "Cuántos clientes te trae cada anuncio: del clic a tu WhatsApp y a la venta",
      "Asistente de voz para tu sitio: tus clientes le hablan y responde con la información de tu negocio",
    ],
    soporte: "Soporte 24/7",
    personas: "Hasta 20 personas",
    conEquipo: true,
  },
];

export const PLANES: PlanInfo[] = BASE.map((p) => ({ ...p, incluye: [...(p.id === "basica" ? [] : [`Todo lo de ${p.id === "pro" ? "Básica" : "Pro"}`]), ...p.bloques.flatMap((b) => b.items)] }));

/** Tabla comparativa de /asistente/planes. ✓ = funciona hoy; «pronto» = construido y por encender; null = no incluye. */
export type Celda = "si" | "pronto" | null;
export interface FilaComparativa { grupo: string; funcion: string; celdas: Record<PlanId, Celda> }
const fila = (grupo: string, funcion: string, basica: Celda, pro: Celda, promax: Celda): FilaComparativa => ({ grupo, funcion, celdas: { basica, pro, promax } });
export const COMPARATIVA: FilaComparativa[] = [
  fila("Vende", "Registro por WhatsApp, audio y foto", "si", "si", "si"),
  fila("Vende", "Caja: ticket, descuentos, código de barras y corte", "si", "si", "si"),
  fila("Vende", "Apartados con anticipo", "si", "si", "si"),
  fila("Vende", "Cobro con QR de Mercado Pago", "pronto", "pronto", "pronto"),
  fila("Vende", "Factura desde la venta", "pronto", "pronto", "pronto"),
  fila("Controla", "Inventario, faltantes, fiado y recordatorios", "si", "si", "si"),
  fila("Controla", "Márgenes y qué pedir a qué proveedor", null, "si", "si"),
  fila("Controla", "Clientes y proveedores", null, "si", "si"),
  fila("Atiende", "Leads de tu página web", null, "si", "si"),
  fila("Atiende", "Correos a tus contactos", null, "si", "si"),
  fila("Atiende", "Tu propio WhatsApp con llamadas", null, "pronto", "pronto"),
  fila("Atiende", "Publicaciones en redes", null, "pronto", "pronto"),
  fila("Atrae", "Reporte de anuncios de Google y Meta", null, null, "si"),
  fila("Atrae", "Artículos para buscadores", null, null, "si"),
  fila("Atrae", "Automatizaciones", null, null, "si"),
  fila("Atrae", "Lanzar anuncios desde WhatsApp", null, null, "pronto"),
];

export const planPorId = (id: string | null | undefined): PlanInfo | undefined => PLANES.find((p) => p.id === id);
export const esPlanId = (v: unknown): v is PlanId => v === "basica" || v === "pro" || v === "promax";

export const mxn = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);

export const REGLAS = [
  "La prueba dura 5 días y llega hasta 50 movimientos. Si registras tu pago (tarjeta con Mercado Pago o Stripe, PayPal o Link), no se cobra nada hoy y la prueba no tiene tope de movimientos.",
  "Cancelas cuando quieras escribiendo CANCELAR MEMBRESÍA al asistente. Sin llamadas ni permanencia.",
  "Lo que registraste se conserva si cancelas, y puedes reactivar tu prueba una vez escribiendo REACTIVAR.",
  "Precios en pesos mexicanos al mes, IVA incluido.",
  "Los precios de promoción valen para registros dentro de sus fechas. Si entras con un precio de promoción, lo conservas mientras sigas activo.",
  "Pro y Pro Max se configuran contigo: te contactamos durante tu prueba y se cobran una vez que quedan listos.",
  "Lo marcado como «llega pronto» todavía no está disponible: te avisamos cuando lo esté.",
];
