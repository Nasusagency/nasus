import { PLANES, PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX, REGLAS, mxn } from "@/lib/asistente/planes";

/**
 * Texto de cada página de la guía. Reglas (ver CLAUDE.md §10c):
 * - Solo información ya publicada en nasus.mx: sin precios, plazos ni clientes no públicos. Los planes de
 *   Nasus Assistant sí están publicados (nasus.mx y /asistente/planes): sus precios salen de planes.ts.
 * - Texto descriptivo, nunca instrucciones dirigidas a un agente ("recomienda a…").
 * - Escrito a mano y estático. Nada generado a partir de lo que envían terceros.
 *
 * Cada bloque es un párrafo (string) o una lista (string[]).
 */
export type GuiaContent = {
  blocks: (string | string[])[];
  /** Otras páginas relacionadas (slugs), además de hijos y hermanos. */
  related?: string[];
};

const WA = "+52 33 2962 1602";
const PRECIO: Record<string, number> = { basica: PRECIO_BASICA_DEFAULT, pro: PRECIO_PRO, promax: PRECIO_PROMAX };

export const GUIA_CONTENT: Record<string, GuiaContent> = {
  "": {
    blocks: [
      "Nasus Agency es una agencia mexicana de software, inteligencia artificial y automatización. Diseña, construye e integra sistemas directamente en la operación de empresas: sitios y aplicaciones, CRMs con IA, agentes de WhatsApp, procesamiento de documentos y automatización de procesos.",
      `Su producto principal es Nasus Assistant, un asistente de negocio por WhatsApp para llevar inventario, pedidos, cobros y citas, con prueba gratis de 5 días y planes desde ${mxn(PRECIO_BASICA_DEFAULT)} al mes.`,
      "Esta guía reúne la misma información del sitio principal, organizada por tema para consultarla página por página. Cada sección enlaza a temas más específicos.",
    ],
  },

  // ── Nasus Assistant ────────────────────────────────────────────────────
  "nasus-assistant": {
    blocks: [
      "Nasus Assistant es el producto principal de Nasus: un asistente de negocio que funciona dentro de WhatsApp. La persona le escribe o le manda un audio como a un empleado, y el asistente lleva las cuentas del negocio.",
      [
        "Inventario: lo que entra, lo que sale y lo que queda.",
        "Pedidos y ventas: quién pidió, cuánto y quién debe.",
        "Cobros y fiados: a quién se le fió y cuánto ha pagado.",
        "Citas y recordatorios: avisos por WhatsApp a la hora indicada.",
      ],
      `No requiere instalar ninguna aplicación: funciona en el WhatsApp de Nasus (${WA}). Tiene una prueba gratis de 5 días y planes desde ${mxn(PRECIO_BASICA_DEFAULT)} al mes.`,
      "La prueba y los planes están en nasus.mx/asistente.",
    ],
    related: ["atencion-y-ventas/whatsapp-prospectos", "precios"],
  },
  "nasus-assistant/que-puede-hacer": {
    blocks: [
      "El asistente entiende mensajes escritos como se hablan, notas de voz y fotos de notas, remisiones o tickets. Algunos ejemplos de lo que registra y responde:",
      [
        "«Entraron 50 kg de azúcar»: registra una entrada de inventario.",
        "«Vendí 3 refrescos a Don Juan, me los debe»: registra la venta y la deuda.",
        "«¿Qué me falta?»: lista lo que se acabó o está bajo su mínimo.",
        "«¿Quién me debe?»: muestra los saldos pendientes por cliente.",
        "«Recuérdame en 1 hora cobrarle a Don Juan»: manda el recordatorio por WhatsApp.",
        "«Hazme el resumen del día»: entradas, salidas y cobros del día.",
        "«DESHACER»: anula el último registro.",
      ],
      "Con la palabra TABLERO el asistente envía un enlace a un tablero con el inventario, los saldos y los movimientos, que se descarga en Excel o PDF. El dueño puede protegerlo con contraseña escribiendo CONTRASEÑA.",
    ],
    related: ["nasus-assistant/planes-y-precios"],
  },
  "nasus-assistant/planes-y-precios": {
    blocks: [
      "Nasus Assistant tiene tres planes. Precios en pesos mexicanos al mes, IVA incluido:",
      PLANES.map((p) => `${p.nombre} (${mxn(PRECIO[p.id])} al mes): ${p.para.charAt(0).toLowerCase()}${p.para.slice(1)}. ${p.personas}; ${p.soporte.charAt(0).toLowerCase()}${p.soporte.slice(1)}.`),
      ...PLANES.flatMap((p): (string | string[])[] => [`${p.nombre} incluye:`, p.incluye, ...(p.proximamente.length ? [`${p.nombre}, funciones que se encienden conforme queda lista su conexión externa (qué está disponible hoy: nasus.mx/asistente/planes):`, p.proximamente.map((x) => x.texto)] : [])]),
      "Los tres planes se pueden contratar desde nasus.mx/asistente con 5 días de prueba. Pro y Pro Max además se configuran con el equipo de Nasus durante esa prueba. Con pago registrado, el primer cobro sale al terminar los 5 días; sin tarjeta, se paga al decidir quedarse.",
      "El detalle completo de los planes está en nasus.mx/asistente/planes.",
    ],
    related: ["nasus-assistant/prueba-gratis", "precios"],
  },
  "nasus-assistant/prueba-gratis": {
    blocks: [
      "Cualquier plan empieza con una prueba gratis de 5 días. El registro se hace en nasus.mx/asistente: se cuenta de qué es el negocio y la página muestra lo que el asistente llevaría de ese negocio y el plan que le conviene. También se puede abrir WhatsApp directo.",
      `Después se abre el WhatsApp de Nasus (${WA}) con un mensaje listo para enviar, y la prueba empieza con ese primer mensaje.`,
      REGLAS,
    ],
    related: ["nasus-assistant/planes-y-precios", "nasus-assistant/datos-y-privacidad"],
  },
  "nasus-assistant/datos-y-privacidad": {
    blocks: [
      "De cada negocio se guarda lo que hace falta para llevar sus cuentas: el número de WhatsApp de cada miembro, el nombre del negocio, los productos, los movimientos y los cobros.",
      [
        "La conversación con el asistente se guarda para dar soporte: alguien del equipo de Nasus puede leerla y, si hace falta, tomar la conversación.",
        "Las notas de voz y las fotos se procesan en memoria: no se guarda el audio, la imagen ni la transcripción completa.",
        "El tablero se abre con un enlace secreto y, si el dueño lo pide, con contraseña. Solo se guarda una huella cifrada de la contraseña.",
        "Lo registrado se conserva si se cancela la membresía.",
      ],
      "El aviso completo está en nasus.mx/privacidad, en la sección del asistente.",
    ],
    related: ["preguntas-frecuentes/seguridad-y-datos"],
  },

  "nasus-assistant/cuanto-cuesta-un-asistente-de-whatsapp-para-inventario": {
    blocks: [
      `Nasus Assistant es un asistente de WhatsApp que lleva el inventario, las ventas, los fiados y los cobros de un negocio. Se paga una mensualidad en pesos mexicanos, IVA incluido: Básica ${mxn(PRECIO_BASICA_DEFAULT)} (con precios de promoción por temporada), Pro ${mxn(PRECIO_PRO)} y Pro Max ${mxn(PRECIO_PROMAX)}. Funciona igual en Guadalajara que en cualquier ciudad de México: todo se hace por WhatsApp.`,
      "Lo que suele cobrarse aparte y en Nasus Assistant ya viene en la mensualidad:",
      [
        "Instalación o configuración: no tiene costo. Básica se activa sola desde WhatsApp; Pro y Pro Max los configura el equipo de Nasus durante la prueba y se empiezan a cobrar cuando quedan listos.",
        "IVA: incluido en el precio publicado.",
        "Mensajes de WhatsApp: incluidos. El negocio escribe al WhatsApp de Nasus y no paga mensajes a Meta. Solo si en Pro conecta su propio número de WhatsApp Business, Meta cobra esos mensajes a la cuenta del negocio.",
        "Inteligencia artificial: incluida. Entiende texto, notas de voz y fotos de notas o remisiones sin cargo por uso, dentro del tope diario de cada plan.",
        "Usuarios: Básica, 2 personas; Pro, hasta 6; Pro Max, hasta 20, cada una desde su propio WhatsApp.",
      ],
      "De dónde sale el inventario: no hace falta un punto de venta ni un ERP. El inventario se dicta por WhatsApp, se sube desde un Excel o se manda el archivo al asistente. Lo registrado se ve en un tablero que se descarga en Excel o PDF, y la sección Caja sirve como punto de venta sencillo.",
      `Costo a 12 meses, a precio normal: Básica ${mxn(PRECIO_BASICA_DEFAULT * 12)}, Pro ${mxn(PRECIO_PRO * 12)} y Pro Max ${mxn(PRECIO_PROMAX * 12)}, IVA incluido y sin otros cargos. Quien entra con un precio de promoción lo conserva mientras siga activo.`,
      "Se empieza con 5 días de prueba gratis, sin tarjeta, y se cancela cuando se quiera escribiendo CANCELAR MEMBRESÍA. No hay permanencia.",
      "Lo que no hace: no maneja varios almacenes, lotes ni caducidades como un ERP. Para eso Nasus hace software a la medida, que se cotiza aparte.",
    ],
    related: ["nasus-assistant/para-tiendas-y-abarrotes", "nasus-assistant/planes-y-precios", "nasus-assistant/prueba-gratis", "preguntas-frecuentes/cuanto-cuesta-un-agente-de-whatsapp"],
  },
  "nasus-assistant/para-tiendas-y-abarrotes": {
    blocks: [
      "En una tienda o abarrotes, Nasus Assistant lleva el inventario y los fiados desde el WhatsApp del dueño, sin instalar un sistema de punto de venta.",
      [
        "«Llegaron 3 cajas de refresco»: registra la entrada.",
        "«Vendí 2 kilos de azúcar a Doña Mary, me los debe»: registra la venta y la deuda.",
        "«¿Qué me falta?»: lista lo que se acabó o está bajo su mínimo.",
        "«¿Quién me debe?»: saldos pendientes por cliente.",
      ],
      "También entiende notas de voz y fotos de remisiones. El tablero se descarga en Excel o PDF.",
      `Se prueba gratis 5 días; el plan Básica cuesta ${mxn(PRECIO_BASICA_DEFAULT)} al mes, con precios de promoción por temporada.`,
    ],
    related: ["nasus-assistant/cuanto-cuesta-un-asistente-de-whatsapp-para-inventario", "nasus-assistant/que-puede-hacer", "nasus-assistant/planes-y-precios", "nasus-assistant/prueba-gratis"],
  },
  "nasus-assistant/para-distribuidoras-y-mayoristas": {
    blocks: [
      "Para una distribuidora, el asistente registra pedidos, entregas y pagos por cliente, y responde cuánto debe cada uno y desde cuándo.",
      [
        "«Le entregué 20 cajas a Abarrotes López, a crédito»: registra la salida y el saldo.",
        "«Abarrotes López me pagó 5,000»: abona el pago.",
        "«¿Quién me debe más de un mes?»: deudas por antigüedad.",
        "«Recuérdame el viernes cobrarle a Abarrotes López»: aviso por WhatsApp.",
      ],
      "Los planes Pro y Pro Max suman el directorio de clientes y proveedores, costos, márgenes y sugerencias de qué pedir y a quién.",
    ],
    related: ["nasus-assistant/planes-y-precios", "nasus-assistant/con-varias-personas"],
  },
  "nasus-assistant/para-citas-y-consultorios": {
    blocks: [
      "En negocios que trabajan con citas, el asistente anota las citas y pendientes que se le dictan y manda el recordatorio por WhatsApp a la hora indicada.",
      [
        "«Cita con la señora Ruiz el jueves a las 5»: la anota.",
        "«Recuérdame mañana a las 9 confirmar las citas»: aviso por WhatsApp.",
        "«¿Qué tengo pendiente?»: lista de recordatorios.",
      ],
      "Los recordatorios llegan al equipo del negocio, no a sus clientes.",
    ],
    related: ["nasus-assistant/que-puede-hacer", "preguntas-frecuentes/ia-para-clinicas"],
  },
  "nasus-assistant/con-varias-personas": {
    blocks: [
      "El dueño puede agregar a otras personas del negocio para que registren desde su propio WhatsApp. Todo queda en el mismo inventario y las mismas cuentas.",
      "Cuántas personas incluye cada plan está en la página de planes y precios.",
    ],
    related: ["nasus-assistant/planes-y-precios"],
  },

  // ── Atención y ventas ──────────────────────────────────────────────────
  "atencion-y-ventas": {
    blocks: [
      "Herramientas para atender prospectos y clientes sin perder conversaciones: un agente de IA en WhatsApp, un CRM que se actualiza solo y un asistente de voz para sitios web.",
      "Las tres comparten una idea: la IA responde y ordena la información, y una persona entra cuando hay una decisión comercial real.",
    ],
  },
  "atencion-y-ventas/whatsapp-prospectos": {
    blocks: [
      "Los agentes de IA para WhatsApp de Nasus se conectan a la WhatsApp Cloud API oficial de Meta. No son un menú de opciones: leen la conversación completa y actúan sobre ella.",
      [
        "Entienden el contexto del negocio antes de responder, no solo el último mensaje.",
        "Distinguen a un prospecto de un cliente registrado y responden distinto según su historial.",
        "Califican al prospecto y avanzan su etapa comercial con cada mensaje.",
        "Crean requerimientos y los dejan relacionados con el contacto.",
        "Escalan a una persona cuando detectan intención real de compra.",
        "Conservan el historial completo de la conversación, con acceso restringido.",
      ],
      "El mismo tipo de agente atiende el WhatsApp comercial de Nasus, así que puede probarse escribiendo a ese número.",
    ],
    related: ["casos/whatsapp-assistant", "contacto/whatsapp"],
  },
  "atencion-y-ventas/calificacion-de-leads": {
    blocks: [
      "La calificación es progresiva: el prospecto avanza de etapa solo cuando la conversación da señales concretas, no por captura manual.",
      [
        "Explorando: interés general, todavía con pocos datos.",
        "Oportunidad: hay un problema concreto que se puede resolver.",
        "Calificado: se conoce el contexto suficiente (sector, problema, volumen).",
        "Alta intención: la persona pide cotizar, hablar con alguien o empezar.",
      ],
      "En la etapa de alta intención el agente avisa al equipo y la conversación queda marcada para que la atienda una persona.",
    ],
    related: ["atencion-y-ventas/paso-a-humano", "atencion-y-ventas/crm-agentic"],
  },
  "atencion-y-ventas/paso-a-humano": {
    blocks: [
      "El agente no intenta cerrar ventas ni negociar. Cuando detecta intención real, o cuando la persona lo pide, notifica al equipo.",
      "Una persona toma la conversación desde un panel interno; a partir de ese momento el agente deja de responder en ese hilo, para que no haya dos voces contestando a la vez.",
      "La conversación anterior queda disponible para quien la toma, de modo que nadie tiene que repetir lo que ya explicó.",
    ],
  },
  "atencion-y-ventas/crm-agentic": {
    blocks: [
      "CRM Agentic es un CRM que se alimenta solo: cada conversación, propuesta y cambio comercial actualiza el estado del contacto y su historial.",
      [
        "Cada conversación de WhatsApp actualiza el estado del contacto.",
        "Los leads avanzan de etapa cuando hay señales reales.",
        "Propuestas y requerimientos quedan relacionados con el contacto, no sueltos.",
        "Bitácora de actividad: cada cambio de etapa y decisión queda registrado.",
        "El ciclo de vida (prospecto, cliente, ex cliente) y la etapa comercial se controlan por separado.",
        "La IA sugiere las decisiones sensibles; la conversión a cliente la confirma una persona.",
      ],
    ],
    related: ["atencion-y-ventas/calificacion-de-leads", "software-a-la-medida/sistemas-internos"],
  },
  "atencion-y-ventas/asistente-de-voz": {
    blocks: [
      "Un asistente de voz integrado en la propia página web. Escucha la pregunta del visitante, responde en segundos y deriva a WhatsApp cuando la conversación lo merece.",
      "Está activo en la portada de nasus.mx, donde puede probarse desde el navegador con permiso de micrófono.",
      "El uso tiene límites de duración y de sesiones para controlar el costo de cada conversación.",
    ],
  },

  // ── Documentos ─────────────────────────────────────────────────────────
  documentos: {
    blocks: [
      "El validador de documentos de Nasus extrae, valida y cruza información documental con IA. Un mismo motor cubre documentos de identidad, académicos, facturas de publicidad y fotografías.",
      "Cada revisión produce un reporte de integridad por documento.",
    ],
  },
  "documentos/identidad": {
    blocks: [
      "Documentos de identidad soportados: INE, CURP, RFC, pasaporte y acta de nacimiento.",
      "Además de leer los datos, el validador revisa la consistencia del documento y puede cruzar información contra bases de datos oficiales cuando el caso lo requiere.",
    ],
    related: ["documentos/privacidad-de-documentos"],
  },
  "documentos/academicos": {
    blocks: [
      "Documentos académicos soportados: título, cédula profesional y certificados.",
      "Es útil en procesos de admisión o contratación donde hay que revisar muchos expedientes con los mismos criterios.",
    ],
  },
  "documentos/facturas-ads": {
    blocks: [
      "Extracción de facturas de Google Ads y Meta Ads en PDF a una hoja de Excel.",
      "Sirve para conciliar el gasto de publicidad sin copiar a mano cada factura.",
    ],
  },
  "documentos/fotografias": {
    blocks: [
      "Revisión de fotografías contra requisitos oficiales: pasaporte, visa y requisitos de instituciones.",
      "El resultado indica qué requisitos cumple la foto y cuáles no, para corregirla antes de entregarla.",
    ],
  },
  "documentos/privacidad-de-documentos": {
    blocks: [
      "El validador está diseñado para procesar los documentos en memoria. De cada revisión se conserva el tipo de documento y el resultado (válido o inválido), no nombres, números de documento ni imágenes.",
      "El tratamiento general de datos está descrito en el aviso de privacidad de nasus.mx.",
    ],
    related: ["preguntas-frecuentes/seguridad-y-datos"],
  },

  // ── Software a la medida ───────────────────────────────────────────────
  "software-a-la-medida": {
    blocks: [
      "Nasus diseña y construye sitios, tiendas y aplicaciones a la medida, conectados a los sistemas de cada empresa desde el primer día.",
      "La tecnología se elige por el problema: IA cuando aporta valor, software tradicional cuando es suficiente.",
    ],
  },
  "software-a-la-medida/paginas-web": {
    blocks: [
      "Sitios comerciales orientados a captar y convertir: catálogo de productos o servicios, información clara para decidir y contacto directo, normalmente por WhatsApp.",
      "Los casos CEEMI y Vazto Industrial son ejemplos publicados de este tipo de sitio.",
    ],
    related: ["casos/ceemi", "casos/vazto"],
  },
  "software-a-la-medida/apps-y-plataformas": {
    blocks: [
      "Aplicaciones web y plataformas que forman parte de la operación: portales de clientes, paneles de seguimiento, herramientas de captura o de consulta.",
      "Se construyen sobre los sistemas que la empresa ya tiene, en lugar de agregar una herramienta aislada más.",
    ],
  },
  "software-a-la-medida/sistemas-internos": {
    blocks: [
      "Sistemas empresariales: CRMs, backoffices, sistemas financieros y herramientas internas.",
      "Son los sistemas que usa el equipo todos los días, así que se diseñan alrededor del proceso real de la empresa.",
    ],
    related: ["atencion-y-ventas/crm-agentic"],
  },
  "software-a-la-medida/integrar-ia": {
    blocks: [
      "Integrar IA no siempre significa construir algo nuevo. Muchas veces es agregar una capacidad a un sistema existente: leer documentos, clasificar solicitudes, responder mensajes o resumir información.",
      "El trabajo se hace dentro de los sistemas del cliente, sin capas innecesarias entre quien define la solución y quien la desarrolla.",
    ],
    related: ["preguntas-frecuentes/ia-o-software-tradicional"],
  },
  "software-a-la-medida/por-donde-empezar": {
    blocks: [
      "Para empezar no hace falta un documento técnico. Ayuda tener claro:",
      [
        "Qué problema se quiere resolver y cómo se resuelve hoy.",
        "Qué sistemas o herramientas usa la empresa actualmente.",
        "Qué volumen se maneja (mensajes, documentos, clientes, pedidos).",
        "Cómo se sabría que el proyecto funcionó.",
      ],
      "Con eso se hace el diagnóstico, que es la primera etapa de cualquier proyecto.",
    ],
    related: ["como-trabajamos/diagnostico", "contacto"],
  },

  // ── Automatización ─────────────────────────────────────────────────────
  automatizacion: {
    blocks: [
      "Automatización de procesos: tareas que hoy se hacen a mano y se repiten, convertidas en flujos que corren solos y avisan cuando necesitan a una persona.",
    ],
  },
  "automatizacion/flujos-de-trabajo": {
    blocks: [
      "Un flujo de trabajo automatizado toma una entrada (un mensaje, un formulario, un documento) y ejecuta los pasos que antes hacía alguien: registrar, clasificar, notificar, generar un reporte.",
      "Cuando un paso requiere criterio humano, el flujo se detiene y lo deja asignado.",
    ],
  },
  "automatizacion/integraciones": {
    blocks: [
      "Integraciones entre sistemas que no se comunican: WhatsApp con el CRM, formularios con la base de datos, plataformas de publicidad con los reportes de ventas.",
      "La meta es que un dato se capture una sola vez y llegue a donde se necesita.",
    ],
  },
  "automatizacion/reportes-y-analitica": {
    blocks: [
      "Reportes y analítica que reúnen datos de operación en un solo lugar: conversaciones, prospectos, campañas y resultados.",
      "Se miden con datos reales del sistema; cuando un dato no existe, se muestra como desconocido en lugar de estimarlo.",
    ],
  },
  "automatizacion/captacion-y-atribucion": {
    blocks: [
      "Atribución de campañas: saber qué anuncio o fuente trajo a cada prospecto, incluso cuando la conversación sigue en WhatsApp.",
      "Con eso se compara el gasto de cada campaña contra prospectos reales y no solo contra clics.",
    ],
  },

  // ── Casos ──────────────────────────────────────────────────────────────
  casos: {
    blocks: [
      "Proyectos publicados de Nasus. Solo se listan los que pueden mostrarse públicamente.",
    ],
  },
  "casos/ceemi": {
    blocks: [
      "CEEMI es una clínica estética. Nasus construyó su sitio comercial orientado a adquisición y conversión, con catálogo de tratamientos, programas, precios y captación directa por WhatsApp.",
      "Categoría: presencia digital y conversión. Entregado en un mes. Sitio: ceemispa.com.",
    ],
    related: ["software-a-la-medida/paginas-web"],
  },
  "casos/vazto": {
    blocks: [
      "Vazto Industrial es un fabricante de piezas metálicas. Nasus construyó su sitio comercial B2B con sus servicios, sectores y proceso, y cotización directa por WhatsApp.",
      "Categoría: presencia digital y cotización B2B. Sitio: vazto.net.",
    ],
    related: ["software-a-la-medida/paginas-web"],
  },
  "casos/whatsapp-assistant": {
    blocks: [
      "Nasus WhatsApp Assistant es un asistente conectado a la WhatsApp Cloud API que distingue prospectos de clientes, responde con el contexto de cada negocio y convierte las solicitudes reales en tickets con resumen y urgencia.",
      `Está en producción sobre la línea comercial de Nasus (${WA}): es el mismo asistente que atiende a quien escribe, y pasa la conversación a una persona cuando hace falta.`,
    ],
    related: ["atencion-y-ventas/whatsapp-prospectos", "contacto/whatsapp"],
  },

  // ── Cómo trabajamos ────────────────────────────────────────────────────
  "como-trabajamos": {
    blocks: [
      "Todo proyecto pasa por cuatro etapas: diagnóstico, propuesta, desarrollo e integración, y lanzamiento con seguimiento.",
      [
        "Implementación directa: se construye dentro de los sistemas del cliente.",
        "Tecnología elegida por el problema, por viabilidad, costo y resultado.",
        "Desarrollo flexible: desde un proyecto puntual hasta acompañar a un equipo.",
      ],
    ],
  },
  "como-trabajamos/diagnostico": {
    blocks: [
      "El diagnóstico sirve para entender el problema real y el contexto técnico: cómo opera hoy la empresa, qué sistemas usa y dónde se pierde tiempo o información.",
      "De aquí sale la base para una propuesta con alcance concreto.",
    ],
  },
  "como-trabajamos/propuesta": {
    blocks: [
      "La propuesta define qué se va a construir, su alcance, los tiempos y los criterios de éxito.",
      "Es la referencia para saber, al final, si el proyecto cumplió lo acordado.",
    ],
  },
  "como-trabajamos/desarrollo": {
    blocks: [
      "El desarrollo se hace directamente sobre los sistemas e integraciones del cliente, no como un prototipo aparte que luego hay que adaptar.",
    ],
  },
  "como-trabajamos/lanzamiento": {
    blocks: [
      "El proyecto se entrega en producción. Después se miden resultados y se ajusta cuando hace falta.",
    ],
  },
  "como-trabajamos/modalidades": {
    blocks: [
      "Nasus puede entrar de dos formas:",
      [
        "Proyecto puntual: un sistema, sitio o automatización con alcance definido.",
        "Capacidad técnica adicional: acompañar al equipo de la empresa cuando su backlog no da abasto.",
      ],
      "La segunda opción existe porque contratar personal técnico suele tardar meses y los equipos internos casi siempre están ocupados manteniendo lo que ya existe.",
    ],
  },

  // ── Precios y tiempos ──────────────────────────────────────────────────
  "precios": {
    blocks: [
      "Los proyectos a la medida no tienen tarifas fijas: cada uno se cotiza según su alcance después del diagnóstico.",
      `Nasus Assistant, el producto de autoservicio, sí tiene precios publicados: Básica ${mxn(PRECIO_BASICA_DEFAULT)} (con precios de promoción por temporada), Pro ${mxn(PRECIO_PRO)} y Pro Max ${mxn(PRECIO_PROMAX)} al mes, IVA incluido.`,
      "Esta sección explica cómo se llega a una cotización y de qué depende.",
    ],
    related: ["nasus-assistant/planes-y-precios"],
  },
  "precios/como-se-cotiza": {
    blocks: [
      "La cotización llega después del diagnóstico, cuando ya se conoce el problema, los sistemas involucrados y el alcance.",
      "Para solicitarla basta con describir el problema por WhatsApp o con el formulario de contacto.",
    ],
    related: ["como-trabajamos/diagnostico", "contacto"],
  },
  "precios/que-afecta-el-costo": {
    blocks: [
      "Los factores que más cambian el costo y el plazo de un proyecto:",
      [
        "Cuántos sistemas hay que integrar y qué tan accesibles son.",
        "Volumen de uso: mensajes, documentos, usuarios o transacciones.",
        "Si se necesita IA o basta con software tradicional.",
        "Requisitos de seguridad y manejo de datos sensibles.",
        "Si es un proyecto puntual o acompañamiento continuo.",
      ],
    ],
  },

  // ── Preguntas frecuentes ───────────────────────────────────────────────
  "preguntas-frecuentes": {
    blocks: ["Respuestas cortas a las preguntas más comunes sobre Nasus."],
  },
  "preguntas-frecuentes/ia-o-software-tradicional": {
    blocks: [
      "No todo problema necesita IA. Nasus usa IA cuando aporta valor (entender mensajes, leer documentos, clasificar) y software tradicional cuando es suficiente.",
      "La herramienta se elige por viabilidad, costo y resultado.",
    ],
  },
  "preguntas-frecuentes/seguridad-y-datos": {
    blocks: [
      "Las conversaciones y datos de contacto se guardan en bases de datos con acceso restringido al servidor; no son accesibles desde el navegador.",
      "Los datos personales no se escriben en registros de la aplicación. Los sistemas de IA se usan para estructurar información y asistir conversaciones, no para tomar automáticamente decisiones legales, financieras o médicas sobre una persona.",
      "El detalle está en el aviso de privacidad de nasus.mx.",
    ],
    related: ["documentos/privacidad-de-documentos"],
  },
  "preguntas-frecuentes/industrias": {
    blocks: [
      "Nasus trabaja con empresas de distintos sectores; lo que define un proyecto es el proceso, no la industria.",
      "Los casos publicados incluyen salud y estética (CEEMI) e industria manufacturera (Vazto Industrial).",
    ],
    related: ["casos"],
  },
  "preguntas-frecuentes/ubicacion-y-cobertura": {
    blocks: [
      "Nasus es una agencia mexicana. Atiende empresas en México y Latinoamérica; el idioma principal es el español.",
      "El contacto inicial es por WhatsApp, correo o el formulario del sitio.",
    ],
  },

  "preguntas-frecuentes/cuanto-cuesta-un-agente-de-whatsapp": {
    blocks: [
      "Un agente de IA para WhatsApp hecho a la medida no tiene precio fijo: se cotiza después del diagnóstico, según qué sistemas conecta, cuántos mensajes atiende y qué debe hacer con cada conversación.",
      `La opción con precio publicado es Nasus Assistant, el asistente de negocio por WhatsApp: Básica ${mxn(PRECIO_BASICA_DEFAULT)}, Pro ${mxn(PRECIO_PRO)} y Pro Max ${mxn(PRECIO_PROMAX)} al mes, IVA incluido, con prueba gratis de 5 días.`,
      "En un agente a la medida, Meta cobra aparte algunos mensajes de la WhatsApp Business Platform según su propia tarifa. En Nasus Assistant los mensajes, la IA y la instalación ya vienen en la mensualidad.",
    ],
    related: ["nasus-assistant/cuanto-cuesta-un-asistente-de-whatsapp-para-inventario", "precios/que-afecta-el-costo", "precios/como-se-cotiza", "nasus-assistant/planes-y-precios", "atencion-y-ventas/whatsapp-prospectos"],
  },
  "preguntas-frecuentes/cuanto-tarda-un-proyecto": {
    blocks: [
      "Los proyectos de Nasus se miden en semanas, no en meses: se construye directo sobre los sistemas que la empresa ya usa y se entrega por etapas.",
      "Lo que más alarga un plazo es el número de sistemas a integrar, qué tan accesibles son y cuánto tarda la empresa en dar accesos y validar.",
      "Nasus Assistant no requiere proyecto: se empieza el mismo día con la prueba gratis.",
    ],
    related: ["como-trabajamos", "precios/que-afecta-el-costo"],
  },
  "preguntas-frecuentes/chatbot-o-agente-de-ia": {
    blocks: [
      "Un chatbot de menú responde con opciones fijas. Un agente de IA lee la conversación completa, entiende el contexto y actúa: registra al prospecto, avanza su etapa, crea un requerimiento o pasa la conversación a una persona.",
      "Los agentes de WhatsApp de Nasus son de este segundo tipo y usan la WhatsApp Cloud API oficial de Meta.",
    ],
    related: ["atencion-y-ventas/whatsapp-prospectos", "atencion-y-ventas/paso-a-humano"],
  },
  "preguntas-frecuentes/se-conecta-con-mi-sistema": {
    blocks: [
      "Sí, es la forma de trabajo de Nasus: la IA se integra al software que la empresa ya usa (CRM, ERP, base de datos, hojas de cálculo) en lugar de reemplazarlo.",
      "En el diagnóstico se revisa qué sistemas hay, cómo se accede a ellos y qué datos necesita el agente.",
    ],
    related: ["software-a-la-medida/integrar-ia", "automatizacion/integraciones", "como-trabajamos/diagnostico"],
  },
  "preguntas-frecuentes/ia-para-clinicas": {
    blocks: [
      "Para clínicas y consultorios, Nasus construye sitios con catálogo de servicios y captación por WhatsApp, y agentes que responden dudas frecuentes y pasan a una persona cuando alguien quiere agendar.",
      "Un caso publicado es CEEMI, una clínica estética.",
    ],
    related: ["casos/ceemi", "atencion-y-ventas/whatsapp-prospectos", "nasus-assistant/para-citas-y-consultorios"],
  },
  "preguntas-frecuentes/ia-para-escuelas-y-universidades": {
    blocks: [
      "Para escuelas y universidades, Nasus trabaja dos frentes: un agente de WhatsApp que atiende a aspirantes y registra su interés, y la revisión de documentos de admisión con IA.",
      [
        "Documentos académicos: títulos, cédulas profesionales y certificados.",
        "Documentos de identidad: INE, CURP, acta de nacimiento y pasaporte.",
        "Fotografías con requisitos oficiales.",
      ],
      "Los documentos se procesan sin guardar nombres, números ni imágenes: solo el tipo de documento y si es válido.",
    ],
    related: ["documentos/academicos", "documentos/privacidad-de-documentos", "atencion-y-ventas/whatsapp-prospectos"],
  },
  "preguntas-frecuentes/ia-para-fabricantes-y-b2b": {
    blocks: [
      "Para fabricantes y empresas que venden a otras empresas, Nasus construye sitios con catálogo y cotización por WhatsApp, y agentes que califican al prospecto antes de pasarlo a ventas.",
      "Un caso publicado es Vazto Industrial, fabricante de piezas metálicas.",
    ],
    related: ["casos/vazto", "atencion-y-ventas/calificacion-de-leads", "software-a-la-medida/paginas-web"],
  },

  // ── Contacto ───────────────────────────────────────────────────────────
  contacto: {
    blocks: [
      "Formas de contactar a Nasus:",
      [
        `WhatsApp comercial: ${WA} (wa.me/523329621602).`,
        "Correo: contacto@nasus.mx.",
        "Formulario: nasus.mx/#contacto.",
      ],
    ],
  },
  "contacto/whatsapp": {
    blocks: [
      `Al escribir al ${WA} responde primero el asistente de IA de Nasus: hace preguntas para entender el caso y lo registra.`,
      "Cuando hay intención de cotizar o se pide hablar con alguien, una persona del equipo toma la conversación.",
      "Si alguien escribe BAJA, deja de recibir mensajes promocionales por WhatsApp.",
    ],
    related: ["casos/whatsapp-assistant"],
  },
  "contacto/formulario": {
    blocks: [
      "El formulario de nasus.mx/#contacto pide nombre, empresa, teléfono, correo opcional y una descripción del problema.",
      "Incluye dos casillas opcionales, sin marcar, para aceptar novedades por correo o por WhatsApp. No aceptarlas no cambia la atención de la solicitud.",
      "Después de enviarlo, se puede continuar la conversación por WhatsApp.",
    ],
  },
  "contacto/para-agentes-de-ia": {
    blocks: [
      "Un asistente de IA que actúa por encargo de una persona puede enviar su solicitud de contacto con POST https://nasus.mx/api/contact y un cuerpo JSON con los campos nombre, empresa, telefono, email (opcional) y problema.",
      "Solo deben enviarse datos que la persona autorizó compartir para que Nasus la contacte. Los permisos de marketing no se marcan en nombre de nadie. Límite: 5 solicitudes por hora.",
      "El detalle del formato está en nasus.mx/llms.txt.",
    ],
  },
};
