import type { Metadata } from "next";
import Image from "next/image";
import Escena from "@/app/_ui/Escena";
import type { Dibujo } from "@/lib/articulos/portada";
import Link from "next/link";
import Logo from "./_components/Logo";
import SiteChrome from "./_components/SiteChrome";
import OrbitSketch from "./_components/OrbitSketch";
import SiteShell from "./_components/SiteShell";
import SpaceSketch from "./_components/SpaceSketch";
import VoiceCard from "./_components/VoiceCard";
import ContactForm from "./_components/ContactForm";
import type { ReactNode } from "react";
import { PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX, PRECIO_LISTA, DETALLE_PLANES_PATH, promocionVigente, precioBasicaHoy, descuentoLanzamiento, mxn } from "@/lib/asistente/planes";
import DemoIsland from "./_components/DemoIsland";
import BandaPromo from "./_components/BandaPromo";
import BlogReciente from "./_components/BlogReciente";

const GOLD = "text-[#c4a882]";
const CYAN = "text-[#00f2ff]";
const BORDER = "border border-zinc-800";
const EYEBROW = `${GOLD} text-[11px] font-pixel tracking-[0.22em] uppercase mb-6`;
/* py móvil > py desktop original a propósito: en pantallas pequeñas la pausa
   entre capítulos es lo que sustituye a la composición de dos columnas. */
/* overflow-clip y NO overflow-hidden: `hidden` convierte la sección en un
   scroll container, y `animation-timeline: view()` resuelve su timeline contra
   el scroll container más cercano. Con `hidden`, cada capítulo se convertía en
   el contenedor de referencia de su propio contenido — un contenedor que nunca
   scrollea — y el dissolve quedaba inerte (animación adjunta, progreso fijo).
   `clip` recorta igual pero no crea scroll container. */
const SECTION =
  "relative py-10 md:py-14 px-6 scroll-mt-20 overflow-clip";
/* ─────────────────────────────────────────────────────────────────────────
   UN solo número de WhatsApp en el sitio: +52 33 2962 1602, la línea
   conectada a la WhatsApp Cloud API. Así todo prospecto entra al CRM
   (whatsapp_leads), queda ligado a su campaña (token interno, ya no visible en el mensaje) y lo califica el
   asistente. Cuando hay intención real se notifica al equipo y una persona
   toma la conversación desde /admin/whatsapp (el bot se pausa en ese hilo).

   El +52 33 2914 2391 (WhatsApp Business normal) ya no se anuncia: lo que
   llega ahí no entra al CRM ni se puede atribuir a una campaña.

   Los enlaces de "probar el asistente" llevan data-wa="demo": cuentan como
   demo en las métricas y no disparan la conversión de Google Ads.
   ───────────────────────────────────────────────────────────────────────── */
const WHATSAPP_URL = "https://wa.me/523329621602";
const WHATSAPP_ASSISTANT = WHATSAPP_URL;

export const metadata: Metadata = { alternates: { canonical: "/" } };

const SOCIAL_LINKS = [
  {
    name: "X",
    href: "https://x.com/NasusAgency",
    icon: (
      <path d="M18.9 2H22l-7.6 8.7L23.3 22h-6.9l-5.4-7-6.2 7H1.4l8.1-9.3L1 2h7l4.9 6.5L18.9 2Zm-1.2 18.1h1.9L6.4 3.8H4.3l13.4 16.3Z" />
    ),
  },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/company/nasus-agency",
    icon: (
      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9h4v12H3V9Zm7 0h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V21h-4v-5.6c0-1.34-.02-3.06-1.87-3.06-1.87 0-2.16 1.46-2.16 2.97V21h-4V9Z" />
    ),
  },
  {
    name: "Instagram",
    href: "https://www.instagram.com/nasus.agency/",
    icon: (
      <path d="M12 2.2c2.7 0 3 0 4.1.06 1.1.05 1.8.22 2.2.37.55.21.94.47 1.36.88.41.42.67.81.88 1.36.15.4.32 1.1.37 2.2.06 1.1.06 1.4.06 4.1s0 3-.06 4.1c-.05 1.1-.22 1.8-.37 2.2-.21.55-.47.94-.88 1.36-.42.41-.81.67-1.36.88-.4.15-1.1.32-2.2.37-1.1.06-1.4.06-4.1.06s-3 0-4.1-.06c-1.1-.05-1.8-.22-2.2-.37a3.7 3.7 0 0 1-1.36-.88 3.7 3.7 0 0 1-.88-1.36c-.15-.4-.32-1.1-.37-2.2-.06-1.1-.06-1.4-.06-4.1s0-3 .06-4.1c.05-1.1.22-1.8.37-2.2.21-.55.47-.94.88-1.36.42-.41.81-.67 1.36-.88.4-.15 1.1-.32 2.2-.37 1.1-.06 1.4-.06 4.1-.06ZM12 0C9.25 0 8.9 0 7.8.06c-1.1.05-1.86.23-2.52.5a5.9 5.9 0 0 0-2.13 1.4A5.9 5.9 0 0 0 1.75 4.1c-.27.66-.45 1.42-.5 2.52C1.2 7.7 1.2 8.05 1.2 10.8v2.4c0 2.75 0 3.1.06 4.2.05 1.1.23 1.86.5 2.52.28.68.65 1.26 1.4 2 .69.7 1.32 1.13 2 1.4.66.27 1.42.45 2.52.5 1.1.06 1.45.06 4.2.06s3.1 0 4.2-.06c1.1-.05 1.86-.23 2.52-.5a5.9 5.9 0 0 0 2-1.4c.7-.69 1.13-1.32 1.4-2 .27-.66.45-1.42.5-2.52.06-1.1.06-1.45.06-4.2s0-3.1-.06-4.2c-.05-1.1-.23-1.86-.5-2.52a5.9 5.9 0 0 0-1.4-2 5.9 5.9 0 0 0-2-1.4c-.66-.27-1.42-.45-2.52-.5C15.1 0 14.75 0 12 0Zm0 5.84A6.16 6.16 0 1 0 12 18.2 6.16 6.16 0 0 0 12 5.84Zm0 10.16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.4-10.4a1.44 1.44 0 1 1-2.88 0 1.44 1.44 0 0 1 2.88 0Z" />
    ),
  },
  {
    name: "Facebook",
    href: "https://www.facebook.com/people/Nasus/61592701202448/",
    icon: (
      <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12Z" />
    ),
  },
];

