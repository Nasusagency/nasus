/* eslint-disable @next/next/no-html-link-for-pages -- ver app/guia/GuiaFrame.tsx */
import type { Metadata } from "next";
import GuiaFrame from "@/app/guia/GuiaFrame";
import { AUTORES_PERSONAS, INVESTIGACION, PUBLICADA, URL_ESTUDIO } from "@/lib/guia/investigacion";

export const metadata: Metadata = {
  title: "Laberinto de Nasus: cómo navegan los agentes de IA un sitio web",
  description: INVESTIGACION.definicion,
  alternates: { canonical: "/investigacion/laberinto-de-nasus" },
  robots: PUBLICADA ? undefined : { index: false, follow: false },
  openGraph: { title: "Laberinto de Nasus", description: INVESTIGACION.definicion, url: URL_ESTUDIO, type: "article" },
};

const H2 = "mt-12 border-t border-zinc-900 pt-8 font-display text-xl font-semibold text-zinc-100 sm:text-2xl";
const P = "mt-4 text-[15px] leading-7 text-zinc-300";
const UL = "mt-4 list-disc space-y-2 pl-5 text-[15px] leading-7 text-zinc-300 marker:text-[#c4a882]";

const ld = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "Laberinto de Nasus",
  description: INVESTIGACION.definicion,
  inLanguage: "es-MX",
  datePublished: INVESTIGACION.inicio,
  dateModified: INVESTIGACION.actualizado,
  url: URL_ESTUDIO,
  mainEntityOfPage: URL_ESTUDIO,
  license: INVESTIGACION.licencia.url,
  author: [
    { "@type": "Organization", name: "Nasus Agency", url: "https://nasus.mx" },
    ...AUTORES_PERSONAS.map((a) => ({ "@type": "Person", name: a.nombre, ...(a.url ? { url: a.url } : {}) })),
  ],
  publisher: { "@type": "Organization", name: "Nasus Agency", url: "https://nasus.mx" },
};

