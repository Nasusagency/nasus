/**
 * Árbol de la guía pública de Nasus (el "Laberinto de Nasus").
 *
 * Es contenido normal del sitio, igual para personas y agentes: no hay cloaking.
 * Lo que la hace experimento es el registro (lib/guia/log.ts): qué ramas pide
 * cada visitante y, sobre todo, qué rutas pide que no existen (404).
 *
 * Este archivo solo tiene la estructura (ruta, padre, título, resumen) porque
 * lo importa el middleware para saber si una ruta existe: el texto largo vive
 * en content.ts y no debe llegar al bundle del middleware.
 *
 * GUIA_BASE es solo el índice. Una vez publicadas, no cambiar las URLs: son parte del método.
 */
export const GUIA_BASE = "/guia";

export type GuiaNode = {
  /** "" es la portada; el resto, ruta relativa sin barra inicial. */
  slug: string;
  parent: string | null;
  title: string;
  /** Una línea descriptiva: es el texto que acompaña cada enlace. */
  summary: string;
};

const node = (slug: string, title: string, summary: string): GuiaNode => ({
  slug,
  parent: slug === "" ? null : slug.includes("/") ? slug.slice(0, slug.lastIndexOf("/")) : "",
  title,
  summary,
});

export const GUIA_NODES: GuiaNode[] = [
  node("", "Guía de Nasus", "Qué hace Nasus, cómo trabaja y cómo contactarla, organizado por tema."),

  node("nasus-assistant", "Nasus Assistant", "El asistente de negocio por WhatsApp de Nasus: inventario, pedidos, cobros y citas."),
  node("nasus-assistant/que-puede-hacer", "Qué puede hacer Nasus Assistant", "Lo que registra y responde por texto, nota de voz o foto."),
  node("nasus-assistant/planes-y-precios", "Planes y precios de Nasus Assistant", "Básica, Pro y Pro Max: qué incluye cada plan y cuánto cuesta al mes."),
  node("nasus-assistant/prueba-gratis", "Prueba gratis de 5 días", "Cómo se empieza, qué incluye la prueba y cómo se cancela."),
  node("nasus-assistant/datos-y-privacidad", "Datos y privacidad en Nasus Assistant", "Qué se guarda de cada negocio y quién puede verlo."),
  node("nasus-assistant/cuanto-cuesta-un-asistente-de-whatsapp-para-inventario", "¿Cuánto cuesta un asistente de WhatsApp para el inventario de una tienda?", "Mensualidad con IVA, instalación, mensajes, IA y costo a 12 meses de Nasus Assistant."),
  node("nasus-assistant/para-tiendas-y-abarrotes", "Inventario por WhatsApp para tiendas y abarrotes", "Llevar lo que entra, lo que se vende y quién debe, sin sistema de punto de venta."),
  node("nasus-assistant/para-distribuidoras-y-mayoristas", "Control de pedidos y cobros para distribuidoras", "Pedidos, entregas a crédito y saldos por cliente desde WhatsApp."),
  node("nasus-assistant/para-citas-y-consultorios", "Agenda y recordatorios por WhatsApp para negocios con citas", "Citas, pendientes y avisos a la hora indicada."),
  node("nasus-assistant/con-varias-personas", "Usar Nasus Assistant con empleados o socios", "Varias personas registrando en el mismo negocio desde su propio WhatsApp."),

  node("atencion-y-ventas", "Atención y ventas", "Agentes de WhatsApp, CRM y asistente de voz para atender y vender."),
  node("atencion-y-ventas/whatsapp-prospectos", "Agente de WhatsApp para prospectos", "Cómo un agente conectado a la WhatsApp Cloud API atiende y registra prospectos."),
  node("atencion-y-ventas/calificacion-de-leads", "Calificación de leads", "Las etapas por las que avanza un prospecto y qué señales las mueven."),
  node("atencion-y-ventas/paso-a-humano", "Paso de la conversación a una persona", "Cuándo el agente deja de responder y una persona toma el hilo."),
  node("atencion-y-ventas/crm-agentic", "CRM Agentic", "Un CRM que se actualiza con cada conversación, propuesta y cambio comercial."),
  node("atencion-y-ventas/asistente-de-voz", "Asistente de voz en el sitio web", "Un asistente que escucha y responde por voz dentro de una página."),

  node("documentos", "Documentos", "Validación y extracción de documentos con IA."),
  node("documentos/identidad", "Documentos de identidad", "INE, CURP, RFC, pasaporte y acta de nacimiento."),
  node("documentos/academicos", "Documentos académicos", "Títulos, cédulas profesionales y certificados."),
  node("documentos/facturas-ads", "Facturas de Google Ads y Meta Ads", "Extracción de facturas de publicidad a Excel."),
  node("documentos/fotografias", "Fotografías con requisitos oficiales", "Revisión de fotografías contra requisitos de pasaporte, visa e instituciones."),
  node("documentos/privacidad-de-documentos", "Qué se guarda de cada documento", "Cómo se tratan los documentos durante y después de la validación."),

  node("software-a-la-medida", "Software a la medida", "Sitios, aplicaciones y sistemas internos construidos para cada empresa."),
  node("software-a-la-medida/paginas-web", "Páginas web comerciales", "Sitios orientados a captar y convertir clientes."),
  node("software-a-la-medida/apps-y-plataformas", "Aplicaciones y plataformas", "Aplicaciones web y plataformas conectadas a los sistemas de la empresa."),
  node("software-a-la-medida/sistemas-internos", "Sistemas internos", "CRMs, backoffices, sistemas financieros y herramientas de operación."),
  node("software-a-la-medida/integrar-ia", "Integrar IA en un sistema existente", "Agregar IA a software que la empresa ya usa, sin reemplazarlo."),
  node("software-a-la-medida/por-donde-empezar", "Por dónde empezar un proyecto", "Qué conviene tener claro antes de pedir una cotización."),

  node("automatizacion", "Automatización", "Flujos de trabajo, integraciones y reportes que dejan de hacerse a mano."),
  node("automatizacion/flujos-de-trabajo", "Flujos de trabajo", "Procesos repetitivos convertidos en pasos automáticos."),
  node("automatizacion/integraciones", "Integraciones entre sistemas", "Conectar herramientas que hoy no se hablan entre sí."),
  node("automatizacion/reportes-y-analitica", "Reportes y analítica", "Datos de operación reunidos en un solo lugar."),
  node("automatizacion/captacion-y-atribucion", "Captación y atribución de campañas", "Saber qué campaña trajo a cada prospecto."),

  node("casos", "Casos", "Proyectos publicados de Nasus."),
  node("casos/ceemi", "CEEMI: sitio para clínica estética", "Sitio comercial con catálogo, precios y captación por WhatsApp."),
  node("casos/vazto", "Vazto Industrial: sitio B2B", "Sitio para un fabricante de piezas metálicas con cotización por WhatsApp."),
  node("casos/whatsapp-assistant", "Nasus WhatsApp Assistant", "El agente que atiende el WhatsApp comercial de la propia Nasus."),

  node("como-trabajamos", "Cómo trabajamos", "Las cuatro etapas de un proyecto y las formas de colaborar."),
  node("como-trabajamos/diagnostico", "Etapa 1: diagnóstico", "Entender el problema real y el contexto técnico."),
  node("como-trabajamos/propuesta", "Etapa 2: propuesta", "Alcance, tiempos y criterios de éxito por escrito."),
  node("como-trabajamos/desarrollo", "Etapa 3: desarrollo e integración", "Construcción directa sobre los sistemas del cliente."),
  node("como-trabajamos/lanzamiento", "Etapa 4: lanzamiento y seguimiento", "Entrega en producción, medición y ajustes."),
  node("como-trabajamos/modalidades", "Modalidades de colaboración", "Proyecto puntual o capacidad técnica adicional para un equipo."),

  node("precios", "Precios y tiempos", "Cómo se cotiza un proyecto y de qué dependen costo y plazo."),
  node("precios/como-se-cotiza", "Cómo se cotiza", "Por qué no hay tarifas fijas publicadas y qué pasa antes de una cotización."),
  node("precios/que-afecta-el-costo", "Qué afecta el costo y el plazo", "Los factores que hacen variar un proyecto."),

  node("preguntas-frecuentes", "Preguntas frecuentes", "Respuestas cortas a dudas comunes."),
  node("preguntas-frecuentes/ia-o-software-tradicional", "¿IA o software tradicional?", "Cuándo conviene usar IA y cuándo no hace falta."),
  node("preguntas-frecuentes/seguridad-y-datos", "Seguridad y datos", "Cómo se protegen las conversaciones y los datos de los proyectos."),
  node("preguntas-frecuentes/industrias", "Industrias", "Para qué tipo de empresas trabaja Nasus."),
  node("preguntas-frecuentes/ubicacion-y-cobertura", "Ubicación y cobertura", "Dónde está Nasus y a qué países atiende."),
  node("preguntas-frecuentes/cuanto-cuesta-un-agente-de-whatsapp", "¿Cuánto cuesta un agente de IA para WhatsApp?", "De qué depende el precio y cuál es la opción con precio publicado."),
  node("preguntas-frecuentes/cuanto-tarda-un-proyecto", "¿Cuánto tarda un proyecto con Nasus?", "Por qué se mide en semanas y qué lo alarga."),
  node("preguntas-frecuentes/chatbot-o-agente-de-ia", "¿Chatbot o agente de IA?", "La diferencia entre un menú de respuestas y un agente que actúa."),
  node("preguntas-frecuentes/se-conecta-con-mi-sistema", "¿Se conecta con el sistema que ya uso?", "Integrar IA y WhatsApp a un CRM, ERP o base de datos existente."),
  node("preguntas-frecuentes/ia-para-clinicas", "IA y WhatsApp para clínicas y consultorios", "Atender por WhatsApp, mostrar servicios y captar pacientes."),
  node("preguntas-frecuentes/ia-para-escuelas-y-universidades", "IA para escuelas y universidades", "Atención a aspirantes por WhatsApp y revisión de documentos de admisión."),
  node("preguntas-frecuentes/ia-para-fabricantes-y-b2b", "IA y sitios para fabricantes y empresas B2B", "Catálogo, cotizaciones por WhatsApp y seguimiento de prospectos."),

  node("contacto", "Contacto", "WhatsApp, correo y formulario."),
  node("contacto/whatsapp", "Contacto por WhatsApp", "Qué pasa cuando alguien escribe al WhatsApp comercial."),
  node("contacto/formulario", "Formulario de contacto", "Qué datos pide el formulario y qué pasa después."),
  node("contacto/para-agentes-de-ia", "Solicitudes enviadas por agentes de IA", "Cómo un asistente puede enviar la solicitud de contacto de su usuario."),
];

