/**
 * Categorías del estado de resultados y cómo se propone una (puro). «costo» = lo que cuesta dar el servicio;
 * «gasto» = lo que cuesta tener el negocio abierto. La IA solo propone cuando ni el historial ni estas reglas alcanzan.
 */
export type Grupo = "ingreso" | "costo" | "gasto";
export type Categoria = { id: string; nombre: string; grupo: Grupo; ayuda: string };

export const CATEGORIAS: Categoria[] = [
  { id: "membresias", nombre: "Membresías de Nasus Assistant", grupo: "ingreso", ayuda: "Pagos mensuales de los planes" },
  { id: "proyectos", nombre: "Proyectos y servicios", grupo: "ingreso", ayuda: "Sitios web, automatizaciones y desarrollos" },
  { id: "otros_ingresos", nombre: "Otros ingresos", grupo: "ingreso", ayuda: "Lo que no es un proyecto ni una membresía" },
  { id: "ia", nombre: "Inteligencia artificial", grupo: "costo", ayuda: "Lo que consumen tus productos: API de Anthropic, OpenAI, ElevenLabs" },
  { id: "servidores", nombre: "Servidores, dominios y mensajes", grupo: "costo", ayuda: "Vercel, Supabase, dominios, WhatsApp, Twilio" },
  { id: "comisiones", nombre: "Comisiones por cobrar", grupo: "costo", ayuda: "Lo que se quedan Mercado Pago, PayPal, Stripe o el banco" },
  { id: "colaboradores", nombre: "Personas en proyectos", grupo: "costo", ayuda: "Diseño, programación o apoyo para un cliente" },
  { id: "publicidad", nombre: "Publicidad", grupo: "gasto", ayuda: "Google Ads, Meta Ads, TikTok" },
  { id: "herramientas", nombre: "Programas y suscripciones", grupo: "gasto", ayuda: "Claude, Google Workspace, Meta One, WoopSocial" },
  { id: "contador", nombre: "Contador y trámites", grupo: "gasto", ayuda: "Contabilidad, notaría, permisos" },
  { id: "sueldos", nombre: "Sueldos", grupo: "gasto", ayuda: "Personal fijo" },
  { id: "oficina", nombre: "Renta, luz e internet", grupo: "gasto", ayuda: "También el celular del negocio" },
  { id: "transporte", nombre: "Transporte y comidas", grupo: "gasto", ayuda: "Gasolina, viajes y comidas de trabajo" },
  { id: "equipo", nombre: "Equipo", grupo: "gasto", ayuda: "Computadoras, celulares, muebles" },
  { id: "otros", nombre: "Otros gastos", grupo: "gasto", ayuda: "Lo que no cabe en otra" },
];
const MAPA = new Map(CATEGORIAS.map((c) => [c.id, c]));
export const categoria = (id: string): Categoria => MAPA.get(id) ?? MAPA.get("otros")!;
export const categoriaValida = (id: unknown, tipo: "gasto" | "ingreso"): id is string => typeof id === "string" && !!MAPA.get(id) && (MAPA.get(id)!.grupo === "ingreso") === (tipo === "ingreso");
export const categoriasDe = (tipo: "gasto" | "ingreso") => CATEGORIAS.filter((c) => (c.grupo === "ingreso") === (tipo === "ingreso"));

/** Sin acentos, signos ni tipo de sociedad: «OpenAI, L.L.C.» y «OPENAI LLC» son el mismo proveedor. */
export const normalizarNombre = (t: string): string => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\./g, "").replace(/[^a-z0-9ñ]+/g, " ")
  .replace(/\b(sa de cv|s a de c v|sapi de cv|s de rl de cv|sas de cv|sab de cv|sa|cv|llc|inc|ltd|limited|pbc|corp)\b/g, " ").replace(/\s+/g, " ").trim();

const REGLAS: Array<[RegExp, string]> = [
  [/\b(anthropic|claude|openai|chatgpt|elevenlabs|eleven labs|groq)/, "ia"],
  [/\b(vercel|supabase|namecheap|godaddy|cloudflare|amazon web|aws\b|twilio|resend|hostinger|digitalocean|whatsapp)/, "servidores"],
  [/\b(mercado ?pago|mercadolibre sa de cv ip|paypal|stripe|clip\b|comision)/, "comisiones"],
  [/\b(google ads|facebk|facebook|meta platforms|tiktok|publicidad)/, "publicidad"],
  [/\b(facturama|canva|adobe|microsoft|github|google|workspace|notion|figma|zoom|apple\b)/, "herramientas"],
  [/\b(contador|contable|contabilidad|notari)/, "contador"],
  [/\b(comision federal|cfe|telmex|telcel|totalplay|izzi\b|megacable|att\b|at t com|renta\b|arrendamiento)/, "oficina"],
  [/\b(uber|didi|gasolin|pemex|oxxo gas|servicio de transporte|aerol|volaris|aeromexico|vivaaerobus|restaurant)/, "transporte"],
];
/** Categoría por reglas, o null si no se reconoce. «Comisión Federal» (luz) va antes que «comisión». */
export function categoriaPorNombre(tercero: string, concepto = ""): string | null {
  const nombre = normalizarNombre(tercero), todo = `${nombre} ${normalizarNombre(concepto)}`;
  if (/comision federal de electricidad/.test(nombre)) return "oficina";
  // La suscripción que usa la persona (Claude Pro, ChatGPT Plus) no es el consumo de la API de los productos.
  if (/(anthropic|claude|openai|chatgpt)/.test(nombre) && /suscripcion|subscription|\b(pro|max|plus|team)\b/.test(todo)) return "herramientas";
  if (/meta (one|verified)|woopsocial|woop social/.test(todo)) return "herramientas";
  if (/google/.test(nombre) && /\bads\b|publicidad|anuncio/.test(todo)) return "publicidad";
  for (const [re, id] of REGLAS) if (re.test(nombre)) return id;
  for (const [re, id] of REGLAS) if (re.test(todo)) return id;
  return null;
}

/** De qué servicio automático es un gasto real, para no contarlo dos veces con su estimado. */
const SERVICIOS: Array<[string, string, RegExp]> = [
  ["google", "publicidad", /\b(google)/], ["meta", "publicidad", /\b(meta\b|faceb|instagram)/], ["tiktok", "publicidad", /\b(tiktok|bytedance)/], ["chatgpt", "publicidad", /\b(openai|chatgpt)/],
  ["anthropic", "ia", /\b(anthropic|claude)/], ["openai", "ia", /\b(openai|chatgpt)/], ["groq", "ia", /\b(groq)/],
  ["mercadopago", "comisiones", /\b(mercado ?pago|mercado ?libre)/], ["paypal", "comisiones", /\b(paypal)/], ["stripe", "comisiones", /\b(stripe)/],
];
export function servicioDe(cat: string, tercero: string): string | null {
  const n = normalizarNombre(tercero);
  const s = SERVICIOS.find(([, c, re]) => c === cat && re.test(n));
  return s ? `${s[1]}:${s[0]}` : null;
}
export const NOMBRE_SERVICIO: Record<string, string> = { google: "Google Ads", meta: "Meta Ads", tiktok: "TikTok Ads", chatgpt: "Anuncios en ChatGPT", anthropic: "Anthropic", openai: "OpenAI", groq: "Groq", mercadopago: "Mercado Pago", paypal: "PayPal", stripe: "Stripe" };