function SocialIcons({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-4 ${className}`}>
      {SOCIAL_LINKS.map(({ name, href, icon }) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={name}
          className="text-[#c4a882] hover:text-[#00f2ff] transition-colors"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
            {icon}
          </svg>
        </a>
      ))}
    </div>
  );
}

/** Capacidades resumidas bajo el CTA del hero. */
const CAPABILITIES = [
  "Web",
  "Software",
  "IA",
  "Automatización",
  "Sistemas internos",
];

const painPoints = [
  {
    n: "01",
    title: "Contratar tarda meses",
    desc: "Publicar vacante, entrevistas, onboarding: tres meses mínimo antes de que alguien produzca. Tu competencia ya lanzó.",
  },
  {
    n: "02",
    title: "Tu equipo interno no da abasto",
    desc: "Mantienen lo que ya existe. Los proyectos nuevos se acumulan en el backlog indefinidamente.",
  },
  {
    n: "03",
    title: "Las agencias entregan PDFs, no soluciones",
    desc: "Pagas consultorías extensas y recibes recomendaciones. La implementación sigue siendo tu problema.",
  },
];

/** Qué construimos — cuatro categorías amplias, no un catálogo de servicios. */
const buildCategories = [
  {
    n: "01",
    title: "Productos digitales",
    desc: "Webs, aplicaciones y plataformas.",
  },
  {
    n: "02",
    title: "Sistemas empresariales",
    desc: "CRMs, backoffices, sistemas financieros y herramientas internas.",
  },
  {
    n: "03",
    title: "IA y automatización",
    desc: "Asistentes, procesamiento documental, workflows e integraciones.",
  },
  {
    n: "04",
    title: "Infraestructura comercial",
    desc: "E-commerce, captación, analítica y ecosistemas digitales.",
  },
];

const steps = [
  {
    n: "01",
    title: "Diagnóstico",
    desc: "Entendemos el problema real y el contexto técnico.",
  },
  {
    n: "02",
    title: "Propuesta",
    desc: "Definimos qué construiremos, alcance, tiempos y criterios de éxito.",
  },
  {
    n: "03",
    title: "Desarrollo e integración",
    desc: "Construimos directamente sobre tus sistemas e integraciones.",
  },
  {
    n: "04",
    title: "Lanzamiento y seguimiento",
    desc: "Entregamos en producción, medimos resultados y ajustamos cuando sea necesario.",
  },
];

const differentiators = [
  {
    title: "Implementación directa",
    desc: "Construimos dentro de tus sistemas. Sin capas innecesarias entre quien define la solución y quien la desarrolla.",
  },
  {
    title: "Tecnología elegida por el problema",
    desc: "IA cuando aporta valor. Software tradicional cuando es suficiente. Elegimos la herramienta por viabilidad, costo y resultado.",
  },
  {
    title: "Desarrollo flexible",
    desc: "Podemos entrar desde un proyecto puntual hasta acompañar a tu equipo como capacidad técnica adicional.",
  },
];

type Caso = {
  id: string;
  name: string;
  category: string;
  desc: string;
  /** Segunda línea opcional; solo cuando aporta algo real. */
  note?: string;
  /**
   * Stack visible. Vacío a propósito cuando no está documentado en el repo:
   * preferimos no mostrar nada antes que inventar tecnologías.
   */
  stack: string[];
  href: string;
  external: boolean;
  cta: string;
  /** Dominio mostrado en el panel cuando todavía no hay screenshot. */
  domain: string;
  /** Ruta en /public de la captura, cuando exista. */
  image?: string;
  /** Plazo real de entrega, solo cuando está confirmado por Nasus. */
  delivery?: string;
};

const cases: Caso[] = [
  {
    id: "ceemi",
    name: "CEEMI",
    category: "Presencia digital / Conversión",
    desc: "Sitio comercial para clínica estética orientado a adquisición y conversión, con catálogo de tratamientos, programas, precios y captación directa vía WhatsApp.",
    stack: [],
    href: "https://www.ceemispa.com/",
    external: true,
    cta: "Ver proyecto ↗",
    domain: "ceemispa.com",
    image: "/casos/ceemi.png",
    delivery: "Entregado en 1 mes",
  },
  {
    id: "vazto",
    name: "Vazto Industrial",
    category: "Presencia digital / Cotización B2B",
    desc: "Sitio comercial para un fabricante de piezas metálicas, con sus servicios, sectores y proceso, y cotización directa por WhatsApp.",
    stack: [],
    href: "https://www.vazto.net/es",
    external: true,
    cta: "Ver proyecto ↗",
    domain: "vazto.net",
    image: "/casos/vazto.webp",
  },
  {
    id: "whatsapp-assistant",
    name: "Nasus WhatsApp Assistant",
    category: "IA / Atención y operación",
    desc: "Asistente conectado a la WhatsApp Cloud API que distingue prospectos de clientes, responde con el contexto de cada negocio y convierte las solicitudes reales en tickets con resumen y urgencia.",
    note: "En producción sobre nuestra propia línea: es el mismo asistente que te atiende cuando nos escribes, y te pasa con una persona cuando hace falta.",
    stack: ["WhatsApp Cloud API", "Claude API", "Supabase"],
    href: WHATSAPP_ASSISTANT,
    external: true,
    cta: "Probar asistente ↗",
    // Sin `image`: todavía no hay captura del asistente en /public/casos, así
    // que cae al panel de respaldo (dominio + "En producción").
    domain: "wa.me/523329621602",
  },
];

type Tool = {
  id: string;
  badge: string;
  badgeClass: string;
  cardClass: string;
  title: string;
  tagline: string;
  desc: string;
  /** Se conservan completas; en pantalla mostramos las 4 primeras. */
  features: string[];
  /** Sustantivo para el resumen "+ N …" cuando hay más de 4. */
  moreNoun: string;
  ctaText: string;
  /** Destino del CTA. Por defecto el número humano; solo el asistente usa el suyo. */
  ctaHref?: string;
  /** true: el CTA es una página del sitio (misma pestaña). */
  ctaInterno?: boolean;
  /** Segundo enlace (p. ej. «Ver planes y detalles»). */
  ctaSecundario?: { text: string; href: string };
  /** Contenido extra bajo los botones (p. ej. el botón de prueba de voz). */
  extra?: ReactNode;
  /** Etiqueta técnica sobre el título (p. ej. "// WHATSAPP CLOUD API"). */
  meta?: string;
  Demo?: typeof DemoIsland;
};

const VISIBLE_FEATURES = 4;
/** Los productos de apoyo enseñan la mitad: así no compiten con el flagship. */
const COMPACT_FEATURES = 3;
/** ≤768px mostramos la mitad: la ficha completa satura la tarjeta. */
const MOBILE_VISIBLE_FEATURES = 2;

/**
 * Productos insignia. Se renderizan en tarjetas a ancho completo, con
 * tipografía mayor: la jerarquía sale de tamaño y densidad, no de elementos
 * nuevos. Dos insignias en vez de una: WhatsApp y CRM Agentic son las dos
 * soluciones que Nasus presenta como oferta concreta, no como integraciones
 * técnicas sueltas. Acentos cian (WhatsApp) y dorado (CRM) para que se
 * distingan entre sí sin salirse de la paleta de marca.
 */
/** Precio de la Básica: el mismo que cobra Mercado Pago (ASISTENTE_PRECIO_MXN, con el de lanzamiento mientras dure). */
const precioBasica = () => precioBasicaHoy(Number(process.env.ASISTENTE_PRECIO_MXN) || PRECIO_BASICA_DEFAULT);

/** Producto principal: Nasus Assistant, el asistente de negocio por WhatsApp (autoservicio con prueba de 5 días). */
const FLAGSHIP_ASISTENTE: Tool = {
  id: "nasus-assistant",
  badge: "Producto principal",
  badgeClass: "bg-[#00f2ff] text-[#050508]",
  cardClass: "border-[#00f2ff]/60 bg-[#00f2ff]/[0.05]",
  meta: "// NASUS ASSISTANT",
  title: "Nasus Assistant: tu negocio por WhatsApp",
  tagline: "Lo que entra, lo que sale y quién te debe, sin estar pegado a la compu.",
  desc: `Le escribes o le mandas un audio a tu asistente como a un empleado y él lleva las cuentas: inventario, pedidos, cobros, citas y recordatorios, con tablero, Excel y PDF. Prueba gratis 5 días. Desde ${mxn(precioBasica())} al mes.`,
  features: [
    "«Entraron 50 kg de azúcar»: registra entradas, salidas y ventas como hablas",
    "«¿Qué me falta?» · «¿Quién me debe?»: inventario y cobros al momento",
    "«Recuérdame en 1 hora cobrarle a Don Juan»: te avisa por WhatsApp",
    "Entiende notas de voz y fotos de tus notas o remisiones",
    "Tablero con contraseña, Excel y PDF para descargar",
    "Planes Básica, Pro y Pro Max: de la tiendita a la empresa mediana",
  ],
  moreNoun: "capacidades más",
  ctaText: "Probar gratis →",
  ctaHref: "/asistente",
  ctaInterno: true,
  ctaSecundario: { text: "Ver planes y detalles →", href: DETALLE_PLANES_PATH },
};

/** Precio del día en una línea, con lista tachada si hay promoción. */
function PreciosAsistente() {
  const promo = promocionVigente();
  return (
    <p className="font-mono text-[12px] leading-relaxed text-zinc-400">
      {promo
        ? <>Básica <s className="text-zinc-600">{mxn(PRECIO_LISTA.basica)}</s> <b className="text-white">{mxn(precioBasica())}</b> · Pro <s className="text-zinc-600">{mxn(PRECIO_LISTA.pro)}</s> {mxn(PRECIO_PRO)} · Pro Max <s className="text-zinc-600">{mxn(PRECIO_LISTA.promax)}</s> {mxn(PRECIO_PROMAX)} <span className="text-zinc-600">al mes, IVA incluido</span></>
        : <>Básica <b className="text-white">{mxn(precioBasica())}</b> · Pro {mxn(PRECIO_PRO)} · Pro Max {mxn(PRECIO_PROMAX)} <span className="text-zinc-600">al mes, IVA incluido</span></>}
    </p>
  );
}

/** Conversación de ejemplo (ilustrativa) para el hero de Nasus Assistant. */
const CHAT_EJEMPLO: { de: "tu" | "asistente"; texto: string }[] = [
  { de: "tu", texto: "Vendí 3 cajas de refresco a Don Juan, me queda a deber 1" },
  { de: "asistente", texto: "✅ Salida: 3 cajas de refresco → Don Juan\n💰 Te debe: 1 caja" },
  { de: "tu", texto: "🎤 ¿Qué me falta?" },
  { de: "asistente", texto: "📉 Bajo tu mínimo: azúcar (4 kg) y café (1 bolsa)" },
  { de: "tu", texto: "Recuérdame el viernes cobrarle a Don Juan" },
  { de: "asistente", texto: "⏰ Listo: el viernes te aviso por aquí" },
];

function ChatAsistente() {
  return (
    <div aria-label="Ejemplo de conversación con Nasus Assistant" role="img" className="relative z-10 mx-auto w-full max-w-[380px] overflow-hidden rounded-[28px] border border-white/10 bg-[#0b141a] shadow-[0_30px_80px_-20px_rgba(0,242,255,0.25)]">
      <div className="flex items-center gap-3 bg-[#1f2c34] px-4 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00f2ff] font-display text-[15px] font-bold text-[#050508]">N</span>
        <div className="leading-tight">
          <p className="text-[14px] font-semibold text-white">Nasus Assistant</p>
          <p className="text-[11px] text-emerald-400">en línea</p>
        </div>
      </div>
      <div className="space-y-2 px-3 py-4 text-[13px] leading-snug">
        {CHAT_EJEMPLO.map((m, i) => (
          <p
            key={i}
            className={`w-fit max-w-[85%] whitespace-pre-line rounded-lg px-3 py-2 ${m.de === "tu" ? "ml-auto rounded-tr-none bg-[#005c4b] text-white" : "rounded-tl-none bg-[#1f2c34] text-zinc-100"}`}
          >
            {m.texto}
          </p>
        ))}
      </div>
    </div>
  );
}

/** Contacto del Inicio: formulario o WhatsApp. En escritorio bajo el titular; en móvil, después de Nasus Assistant. */
function ContactoHero() {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <a
                href="#contacto"
                className="inline-flex items-center gap-3 px-8 py-4 max-md:px-4 max-md:w-full max-md:justify-center border border-[#c4a882] text-white font-mono text-[13px] max-md:text-[12px] tracking-[0.15em] max-md:tracking-[0.1em] transition-colors hover:bg-[#c4a882] hover:text-[#050508]"
              >
                CUÉNTANOS QUÉ NECESITAS <span aria-hidden="true">→</span>
              </a>
              <a
                href={WHATSAPP_URL}
                data-cta-location="hero"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-sm text-zinc-300 transition-colors hover:text-[#c4a882] max-md:w-full max-md:text-center"
              >
                o por WhatsApp: <span className="text-white">{WHATSAPP_DISPLAY}</span>
              </a>
    </div>
  );
}

const FLAGSHIP_WHATSAPP: Tool = {
  id: "agentes-whatsapp",
  badge: "En producción",
  badgeClass: "bg-[#00f2ff] text-[#050508]",
  cardClass: "border-[#00f2ff]/40 bg-[#00f2ff]/[0.03]",
  meta: "// WHATSAPP CLOUD API",
  title: "Agentes IA para WhatsApp a la medida",
  tagline: "No es un chatbot: es un agente que actúa.",
  desc: "Convierte conversaciones en acciones: califican leads, registran oportunidades, crean requerimientos y escalan a una persona cuando hace falta.",
  features: [
    "Entiende el contexto del negocio antes de responder, no solo el último mensaje",
    "Distingue prospecto de cliente registrado y responde distinto según su historial",
    "Califica leads y avanza su etapa comercial con cada mensaje",
    "Crea requerimientos y los deja relacionados con el contacto",
    "Escala a una persona cuando detecta intención real de compra",
    "Conserva el historial completo de la conversación, con acceso restringido por RLS",
  ],
  moreNoun: "capacidades más",
  ctaText: "Hablar con el agente →",
  ctaHref: WHATSAPP_ASSISTANT,
};

const FLAGSHIP_CRM: Tool = {
  id: "crm-agentic",
  badge: "Arquitectura activa",
  badgeClass: "bg-[#c4a882] text-[#050508]",
  cardClass: "border-[#c4a882]/40 bg-[#c4a882]/[0.03]",
  title: "CRM Agentic",
  tagline: "Se alimenta solo con lo que ya pasa en tu negocio.",
  desc: "Un CRM que se alimenta solo. Cada conversación, propuesta y cambio comercial actualiza automáticamente el estado del cliente y su historial.",
  features: [
    "Cada conversación de WhatsApp actualiza el estado del contacto automáticamente",
    "Los leads avanzan de etapa solo cuando hay señales reales, no por captura manual",
    "Propuestas y requerimientos quedan relacionados con el contacto, no sueltos",
    "Bitácora de actividad: cada cambio de etapa y decisión queda registrado",
    "Lifecycle (prospecto, cliente, ex-cliente) y etapa comercial se controlan por separado",
    "La IA sugiere decisiones sensibles; la conversión a cliente la confirma una persona",
  ],
  moreNoun: "capacidades más",
  ctaText: "Ver cómo funciona →",
};

const FLAGSHIPS: Tool[] = [FLAGSHIP_ASISTENTE, FLAGSHIP_WHATSAPP, FLAGSHIP_CRM];

/**
 * Productos de apoyo: deliberadamente por debajo del flagship.
 *
 * El validador unifica en una sola vitrina lo que antes eran tres tarjetas
 * (documentos, facturas y fotografías). Es solo presentación: las rutas
 * /validador, /facturas y /fotos siguen intactas y con su propia interfaz.
 */
const COMPACT: Tool[] = [
  {
    id: "validador",
    badge: "MVP activo",
    badgeClass: "bg-[#c4a882] text-[#050508]",
    cardClass: "border-zinc-800",
    title: "Validador de documentos",
    tagline: "Identidad, facturas y fotografías en un mismo motor",
    desc: "Extrae, valida y cruza información documental con IA. Cubre documentos de identidad y académicos, facturas de Google y Meta Ads con salida a Excel, y fotografías contra requisitos oficiales.",
    features: [
      "Identidad: INE, CURP, RFC, pasaporte y acta de nacimiento",
      "Académicos: título, cédula profesional y certificados",
      "Facturas de Google Ads y Meta Ads exportadas a Excel",
      "Fotografías contra requisitos de pasaporte, visa e instituciones",
      "Cruce contra bases de datos oficiales",
      "Reporte de integridad por documento",
    ],
    moreNoun: "capacidades más",
    ctaText: "Pedir acceso →",
    Demo: DemoIsland,
  },
  {
    id: "voz",
    badge: "Activo",
    badgeClass: "bg-zinc-700 text-zinc-300",
    cardClass: "border-zinc-800",
    title: "Asistente de voz",
    tagline: "Tu sitio contesta en voz alta",
    desc: "Implementación a la medida para tu sitio: escucha la pregunta del visitante, responde en segundos en su idioma y deriva a WhatsApp cuando la conversación lo merece. Pruébalo aquí mismo.",
    features: [],
    moreNoun: "",
    ctaText: "Cuéntanos tu caso →",
    extra: <VoiceCard compacto whatsappUrl={WHATSAPP_URL} className="mt-5" />,
  },
  {
    id: "web",
    badge: "Servicio",
    badgeClass: "bg-zinc-700 text-zinc-300",
    cardClass: "border-zinc-800",
    title: "Páginas web y apps",
    tagline: "Del sitio que convierte al sistema que opera",
    desc: "Diseñamos y construimos sitios, tiendas y aplicaciones a medida, conectados a tus sistemas desde el primer día. CEEMI y Vazto, en la sección de casos, salieron de aquí.",
    features: [],
    moreNoun: "",
    ctaText: "Cuéntanos tu proyecto →",
  },
];

/**
 * Tarjeta de producto en dos pesos.
 *
 * `flagship` ocupa el ancho completo con más aire, título mayor y la ficha
 * entera; `compact` reduce padding, tipografía y número de capacidades. Misma
 * paleta y misma retícula: la jerarquía es de escala, no de lenguaje visual.
 */
/** Dibujo de cada producto (el validador lleva su demo). */
const ESCENA_PRODUCTO: Record<string, Dibujo> = { "nasus-assistant": "tienda", "agentes-whatsapp": "chats", "crm-agentic": "personas", voz: "voz", web: "ventana" };

function ProductCard({
  tool,
  variant,
}: {
  tool: Tool;
  variant: "flagship" | "compact";
}) {
  const { id, badge, badgeClass, cardClass, title, tagline, desc, features, moreNoun, ctaText, ctaHref, ctaInterno, ctaSecundario, extra, meta, Demo } = tool;
  const esFlagship = variant === "flagship";
  // El compacto enseña la mitad de capacidades: es lo que lo mantiene por
  // debajo del flagship sin cambiar su composición.
  const visibles = esFlagship ? VISIBLE_FEATURES : COMPACT_FEATURES;
  const restantes = features.length - visibles;
  const dibujo = Demo ? undefined : ESCENA_PRODUCTO[id];

  return (
    <div
      className={`group border rounded-2xl ${cardClass} ${
        esFlagship ? "p-5 sm:p-8 md:p-12" : "p-5 sm:p-6 md:p-8"
      }`}
    >
      {dibujo && !esFlagship && <Escena dibujo={dibujo} clave={id} className="mb-5 aspect-[2/1] rounded-xl md:mb-6" />}
      <div className="flex flex-wrap items-start justify-between gap-3 md:gap-4 mb-4 md:mb-6">
        <div>
          {/* Etiqueta de infraestructura: solo desktop. */}
          {meta && (
            <p className="font-mono text-[10px] tracking-[0.3em] text-[#00f2ff]/70 mb-2 max-md:hidden">
              {meta}
            </p>
          )}
          <h3
            className={`text-white font-bold ${
              esFlagship ? "text-xl sm:text-2xl md:text-4xl" : "text-base sm:text-lg md:text-xl"
            }`}
          >
            {title}
          </h3>
        </div>
        <span className={`text-[10px] md:text-xs font-bold px-2 md:px-3 py-0.5 md:py-1 rounded-full font-mono tracking-wide flex-shrink-0 ${badgeClass}`}>
          {badge}
        </span>
      </div>

      <div className={Demo ? "grid md:grid-cols-2 gap-6 md:gap-8" : dibujo && esFlagship ? "grid items-center gap-6 md:grid-cols-[1.25fr_1fr] md:gap-10" : ""}>
        <div>
          <p className={`${CYAN} font-mono mb-2 md:mb-3 ${esFlagship ? "text-sm md:text-lg" : "text-xs md:text-sm"}`}>
            {tagline}
          </p>
          <p className={`text-zinc-300 leading-relaxed mb-4 md:mb-5 ${esFlagship ? "text-sm md:text-lg" : "text-xs md:text-base"}`}>
            {desc}
          </p>
          {features.length > 0 && (
            <div className="flex flex-col gap-1.5 md:gap-2 mb-5 md:mb-6">
              {features.slice(0, visibles).map((f, i) => (
                <div
                  key={f}
                  className={`flex items-start gap-2 text-xs md:text-sm text-zinc-400 ${
                    i >= MOBILE_VISIBLE_FEATURES ? "max-md:hidden" : ""
                  }`}
                >
                  <span className={`${GOLD} text-xs font-mono flex-shrink-0 pt-0.5 md:pt-1`}>✓</span>
                  {f}
                </div>
              ))}
              {/* Dos resúmenes porque el recuento cambia con el breakpoint;
                  mostrar el de desktop en móvil mentiría. */}
              {features.length > MOBILE_VISIBLE_FEATURES && (
                <p className="md:hidden text-sm font-mono text-zinc-600 pl-5">
                  + {features.length - MOBILE_VISIBLE_FEATURES} {moreNoun}
                </p>
              )}
              {restantes > 0 && (
                <p className="max-md:hidden text-sm font-mono text-zinc-600 pl-5">
                  + {restantes} {moreNoun}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={ctaHref ?? WHATSAPP_URL}
              data-cta-location="modulo"
              data-wa={ctaHref === WHATSAPP_ASSISTANT ? "demo" : undefined}
              {...(ctaInterno ? {} : { target: "_blank", rel: "noopener noreferrer" })}
              className="mi-cta mi-press inline-flex items-center gap-2 text-xs md:text-sm font-mono font-bold text-[#050508] bg-[#c4a882] hover:bg-[#d4b892] px-4 md:px-5 py-2 md:py-2.5 rounded-lg transition-colors"
            >
              {ctaText}
            </a>
            {ctaSecundario && (
              <a
                href={ctaSecundario.href}
                data-cta-location="modulo"
                className="mi-press inline-flex items-center gap-2 text-xs md:text-sm font-mono font-bold text-[#c4a882] border border-[#c4a882]/60 hover:border-[#c4a882] px-4 md:px-5 py-2 md:py-2.5 rounded-lg transition-colors"
              >
                {ctaSecundario.text}
              </a>
            )}
          </div>
          {extra}
        </div>
        {dibujo && esFlagship && <Escena dibujo={dibujo} clave={id} className="aspect-video rounded-xl max-md:-order-1 md:aspect-[4/3] md:rounded-2xl" />}
        {Demo && (
          <div className="flex flex-col">
            <p className="text-xs font-mono text-zinc-600 uppercase tracking-widest mb-3">
              Demo interactivo
            </p>
            <Demo />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Datos estructurados para buscadores y asistentes de IA. Solo describe lo que ya está
 * visible en la página (servicios, productos, contacto): nada que no se muestre aquí.
 * Complemento en lenguaje natural: /llms.txt.
 */
const SCHEMA_ORG = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://nasus.mx/#organizacion",
      name: "Nasus",
      alternateName: ["Nasus Assistant", "Nasus México"],
      // Para que buscadores e IA no nos confundan con el personaje de League of Legends.
      disambiguatingDescription: "Empresa mexicana de software e inteligencia artificial, creadora de Nasus Assistant. Sin relación con el personaje de videojuego del mismo nombre.",
      url: "https://nasus.mx",
      logo: "https://nasus.mx/android-chrome-512x512.png",
      image: "https://nasus.mx/og-image.png",
      email: "contacto@nasus.mx",
      // Perfiles oficiales comprobados: así Google liga la marca con sus redes y no con el videojuego.
      sameAs: ["https://www.linkedin.com/company/nasus-agency", "https://www.facebook.com/people/Nasus/61592701202448/"],
      description:
        "Diseñamos, construimos e integramos software, IA y automatización en los sistemas de nuestros clientes.",
      areaServed: [{ "@type": "Country", name: "México" }, { "@type": "Place", name: "Latinoamérica" }],
      knowsAbout: [
        "Desarrollo de software a la medida", "Páginas web y aplicaciones", "CRM con inteligencia artificial",
        "Agentes de IA para WhatsApp", "Automatización de procesos", "Procesamiento de documentos con IA",
        "Asistentes de voz", "Integraciones de sistemas",
      ],
      contactPoint: [{
        "@type": "ContactPoint",
        contactType: "sales",
        telephone: "+52-33-2962-1602",
        url: "https://wa.me/523329621602",
        availableLanguage: ["es", "en"],
        areaServed: "MX",
      }],
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Servicios de Nasus",
        itemListElement: [
          ...buildCategories.map((c) => ({ title: c.title, desc: c.desc })),
          { title: "Nasus Assistant", desc: "Asistente de negocio por WhatsApp: inventario, pedidos, cobros, citas y recordatorios por texto, audio o foto, con tablero, Excel y PDF. Prueba gratis de 5 días." },
          { title: "Agentes IA para WhatsApp", desc: "Califican leads, registran oportunidades, crean requerimientos y escalan a una persona." },
          { title: "CRM Agentic", desc: "CRM que se actualiza solo con cada conversación, propuesta y cambio comercial." },
          { title: "Validador de documentos", desc: "Extrae y valida documentos de identidad, académicos, facturas y fotografías con IA." },
        ].map((item) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name: item.title, description: item.desc, provider: { "@id": "https://nasus.mx/#organizacion" } },
        })),
      },
    },
    {
      // Nombre del sitio que Google muestra junto al ícono en los resultados.
      "@type": "WebSite",
      "@id": "https://nasus.mx/#sitio",
      name: "Nasus",
      alternateName: ["Nasus Assistant", "Nasus México", "nasus.mx"],
      url: "https://nasus.mx",
      inLanguage: "es-MX",
      publisher: { "@id": "https://nasus.mx/#organizacion" },
    },
  ],
};

/** Número de WhatsApp de Nasus, tal como se muestra en pantalla. */
const WHATSAPP_DISPLAY = "+52 33 2962 1602";

/** Nasus Intelligence: experiencia interactiva en su propio subdominio. */
const MUNDO_URL = "https://mundo.nasus.lat";

/**
 * Módulos de la página. La landing ya no es un scroll largo: cada módulo es una
 * pantalla corta y el menú fijo cambia entre ellos (ver SiteShell).
 */
const MODULES = [
  { id: "inicio", label: "Inicio", hint: "Qué hacemos y en cuánto tiempo" },
  { id: "productos", label: "Productos", hint: "Nasus Assistant, agentes de WhatsApp y más" },
  { id: "servicios", label: "Servicios", hint: "Qué construimos y por qué" },
  { id: "casos", label: "Casos", hint: "Proyectos en producción" },
  { id: "proceso", label: "Proceso", hint: "Cómo trabajamos" },
  { id: "contacto", label: "Contacto", hint: "Cuéntanos qué necesitas" },
];

/** Secciones internas → módulo que las contiene (para enlaces como #construimos). */
const MODULE_ALIASES: Record<string, string> = {
  agentes: "productos",
  problema: "servicios",
  construimos: "servicios",
  porque: "proceso",
};

/** Banda de la promoción vigente (nada fuera de fechas). */
function BandaPromoVigente() {
  const promo = promocionVigente();
  if (!promo) return null;
  return (
    <BandaPromo
      emoji={promo.emoji}
      etiqueta={promo.etiqueta}
      hasta={promo.hasta}
      hastaTexto={promo.hastaTexto}
      descuento={descuentoLanzamiento("basica", precioBasica())}
      precio={mxn(precioBasica())}
    />
  );
}

/** El precio de lanzamiento termina solo: la página se regenera cada hora. */
export const revalidate = 3600;

export default function LandingPage() {
  return (
    <div className="site-modules bg-[#050508] text-white min-h-screen relative">
      <SiteChrome />
      <SpaceSketch />
      <BandaPromoVigente />

      <SiteShell
        modules={MODULES}
        aliases={MODULE_ALIASES}
        whatsappUrl={WHATSAPP_URL}
        whatsappDisplay={WHATSAPP_DISPLAY}
        mundoUrl={MUNDO_URL}
        panels={{
          inicio: (
            <div>
      {/* ── Hero: Nasus Assistant (producto principal) ─────────────────── */}
      {/* data-hero excluye este bloque del dissolve por scroll: su entrada es
          una animación de carga escalonada, no de viewport. Ver globals.css. */}
      <section
        data-hero
        className="relative flex flex-col justify-center pt-12 pb-14 md:pt-16 md:pb-20 overflow-clip"
      >
        <div className="relative mx-auto w-full max-w-6xl px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-center lg:gap-12 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-16">
          <div className="relative">
            <p
              data-reveal
              className="mb-5 font-pixel text-[11px] uppercase tracking-[0.22em] text-[#00f2ff] max-md:text-[10px] max-md:tracking-[0.16em]"
            >
              Nasus Assistant <span className="text-zinc-600">|</span> <span className={GOLD}>CRM con IA por WhatsApp</span>
            </p>

            <h1
              data-reveal
              style={{ ["--reveal-delay" as string]: "0.08s" }}
              className="font-display font-extrabold text-white leading-[1.05] max-md:leading-[1.12] text-[clamp(38px,5.2vw,68px)] max-md:text-[clamp(32px,9vw,44px)] text-balance"
            >
              Tu negocio,{" "}
              <span className={`relative inline-block ${GOLD}`}>
                en un mensaje.
                {/* Subrayado a lápiz: se dibuja solo al cargar. */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 340 14"
                  preserveAspectRatio="none"
                  className="absolute left-0 -bottom-2 h-[12px] w-full md:h-[16px]"
                  fill="none"
                >
                  <path
                    className="pencil-draw"
                    pathLength={1}
                    d="M2 9 C 60 3, 112 13, 172 7 S 290 12, 338 5"
                    stroke="#00f2ff"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p
              data-reveal
              style={{ ["--reveal-delay" as string]: "0.18s" }}
              className="mt-7 max-w-[540px] font-mono text-[15px] leading-[1.85] text-white/70 max-md:text-[14px]"
            >
              Le escribes o le mandas un audio, como a un empleado, y lleva tu inventario,
              pedidos, cobros y citas. Tablero, Excel y PDF cuando los necesites.
            </p>

            <div
              data-reveal
              style={{ ["--reveal-delay" as string]: "0.26s" }}
              className="mt-8 flex flex-wrap gap-3 max-md:flex-col"
            >
              <Link href="/asistente" data-cta-location="hero_asistente" className="mi-cta mi-press rounded-lg bg-[#00f2ff] px-7 py-4 text-center font-mono text-[14px] font-bold text-[#050508] transition-colors hover:bg-white">
                Probar gratis <span aria-hidden="true" className="mi-flecha">→</span>
              </Link>
              <Link href={DETALLE_PLANES_PATH} data-cta-location="hero_asistente" className="mi-cta mi-press rounded-lg border border-[#c4a882]/60 px-7 py-4 text-center font-mono text-[14px] font-bold text-[#c4a882] transition-colors hover:border-[#c4a882] [--mi-brillo:transparent]">
                Ver planes <span aria-hidden="true" className="mi-flecha">→</span>
              </Link>
            </div>

            <div
              data-reveal
              style={{ ["--reveal-delay" as string]: "0.32s" }}
              className="mt-5 max-w-[560px]"
            >
              <PreciosAsistente />
            </div>
          </div>

          <div className="relative z-20 mt-12 lg:mt-0">
            <OrbitSketch className="pointer-events-none absolute left-1/2 top-1/2 hidden w-[560px] -translate-x-1/2 -translate-y-1/2 opacity-50 lg:block" />
            <ChatAsistente />
          </div>
        </div>
      </section>

      {/* ── La agencia: soluciones a la medida ─────────────────────────── */}
      <section className="pb-16 md:pb-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="border-t border-white/10 pt-12 md:pt-16">
            <p className={`${GOLD} mb-5 font-pixel text-[11px] uppercase tracking-[0.22em] max-md:text-[10px]`}>
              Nasus · tecnología artesanal
            </p>
            <h2 className="font-display text-[clamp(26px,3.4vw,44px)] font-extrabold leading-[1.1] text-white text-balance">
              ¿Necesitas algo a la medida? <span className={GOLD}>Menos trabajo manual, más clientes atendidos.</span>
            </h2>
            <p className="mt-6 max-w-[600px] font-mono text-[14px] leading-[1.9] text-white/65">
              Agentes de IA que atienden al instante y automatizan lo manual, conectados a tus
              sistemas. Listos en semanas, no en medio año.
            </p>
            <div className="mt-8">
              <ContactoHero />
            </div>
            <div className="mt-10 max-md:hidden flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[10px] sm:text-xs text-zinc-600 uppercase tracking-[0.2em]">
              {CAPABILITIES.map((c, i) => (
                <span key={c} className="flex items-center gap-3">
                  {i > 0 && (
                    <span className="text-zinc-800" aria-hidden="true">
                      ·
                    </span>
                  )}
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <BlogReciente />

      {/* ── Mundo Nasus: acceso visible, no solo en el pie ──────────────── */}
      <section className="pb-16 md:pb-24">
        <div className="mx-auto max-w-6xl px-6">
          <a
            href={MUNDO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group block rounded-2xl border border-[#00f2ff]/30 bg-[#00f2ff]/[0.03] p-6 md:p-10 transition-colors hover:border-[#00f2ff]/70"
          >
            <p className="font-mono text-[11px] tracking-[0.3em] uppercase text-[#00f2ff] mb-3">
              Nasus Intelligence
            </p>
            <h2 className="font-display text-2xl md:text-4xl font-bold text-white mb-3 text-balance">
              Entra al mundo Nasus
            </h2>
            <p className="text-zinc-400 max-w-xl leading-relaxed mb-6">
              Un laboratorio interactivo donde ves la IA, la automatización y
              WhatsApp funcionando, no solo descritos.
            </p>
            <span className="font-mono text-sm text-[#c4a882] transition-colors group-hover:text-[#00f2ff]">
              Entrar al mundo ↗
            </span>
          </a>
        </div>
      </section>
            </div>
          ),
          productos: (
            <div>
      {/* ── 2. PRODUCTOS EN PRODUCCIÓN ─────────────────────────────── */}
      <section id="productos" className={SECTION}>
        <div className="max-w-5xl mx-auto">
          <p data-reveal className={EYEBROW}>Productos en producción</p>
          <h2 data-dissolve className="text-3xl md:text-4xl font-bold text-white mb-4 max-w-2xl text-balance">
            Ya construimos soluciones que puedes usar hoy.
          </h2>
          <p data-dissolve className="text-zinc-500 mb-16 max-w-xl">
            Productos funcionales listos para integrarse a operaciones reales.
          </p>

          {/* Sin data-dissolve a propósito: los rangos `entry`/`exit` se miden
              en % de la altura del propio elemento, y estas tarjetas llevan
              demo dentro (600–900px). El fundido tardaría cientos de píxeles
              de scroll en resolverse y se leería como contenido a medio cargar.
              El dissolve se aplica a bloques de altura de párrafo o de fila. */}
          <div className="flex flex-col gap-8 max-md:gap-10">
            {FLAGSHIPS.map((tool) => (
              <ProductCard key={tool.id} tool={tool} variant="flagship" />
            ))}

            {/* El validador va solo en su fila porque lleva demo y necesita las
                dos columnas; los otros dos comparten fila en desktop. */}
            {COMPACT.map((tool) =>
              tool.Demo ? (
                <ProductCard key={tool.id} tool={tool} variant="compact" />
              ) : null,
            )}
            <div className="grid md:grid-cols-2 gap-6 max-md:gap-8">
              {COMPACT.filter((tool) => !tool.Demo).map((tool) => (
                <ProductCard key={tool.id} tool={tool} variant="compact" />
              ))}
            </div>
          </div>
        </div>
      </section>
            </div>
          ),
          servicios: (
            <div>
      {/* ── 3. EL PROBLEMA ─────────────────────────────────────────── */}
      <section id="problema" className={SECTION}>
        <div className="max-w-5xl mx-auto">
          <p data-reveal className={EYEBROW}>El problema</p>
          <h2 data-dissolve className="text-3xl md:text-4xl font-bold text-white mb-16 max-w-xl text-balance">
            Tu equipo técnico está saturado. Los proyectos se acumulan.
          </h2>
          <div data-reveal-group className="grid md:grid-cols-3 gap-6 max-md:gap-4">
            {painPoints.map((p) => (
              <div data-reveal key={p.n} className={`${BORDER} p-6 md:p-8 rounded-xl`}>
                <div className={`${GOLD} text-3xl font-bold font-mono mb-5`}>{p.n}</div>
                <h3 className="text-white font-semibold text-lg mb-3">{p.title}</h3>
                <p className="text-zinc-400 leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 4. QUÉ CONSTRUIMOS ─────────────────────────────────────── */}
      <section id="construimos" className={SECTION}>
        <div className="max-w-5xl mx-auto">
          <p data-reveal className={EYEBROW}>Qué construimos</p>
          <h2 data-dissolve className="text-3xl md:text-4xl font-bold text-white mb-16 max-w-xl text-balance">
            Lo que podemos construir contigo.
          </h2>
          <div data-reveal-group className="border-t border-zinc-900">
            {buildCategories.map(({ n, title, desc }) => (
              <div
                data-reveal
                key={n}
                className="grid md:grid-cols-[1.1fr_1fr] gap-x-12 gap-y-3 py-8 md:py-10 border-b border-zinc-900 transition-[padding-left,border-color] duration-500 hover:pl-4 hover:border-[#00f2ff]/40"
              >
                <div className="flex items-baseline gap-3 md:gap-5">
                  <span className={`${GOLD} font-mono text-sm flex-shrink-0`}>{n}</span>
                  <h3 className="text-white text-xl md:text-3xl font-bold leading-tight">
                    {title}
                  </h3>
                </div>
                <p className="text-zinc-400 leading-relaxed text-sm md:text-base md:pt-2 pl-10 md:pl-0">
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
            </div>
          ),
          casos: (
            <div>
      {/* ── 5. CASOS REALES ────────────────────────────────────────── */}
      <section id="casos" className={SECTION}>
        <div className="max-w-5xl mx-auto">
          <p data-reveal className={EYEBROW}>Casos reales</p>
          <h2 data-dissolve className="text-3xl md:text-4xl font-bold text-white mb-4 max-w-xl text-balance">
            Proyectos en producción.
          </h2>
          <p data-dissolve className="text-zinc-500 mb-16 max-w-xl">
            Sistemas que diseñamos, construimos y lanzamos.
          </p>

          <div className="flex flex-col gap-16 md:gap-20">
            {cases.map((c, i) => (
              <article
                key={c.id}
                className="grid md:grid-cols-2 gap-6 md:gap-12 items-center"
              >
                {/* Visual */}
                <div
                  data-cursor-view
                  className={`case-reveal ${i % 2 === 1 ? "md:order-2" : ""}`}
                  style={{ ["--reveal-delay" as string]: `${i * 0.08}s` }}
                >
                  <div
                    className={`${BORDER} rounded-2xl overflow-hidden bg-[#c4a882]/[0.03] aspect-[16/10] relative transition-[transform,border-color,box-shadow] duration-700 hover:-translate-y-2 hover:border-[#00f2ff]/60`}
                  >
                    {c.image ? (
                      <Image
                        src={c.image}
                        alt={`Captura del proyecto ${c.name}`}
                        fill
                        sizes="(min-width: 768px) 50vw, 100vw"
                        // Las capturas no comparten proporción (1.23–2.04) y el
                        // panel es 16/10: anclamos arriba para que el recorte se
                        // coma el pie de página y no el encabezado del sitio.
                        className="object-cover object-top"
                      />
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                        <span className="font-mono text-sm sm:text-base text-zinc-400 break-all">
                          {c.domain}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-zinc-700">
                          En producción
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Contenido */}
                <div
                  data-reveal
                  style={{ ["--reveal-delay" as string]: `${0.12 + i * 0.08}s` }}
                  className={i % 2 === 1 ? "md:order-1" : ""}
                >
                  <p className={`${CYAN} text-[11px] font-mono tracking-[0.25em] uppercase mb-4`}>
                    {c.category}
                  </p>
                  <h3 className="text-white font-bold text-2xl md:text-3xl mb-4 max-md:mb-5">
                    {c.name}
                  </h3>
                  {c.delivery && (
                    <p className={`${GOLD} inline-block font-mono text-[11px] tracking-[0.18em] uppercase border border-[#c4a882]/40 rounded-full px-3 py-1 mb-4`}>
                      {c.delivery}
                    </p>
                  )}
                  <p className="text-zinc-300 leading-relaxed mb-3 max-md:mb-5">{c.desc}</p>
                  {/* Segunda línea y stack: metadata secundaria, solo desktop.
                      En móvil el caso queda en imagen → nombre → desc → link. */}
                  {c.note && (
                    <p className="max-md:hidden text-zinc-500 text-sm leading-relaxed mb-3">
                      {c.note}
                    </p>
                  )}
                  {c.stack.length > 0 && (
                    <div className="max-md:hidden flex flex-wrap gap-1.5 mt-5 mb-6">
                      {c.stack.map((s) => (
                        <span
                          key={s}
                          className="text-[10px] font-mono text-zinc-500 border border-zinc-800 px-2 py-0.5 rounded"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                  <a
                    href={c.href}
                    data-wa={c.href === WHATSAPP_ASSISTANT ? "demo" : undefined}
                    {...(c.external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                    className={`${GOLD} inline-flex items-center gap-2 text-sm font-mono border-b border-transparent hover:border-[#c4a882] transition-colors mt-2`}
                  >
                    {c.cta}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
            </div>
          ),
          proceso: (
            <div>
      {/* ── 6. CÓMO TRABAJAMOS ─────────────────────────────────────── */}
      <section className={SECTION}>
        <div className="max-w-5xl mx-auto">
          <p data-reveal className={EYEBROW}>Cómo trabajamos</p>
          <h2 data-dissolve className="text-3xl md:text-4xl font-bold text-white mb-16 text-balance">
            Proceso directo. Sin fricción.
          </h2>
          <div>
            {steps.map((s) => (
              <div
                data-dissolve
                key={s.n}
                className="flex gap-4 md:gap-6 py-6 md:py-8 border-b border-zinc-900 items-start"
              >
                <span className={`${GOLD} font-mono text-lg md:text-xl font-bold flex-shrink-0 w-8 md:w-10 pt-0.5`}>
                  {s.n}
                </span>
                <div>
                  <h3 className="text-white font-semibold text-base md:text-lg mb-1 md:mb-2">{s.title}</h3>
                  <p className="text-zinc-400 leading-relaxed text-sm md:text-base">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 7. POR QUÉ NASUS ───────────────────────────────────────── */}
      <section className={SECTION}>
        <div className="max-w-5xl mx-auto">
          <p data-reveal className={EYEBROW}>Por qué Nasus</p>
          <h2 data-dissolve className="text-3xl md:text-4xl font-bold text-white mb-12 text-balance">
            Quien define la solución es quien la construye.
          </h2>

          
          <div className="grid md:grid-cols-3 gap-8 max-md:gap-6">
            {differentiators.map((d) => (
              <div data-dissolve key={d.title}>
                <div className={`${GOLD} text-2xl font-bold mb-4 md:mb-5`}>→</div>
                <h3 className="text-white font-semibold text-base md:text-lg mb-2 md:mb-3">{d.title}</h3>
                <p className="text-zinc-400 leading-relaxed text-sm md:text-base">{d.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
            </div>
          ),
          contacto: (
            <div>
      {/* ── 8. CTA / CONTACTO ──────────────────────────────────────── */}
      {/* data-dissolve-keep: entra con dissolve, pero no se desvanece al salir.
          Es el último bloque del documento. Ver globals.css. */}
      <section id="contacto" data-dissolve-keep className={SECTION}>
        <div className="max-w-2xl mx-auto">
          {/* Único numeral que desaparece del todo ≤768px. */}
          <p data-reveal className={EYEBROW}>Contacto</p>
          <h2
            data-reveal
            style={{ ["--reveal-delay" as string]: "0.1s" }}
            className="font-display font-bold text-white leading-[1.15] text-[clamp(38px,6.5vw,76px)] max-md:text-[clamp(28px,8vw,40px)] mb-5 max-md:mb-6"
          >
            <span className="block">Tu problema.</span>
            <span className={`block ${CYAN}`}>Nuestro código.</span>
          </h2>
          <p
            data-reveal
            style={{ ["--reveal-delay" as string]: "0.2s" }}
            className="font-mono text-[15px] max-md:text-[13px] text-white/60 mb-10 max-md:mb-12"
          >
            Cuéntanos el problema. Nosotros vemos la parte técnica.
          </p>
          <ContactForm />
          <div className="mt-10 rounded-xl border border-zinc-800 p-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-zinc-600 mb-2">
              O escríbenos directo por WhatsApp
            </p>
            <a
              href={WHATSAPP_URL}
              data-cta-location="contacto"
              target="_blank"
              rel="noopener noreferrer"
              className="font-display text-2xl md:text-3xl font-bold text-white transition-colors hover:text-[#c4a882]"
            >
              {WHATSAPP_DISPLAY}
            </a>
          </div>
          <div className="mt-12 pt-8 border-t border-zinc-900">
            <p className="text-zinc-600 text-xs font-mono uppercase tracking-widest mb-4">
              Síguenos
            </p>
            <SocialIcons />
          </div>
        </div>
      </section>
            </div>
          ),
        }}
        footer={
      <footer className="py-10 pb-20 md:pb-10 px-6 border-t border-zinc-900">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 mb-8 pb-8 border-b border-zinc-900/50">
            <div>
              <Logo tone="dark" />
              <p className="text-zinc-600 text-xs mt-3 max-w-xs">
                Software, IA y automatización conectados a tu operación.
              </p>
              <div className="mt-4 flex flex-wrap items-start gap-3">
              <a
                href="https://www.mercadopago.com.mx/partners/developers/es"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block transition-opacity hover:opacity-90"
                aria-label="Desarrollador certificado en Mercado Pago Checkout Pro"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/insignia-checkout-pro.svg"
                  alt="Certificado Checkout Pro, Mercado Pago Developers"
                  width={138}
                  height={100}
                  className="h-20 w-auto"
                  loading="lazy"
                />
              </a>
              {/* Meta no da insignia a los Tech Providers (la de «Business Partner» es solo para socios): sello propio, sin su logo. */}
              <a
                href="https://developers.facebook.com/docs/whatsapp/solution-providers/get-started-for-tech-providers"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-20 flex-col justify-center rounded-lg border border-zinc-700 px-3 transition-colors hover:border-zinc-500"
                aria-label="Proveedor de tecnología de la plataforma de WhatsApp Business de Meta"
              >
                <span className="font-pixel text-[9px] uppercase tracking-[.18em] text-[#25D366]">Tech Provider</span>
                <span className="mt-1 text-[11px] leading-tight text-zinc-300">WhatsApp Business<br />Platform · Meta</span>
              </a>
              {/* Nasus Assistant se paga con tarjeta o Link (Stripe), PayPal y Mercado Pago: marca de PayPal sin alterar, sobre fondo blanco. */}
              <Link
                href="/asistente/planes"
                className="inline-flex h-20 flex-col justify-center rounded-lg border border-zinc-700 px-3 transition-colors hover:border-zinc-500"
                aria-label="Aceptamos pagos con tarjeta o Link, PayPal y Mercado Pago"
              >
                <span className="font-pixel text-[9px] uppercase tracking-[.18em] text-[#c4a882]">Pagos</span>
                <span className="mt-1 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/paypal-mark.png" alt="PayPal" width={83} height={96} className="h-6 w-auto" loading="lazy" />
                  </span>
                  <span className="text-[11px] leading-tight text-zinc-300">Tarjeta o Link,<br />PayPal y Mercado Pago</span>
                </span>
              </Link>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <a
                href={WHATSAPP_URL}
                data-cta-location="footer"
                target="_blank"
                rel="noopener noreferrer"
                className="text-white text-base hover:text-[#c4a882] transition-colors font-mono"
              >
                WhatsApp {WHATSAPP_DISPLAY} →
              </a>
              <a
                href="mailto:contacto@nasus.mx"
                className="text-zinc-500 text-xs hover:text-zinc-300 transition-colors font-mono"
              >
                contacto@nasus.mx
              </a>
            </div>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <a
              href={MUNDO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group"
            >
              <p className="text-xs font-mono text-zinc-600 mb-1">NASUS INTELLIGENCE</p>
              <p className={`${GOLD} text-sm font-mono group-hover:text-[#00f2ff] transition-colors`}>
                Entrar al mundo →
              </p>
            </a>
            <div className="flex flex-col items-start gap-4 md:items-end">
              <SocialIcons />
              <nav aria-label="Información legal" className="flex flex-wrap gap-x-4 gap-y-2 font-mono text-xs text-zinc-600">
                <Link href="/crm-para-whatsapp" prefetch={false} className="transition-colors hover:text-zinc-400">CRM para WhatsApp</Link>
                <Link href="/articulos" prefetch={false} className="transition-colors hover:text-zinc-400">Blog</Link>
                <a href="/guia" className="transition-colors hover:text-zinc-400">Guía</a>
                <a href="/investigacion/laberinto-de-nasus" className="transition-colors hover:text-zinc-400">Investigación</a>
                <a href="/en" lang="en" hrefLang="en" className="transition-colors hover:text-zinc-400">English</a>
                <a href="/privacidad" className="transition-colors hover:text-zinc-400">Privacidad</a>
                <a href="/terminos" className="transition-colors hover:text-zinc-400">Términos</a>
              </nav>
            </div>
          </div>
        </div>
      </footer>
        }
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SCHEMA_ORG) }}
      />
    </div>
  );
}
