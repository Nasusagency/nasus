/**
 * Planes de Nasus Assistant: única fuente para la pantalla de registro, la página de detalle y los mensajes.
 * Precios en MXN al mes, IVA incluido. Básica se autoatiende (tarjeta); Pro y Pro Max se configuran con el equipo,
 * por eso no cobran solos: se contacta a la persona durante su prueba.
 */
export type PlanId = "basica" | "pro" | "promax";

export const PRECIO_BASICA_DEFAULT = 280;
export const PRECIO_PRO = 2490;
export const PRECIO_PROMAX = 5900;
export const DETALLE_PLANES_PATH = "/asistente/planes";

export interface PlanInfo {
  id: PlanId;
  nombre: string;
  para: string;
  /** Resumen de 3 líneas para la pantalla de elección. */
  resumen: string[];
  /** Todo lo que incluye, para la página de detalle. */
  incluye: string[];
  soporte: string;
  personas: string;
  /** true: lo configura el equipo contigo (no hay cobro automático). */
  conEquipo: boolean;
}

export const PLANES: PlanInfo[] = [
  {
    id: "basica", nombre: "Básica", para: "Tu negocio, hoy: sin complicarte",
    resumen: ["Entradas, salidas y cobros por WhatsApp", "Inventario y quién te debe", "Excel cuando lo quieras"],
    incluye: [
      "Registras entradas, salidas, ventas y cobros escribiendo como hablas",
      "Inventario al momento y «quién me debe»",
      "Resumen del día y descarga en Excel",
      "Deshacer lo último con una palabra",
      "Tú y una persona más",
      "Hasta 100 productos",
      "Recordatorios: «recuérdame cobrarle a Don Juan el viernes» y te avisa por WhatsApp",
    ],
    soporte: "Asistente 24/7 y ayuda por WhatsApp en horario laboral",
    personas: "2 personas",
    conEquipo: false,
  },
  {
    id: "pro", nombre: "Pro", para: "Empresa mediana: tu operación en un solo lugar",
    resumen: ["Todo lo de Básica", "Prospectos, fichas de cliente y pedidos", "Hasta 6 personas y soporte 24/7"],
    incluye: [
      "Todo lo de Básica",
      "CRM: los prospectos que te escriben y la ficha de cada cliente",
      "Pedidos por WhatsApp con seguimiento",
      "Hasta 6 personas con su propio acceso",
      "Inventario en su propio apartado: entradas, salidas y existencias",
      "Seguimiento de nuestro equipo: nosotros implementamos para que tú te enfoques en tu negocio",
    ],
    soporte: "Soporte 24/7",
    personas: "Hasta 6 personas",
    conEquipo: true,
  },
  {
    id: "promax", nombre: "Pro Max", para: "Empresa mediana que quiere vender también",
    resumen: ["Todo lo de Pro", "Cotizador, llamadas, correos y reportes de anuncios", "Sin límite de personas y soporte 24/7"],
    incluye: [
      "Todo lo de Pro",
      "Cotizador con IA que redacta tus propuestas",
      "Llamadas y reuniones registradas y resumidas",
      "Correos automáticos a tus clientes (con su permiso)",
      "Reporte de anuncios de Meta y Google hasta el cliente nuevo",
      "Conexión con los sistemas que ya usas",
      "Sin límite de personas en WhatsApp",
      "Seguimiento de nuestro equipo: nosotros implementamos para que tú te enfoques en tu negocio",
    ],
    soporte: "Soporte 24/7",
    personas: "Sin límite en WhatsApp",
    conEquipo: true,
  },
];

export const planPorId = (id: string | null | undefined): PlanInfo | undefined => PLANES.find((p) => p.id === id);
export const esPlanId = (v: unknown): v is PlanId => v === "basica" || v === "pro" || v === "promax";

export const mxn = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);

export const REGLAS = [
  "La prueba dura 5 días y llega hasta 50 movimientos. Si agregas tarjeta, no se cobra nada hoy y la prueba no tiene tope de movimientos.",
  "Cancelas cuando quieras escribiendo CANCELAR MEMBRESÍA al asistente. Sin llamadas ni permanencia.",
  "Lo que registraste se conserva si cancelas, y puedes reactivar tu prueba una vez escribiendo REACTIVAR.",
  "Precios en pesos mexicanos al mes, IVA incluido.",
  "Pro y Pro Max se configuran contigo: te contactamos durante tu prueba y se cobran una vez que quedan listos.",
];
