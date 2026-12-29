/**
 * Audiencia: quién entró de verdad y qué hizo. Puro (sirve en el navegador, el servidor y las pruebas).
 *
 * Cada pieza tiene un solo papel: el blog es el contenido, el noticiero lo reparte por WhatsApp, y el
 * Laberinto estudia robots. Las personas se cuentan solo aquí.
 */

/** Tableros, panel y páginas con enlace secreto: no son audiencia y su dirección no se registra. */
const PRIVADAS = /^\/(admin|internal|cliente|propuesta|pagar|auth|login|baja|app|validador|facturas|fotos|f|n)(\/|$)/;
export const rutaPrivada = (ruta: string): boolean => PRIVADAS.test(ruta) || /^\/asistente\/[0-9a-f]{16,}/.test(ruta);

export const SECCIONES = ["Blog", "Nasus Assistant", "Inicio", "Guía", "Investigación", "Legal"] as const;
export type Seccion = (typeof SECCIONES)[number];
export function seccionDe(ruta: string): Seccion {
  if (ruta === "/") return "Inicio";
  if (/^\/articulos(\/|$)/.test(ruta)) return "Blog";
  if (/^\/(asistente|en|crm-para-whatsapp)(\/|$)/.test(ruta)) return "Nasus Assistant";
  if (/^\/investigacion(\/|$)/.test(ruta)) return "Investigación";
  if (/^\/(privacidad|terminos|eliminar-datos)(\/|$)/.test(ruta)) return "Legal";
  return "Guía";
}
export const slugDe = (ruta: string): string | null => /^\/articulos\/([a-z0-9-]{1,120})\/?$/.exec(ruta)?.[1] ?? null;

/** `?de=` en los enlaces que reparte Nasus: dice por dónde llegó esta visita aunque WhatsApp no lo diga. */
export const ORIGENES: Record<string, string> = { noticiero: "Noticiero de WhatsApp", compartido: "Alguien lo compartió" };

/** Fuente legible a partir del dominio que mandó a la persona. */
export function fuenteDe(host: string | null): string {
  if (!host) return "Directo";
  const h = host.toLowerCase().replace(/^www\./, "");
  if (h === "gemini.google.com") return "Gemini";
  if (/(^|\.)google\./.test(h)) return "Google";
  if (h === "bing.com" || h.endsWith(".bing.com")) return "Bing";
  if (h === "chatgpt.com" || h === "chat.openai.com") return "ChatGPT";
  if (h.includes("perplexity")) return "Perplexity";
  if (h === "claude.ai") return "Claude";
  if (/(^|\.)(facebook|instagram|threads)\.(com|net)$/.test(h)) return "Meta";
  if (h === "t.co" || h === "x.com" || h === "twitter.com") return "X";
  if (h === "linkedin.com" || h.endsWith(".linkedin.com") || h === "lnkd.in") return "LinkedIn";
  if (h === "tiktok.com" || h.endsWith(".tiktok.com")) return "TikTok";
  if (h === "whatsapp.com" || h.endsWith(".whatsapp.com") || h === "wa.me") return "WhatsApp";
  if (h === "nasus.mx" || h === "nasus.lat" || h.endsWith(".nasus.mx") || h.endsWith(".nasus.lat")) return "Sitio Nasus";
  return h;
}

const UTM: Array<[RegExp, string]> = [[/tiktok/, "TikTok"], [/^(meta|fb|ig)([_-]|$)|facebook|instagram/, "Meta"], [/google/, "Google"], [/linkedin/, "LinkedIn"], [/chatgpt|openai/, "ChatGPT"], [/whatsapp/, "WhatsApp"]];
/** Lo manda el navegador: solo letras, números y puntos, sin espacios (nadie escribe frases en el panel). */
const limpio = (t: string): string => t.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40);
/** Por dónde entró esta visita. Los anuncios van aparte de lo orgánico. */
export function origenDe(e: { de?: string | null; host?: string | null; utm?: string | null; anuncio?: boolean }): string {
  const propio = e.de ? ORIGENES[e.de] : undefined;
  if (propio) return propio;
  const u = e.utm?.trim().toLowerCase();
  const fuente = u ? UTM.find(([re]) => re.test(u))?.[1] ?? limpio(u) : fuenteDe(limpio(e.host ?? "") || null);
  return !e.anuncio ? fuente : fuente === "Directo" ? "Anuncio" : `Anuncio de ${fuente}`;
}