export default function LaberintoPage() {
  const autores = ["Nasus Agency", ...AUTORES_PERSONAS.map((a) => a.nombre)].join(" · ");
  return <GuiaFrame>
    <p className="font-mono text-[11px] tracking-[.2em] text-[#c4a882] uppercase">Investigación · Estudio en curso</p>
    <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">Laberinto de Nasus</h1>
    <p className="mt-4 text-base leading-7 text-zinc-300">{INVESTIGACION.definicion}</p>
    <p className="mt-4 font-mono text-xs text-zinc-500">Por {autores} · Inicio: <time dateTime={INVESTIGACION.inicio}>23 de noviembre de 2026</time> · Versión {INVESTIGACION.version}</p>
    <p className="mt-6 rounded-lg border border-zinc-800 bg-zinc-950/60 p-4 text-sm leading-6 text-zinc-400"><strong className="text-zinc-200">Estado:</strong> estudio en curso hasta enero de 2027. Abajo van los resultados de los primeros 22 días; son preliminares y cada actualización queda fechada en el historial.</p>

    <h2 className={H2}>Pregunta e hipótesis</h2>
    <p className={P}>Cada vez más personas le piden a un asistente de IA que busque un proveedor, compare opciones o resuelva una duda. Ese asistente visita sitios web, pero casi nadie sabe qué hace una vez dentro.</p>
    <p className={P}>Hipótesis: la ruta que elige un agente, y las rutas que pide sin que existan, revelan lo que buscaba, sin necesidad de preguntarle nada.</p>

    <h2 className={H2}>Qué se montó</h2>
    <ul className={UL}>
      <li>Una <a className="text-[#c4a882] underline-offset-4 hover:underline" href="/guia">guía</a> en nasus.mx con la información pública de Nasus: empezó con 51 páginas y hoy tiene 62, algunas cuya ruta ya es una pregunta (por ejemplo, cuánto cuesta un agente de WhatsApp). Es el mismo contenido para personas y agentes.</li>
      <li>El archivo <a className="text-[#c4a882] underline-offset-4 hover:underline" href="/llms.txt">llms.txt</a>, el <a className="text-[#c4a882] underline-offset-4 hover:underline" href="/robots.txt">robots.txt</a> y el <a className="text-[#c4a882] underline-offset-4 hover:underline" href="/sitemap.xml">sitemap</a>, que los agentes suelen leer primero.</li>
      <li>Un registro de cada petición a la guía y a esos archivos, y de las rutas inexistentes (404) de todo el sitio.</li>
    </ul>

    <h2 className={H2}>Qué se registra y qué no</h2>
    <ul className={UL}>
      <li>Se registra: fecha y hora, ruta pedida, código de respuesta, tipo de visitante y nombre del agente según el user agent que declara, página de origen dentro de la guía y dominio de procedencia.</li>
      <li>No se guarda la dirección IP: solo un código derivado de IP y día que cambia cada día y permite contar visitantes distintos, no seguirlos.</li>
      <li>Desde el 8 de diciembre de 2026 la guía tiene un <a className="text-[#c4a882] underline-offset-4 hover:underline" href="/buscar">buscador</a>. La consulta se guarda sin correos, teléfonos, números largos ni enlaces, con máximo 200 caracteres, y nunca se muestra a otros visitantes.</li>
    </ul>

    <h2 className={H2}>Dos tipos de visita de IA</h2>
    <ul className={UL}>
      <li><strong className="text-zinc-200">Rastreadores:</strong> GPTBot, ClaudeBot, OAI-SearchBot o el de Meta leen la web para indexarla o entrenar modelos. Nadie les pidió esa visita.</li>
      <li><strong className="text-zinc-200">Agentes de usuario:</strong> ChatGPT-User, Claude-User o Perplexity-User entran porque una persona le preguntó algo a su IA en ese momento. Es la única visita de IA que puede revelar una intención.</li>
    </ul>

    <h2 className={H2}>Resultados preliminares (23 de noviembre al 14 de diciembre de 2026)</h2>
    <ul className={UL}>
      <li>De 9,995 peticiones registradas, 936 fueron de IA (9 %). Las de personas con navegador fueron 16 % y las de buscadores 21 %; el resto, otros bots y herramientas.</li>
      <li>Los rastreadores de IA siguen la estructura de enlaces: ClaudeBot pidió 66 rutas distintas, el rastreador de Meta 65 y GPTBot 49. OAI-SearchBot casi solo pidió robots.txt y el sitemap.</li>
      <li>La IA casi no pide rutas que no existen. Ninguna pidió las rutas sensor (/pricing, /servicios, /about, /docs, /blog); el único 404 de IA fue /meta.json, dos veces, de ChatGPT.</li>
      <li>Hubo tres sesiones de agentes de usuario, todas de ChatGPT. Las del 23 y el 30 de noviembre fueron pruebas del propio equipo y no cuentan como tráfico de terceros. La del 8 de diciembre (30 peticiones) es la primera de un tercero: recorrió casi toda la sección de Nasus Assistant (planes y precios, prueba gratis, páginas por tipo de negocio) y terminó en contacto.</li>
      <li>Una sola sesión de un tercero todavía no es una tendencia. Lo que sí muestran los datos: casi todo el tráfico de IA son rastreadores, y ya se puede separar y leer, paso por paso, la visita que una IA hace por encargo de una persona.</li>
    </ul>

    <h2 className={H2}>Estrategia comercial: leer la demanda que pide el agente</h2>
    <p className={P}>Un agente de IA casi nunca llena un formulario ni deja un comentario. Lo que sí deja es su ruta. El laberinto convierte esa ruta en lo mismo que pasa en el mostrador de una tienda: si muchos clientes preguntan por un producto que se acabó, se surte porque hay demanda. Aquí pasa igual, pero en la página web y con agentes.</p>
    <p className={P}>Un ejemplo inventado para explicarlo: una frutería con tres puertas en su sitio (aguacate, mandarina y ajo). Las frutas solo ilustran la idea; en otro negocio serían sus productos, servicios o preguntas.</p>
    <ul className={UL}>
      <li><strong className="text-zinc-200">Lo que se pide y no existe.</strong> Una persona le dice a su IA: «búscame quién venda mandarina». El sitio nunca ha tenido mandarina, pero el registro muestra al agente pidiéndola una y otra vez. Esa ruta inexistente es demanda que todavía no se atiende.</li>
      <li><strong className="text-zinc-200">Qué tan lejos llega.</strong> Si el sitio tiene una ruta para cada variedad de aguacate y el agente baja hasta la de aguacate Hass, no solo quería aguacate: quería Hass. La profundidad de la ruta dice qué tan específica era la necesidad.</li>
      <li><strong className="text-zinc-200">Lo que nadie pide.</strong> Una puerta que ningún agente abre (el ajo, en el ejemplo) también es un dato: ahí no hay demanda de momento.</li>
    </ul>
    <p className={P}>El primer caso ya está en los datos: la sesión del 8 de diciembre no entró a una página general, bajó por la sección de Nasus Assistant hasta las páginas por tipo de negocio (tiendas, citas y consultorios, distribuidoras), revisó planes y prueba gratis, y terminó en contacto. Ese camino dice qué estaba buscando sin que nadie lo escribiera en un formulario.</p>
    <p className={P}>Para usarlo en otro negocio, el sitio se diseña con puertas que tengan nombres claros (por producto, variedad, tipo de cliente o pregunta) y se registran también las rutas que no existen. Es barato de montar: páginas estáticas con información que ya es pública y un registro de peticiones.</p>

    <h2 className={H2}>Qué se analiza</h2>
    <ul className={UL}>
      <li>Ramas de la guía más visitadas.</li>
      <li>Rutas que piden y no existen (por ejemplo una página de precios): la señal más reveladora.</li>
      <li>Qué agentes entran y si siguen la estructura de la guía.</li>
      <li>Caminos de una página a otra y en qué punto dejan de pedir páginas.</li>
    </ul>

    <h2 className={H2}>Limitaciones conocidas</h2>
    <ul className={UL}>
      <li>El tipo de visitante se deduce del user agent, que cualquiera puede declarar o falsear; es una señal, no una prueba.</li>
      <li>Un agente que deja de pedir páginas no necesariamente &ldquo;se rindió&rdquo;: pudo irse a buscar a otro lado.</li>
      <li>Muchos agentes abren varias páginas casi a la vez, por lo que el camino no siempre es lineal.</li>
      <li>Si el agente no tiene búsqueda web activa, responde de memoria y no deja rastro.</li>
      <li>Al ser un solo sitio, los resultados pueden no generalizar a otros.</li>
    </ul>

    <h2 className={H2}>Cómo replicarlo</h2>
    <p className={P}>El diseño es simple: contenido estático real, enlaces con nombres descriptivos, una salida en cada página y un registro de peticiones que cuente también los 404. No se necesita un servicio especial.</p>

    <h2 className={H2}>Cómo citar y reutilizar</h2>
    <p className={P}>Licencia: <a className="text-[#c4a882] underline-offset-4 hover:underline" href={INVESTIGACION.licencia.url} rel="license">{INVESTIGACION.licencia.nombre}</a>; se puede reutilizar citando la fuente.</p>
    <p className="mt-4 rounded-lg border border-zinc-800 bg-zinc-950/60 p-4 font-mono text-xs leading-6 text-zinc-400">{autores}. «Laberinto de Nasus: cómo navegan los agentes de IA un sitio web» (estudio en curso, versión {INVESTIGACION.version}). 23 de noviembre de 2026. {URL_ESTUDIO}</p>

    <h2 className={H2}>Historial de cambios</h2>
    <ul className={UL}>
      <li><time dateTime="2026-11-23">2026-11-23</time> · Versión 0.1: planteamiento, metodología y registro activo. Sin resultados.</li>
      <li><time dateTime="2026-12-08">2026-12-08</time> · Versión 0.2: el estudio se llama Laberinto de Nasus; primeros resultados de 16 días, separación entre rastreadores y agentes de usuario, 11 páginas por pregunta y buscador. <a className="text-[#c4a882] underline-offset-4 hover:underline" href="/investigacion/laberinto-de-nasus/v0-2">Leer la versión 0.2</a>.</li>
      <li><time dateTime="2026-12-15">2026-12-15</time> · Versión 0.3: resultados de 22 días; la visita del 30 de noviembre se marca como prueba propia; primera sesión de un agente de usuario de un tercero (8 de diciembre); nueva sección «Estrategia comercial».</li>
    </ul>

    <h2 className={H2}>Contacto</h2>
    <p className={P}>Para comentarios o colaboración: <a className="text-[#c4a882] underline-offset-4 hover:underline" href="mailto:contacto@nasus.mx">contacto@nasus.mx</a>.</p>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
  </GuiaFrame>;
}