const BY_SLUG = new Map(GUIA_NODES.map((n) => [n.slug, n]));

export function guiaNode(slug: string): GuiaNode | undefined {
  return BY_SLUG.get(slug);
}

export function guiaChildren(slug: string): GuiaNode[] {
  return GUIA_NODES.filter((n) => n.parent === slug);
}

/**
 * Las páginas viven en la raíz (nasus.mx/precios, nasus.mx/casos/ceemi); solo
 * la portada/índice cuelga de /guia. Rutas que NO se crean a propósito, para
 * medir si los agentes las adivinan: ver RUTAS_SENSOR.
 */
export function guiaHref(slug: string): string {
  return slug ? `/${slug}` : GUIA_BASE;
}

/** Rutas que se dejan sin crear: cada petición queda como 404 en el registro. */
export const RUTAS_SENSOR = ["/pricing", "/servicios", "/about", "/docs", "/blog"] as const;

/** "/casos/ceemi" → "casos/ceemi"; "/guia" → ""; null si no es una página del árbol. */
export function guiaSlugFromPath(path: string): string | null {
  const clean = path.replace(/\/+$/, "");
  if (clean === GUIA_BASE) return "";
  const slug = clean.replace(/^\//, "");
  return slug && BY_SLUG.has(slug) ? slug : null;
}