export type Evento = { event_type: string; session_id: string; landing_path: string | null; created_at: string; metadata: Record<string, string> | null };
export type NotaAudiencia = { personas: number; terminaron: number; pidieron: number; fuentes: Array<[string, number]> };
export type Audiencia = {
  personas: number; leyeronBlog: number; terminaron: number; pidieron: number; whatsapp: number;
  /** Cargas de página sin señal de persona: robots o gente que se fue de inmediato. */
  sinConfirmar: number;
  porDia: Array<[string, number]>; secciones: Array<[string, number]>; origenes: Array<[string, number]>; paginas: Array<[string, number]>;
  notas: Map<string, NotaAudiencia>;
};

const DIA_MX = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" });
export const diaMexico = (iso: string | Date): string => DIA_MX.format(new Date(iso));

/** Persona = HMAC de IP + día (o la sesión si no hay): quien vuelve otro día cuenta otra vez. */
const quien = (e: Evento) => e.metadata?.visitante || `s:${e.session_id}`;

export function resumirAudiencia(eventos: Evento[], dias: string[]): Audiencia {
  const conjuntos = () => new Map<string, Set<string>>();
  const sumar = (m: Map<string, Set<string>>, k: string, v: string) => { const s = m.get(k) ?? new Set<string>(); s.add(v); m.set(k, s); };
  const orden = (m: Map<string, Set<string>>): Array<[string, number]> => [...m].map(([k, s]) => [k, s.size] as [string, number]).sort((a, b) => b[1] - a[1]);
  const personas = new Set<string>(), blog = new Set<string>(), fin = new Set<string>(), pidieron = new Set<string>(), wa = new Set<string>();
  const dia = conjuntos(), sec = conjuntos(), ori = conjuntos(), pag = conjuntos();
  const nota = new Map<string, { p: Set<string>; t: Set<string>; w: Set<string>; f: Map<string, Set<string>> }>();
  const deNota = (slug: string) => { const n = nota.get(slug) ?? { p: new Set<string>(), t: new Set<string>(), w: new Set<string>(), f: conjuntos() }; nota.set(slug, n); return n; };
  const cargas = new Set<string>(), confirmadas = new Set<string>();

  for (const e of eventos) {
    const ruta = e.landing_path ?? "/";
    if (rutaPrivada(ruta)) continue;
    const q = quien(e), slug = slugDe(ruta), clave = `${e.session_id}|${ruta}`;
    if (e.event_type === "page_view") cargas.add(clave);
    else if (e.event_type === "whatsapp_click") wa.add(e.session_id);
    else if (e.event_type === "noticiero_click") { pidieron.add(q); if (slug) deNota(slug).w.add(q); }
    else if (e.event_type === "lectura") {
      confirmadas.add(clave);
      const o = e.metadata?.origen || "Directo";
      personas.add(q); sumar(dia, diaMexico(e.created_at), q); sumar(sec, seccionDe(ruta), q); sumar(ori, o, q); sumar(pag, ruta, q);
      if (slug) {
        blog.add(q);
        const n = deNota(slug); n.p.add(q); sumar(n.f, o, q);
        if (e.metadata?.nivel === "termino") { fin.add(q); n.t.add(q); }
      }
    }
  }
  let sinConfirmar = 0;
  for (const c of cargas) if (!confirmadas.has(c)) sinConfirmar++;
  return {
    personas: personas.size, leyeronBlog: blog.size, terminaron: fin.size, pidieron: pidieron.size, whatsapp: wa.size, sinConfirmar,
    porDia: dias.map((d) => [d, dia.get(d)?.size ?? 0]), secciones: orden(sec), origenes: orden(ori), paginas: orden(pag),
    notas: new Map([...nota].map(([s, n]) => [s, { personas: n.p.size, terminaron: n.t.size, pidieron: n.w.size, fuentes: orden(n.f) }])),
  };
}

const n = (x: number, uno: string, varios: string) => `${x} ${x === 1 ? uno : varios}`;
/** La respuesta en una frase. La escribe el código, no la IA. */
export function enPalabras(a: Audiencia, cuando: string, altas: number, prospectos: number): string {
  if (!a.personas) return `${cuando} no se confirmó ninguna persona en el sitio.${altas || prospectos ? ` Por WhatsApp: ${n(altas, "alta", "altas")} al noticiero y ${n(prospectos, "prospecto nuevo", "prospectos nuevos")}.` : ""}`;
  const principal = a.origenes[0];
  return `${cuando} ${a.personas === 1 ? "entró 1 persona" : `entraron ${a.personas} personas`}${principal ? `, sobre todo por ${principal[0] === "Directo" ? "enlace directo" : principal[0]}` : ""}. ${a.leyeronBlog ? `${n(a.leyeronBlog, "leyó", "leyeron")} el blog` : "Nadie leyó el blog"}${a.terminaron ? ` y ${n(a.terminaron, "llegó", "llegaron")} al final de una nota` : ""}. Hubo ${n(altas, "alta", "altas")} al noticiero y ${n(prospectos, "prospecto nuevo", "prospectos nuevos")}.`;
}
