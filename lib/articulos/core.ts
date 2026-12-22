/**
 * Lógica pura del blog (/articulos): leer y revisar el frontmatter, tiempo de
 * lectura, relacionados y RSS. Sin disco ni red, para poder probarla.
 */
import matter from "gray-matter";

export const SITIO = "https://nasus.mx";

export const TEMAS = {
  "inteligencia-artificial": "Inteligencia artificial",
  whatsapp: "WhatsApp",
  automatizacion: "Automatización",
  "paginas-web": "Páginas web",
  documentos: "Documentos",
} as const;
export type Tema = keyof typeof TEMAS;
export type Tipo = "articulo" | "noticia";
export type Fuente = { titulo: string; url: string };

export type Articulo = {
  slug: string;
  tipo: Tipo;
  tema: Tema | null;
  titulo: string;
  descripcion: string;
  /** ISO yyyy-mm-dd */
  fecha: string;
  /** Última corrección de fondo (yyyy-mm-dd). Vacío si no ha cambiado. */
  actualizado: string;
  fuentes: Fuente[];
  palabraClave: string;
  /** Quién lo redactó (claude | muse | ...). Vacío si el archivo no lo indica. */
  modelo: string;
  /** Portada propia: /portadas/<slug>.jpg. Vacío = se dibuja una según el tema. */
  imagen: string;
  imagenAlt: string;
  /** Noticiero por WhatsApp: hasta 3 acciones para aplicar la nota (lib/noticiero). Vacío = las arma la IA con el texto. */
  pasos: string[];
  /** Palabras con las que se anuncia en redes («opus 5.6»): así el noticiero sabe qué nota pide la persona. */
  claves: string[];
  cuerpo: string;
};

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** Lista de textos sin vacíos, o null si no lo es. */
const lista = (v: unknown): string[] | null => (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string" && x.trim()) ? v.map((x: string) => x.replace(/\s+/g, " ").trim()) : null);
/** YAML convierte 2026-12-21 en Date; se devuelve siempre yyyy-mm-dd o "" si no es una fecha real. */
function fechaIso(v: unknown): string {
  const s = v instanceof Date ? (Number.isNaN(v.getTime()) ? "" : v.toISOString().slice(0, 10)) : texto(v);
  if (!FECHA_RE.test(s)) return "";
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : "";
}

/** Solo https, sin usuario ni contraseña en la URL. */
export function urlSegura(v: unknown): string | null {
  try {
    const u = new URL(texto(v));
    return u.protocol === "https:" && !u.username && !u.password && u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

export type Revision = { articulo: Articulo | null; publicado: boolean; errores: string[] };

/**
 * Lee un .md y dice qué le falta. `articulo` es null si no se puede publicar:
 * mejor que no salga a que salga incompleto (una noticia sin fuentes, p. ej.).
 */
export function revisarArticulo(slug: string, raw: string): Revision {
  const errores: string[] = [];
  let data: Record<string, unknown>;
  let content: string;
  try {
    // `{}` evita la caché de gray-matter; `engines` apaga el frontmatter en JavaScript (ejecutaría código).
    ({ data, content } = matter(raw, { engines: { javascript: () => { throw new Error("no permitido"); } } }));
  } catch {
    return { articulo: null, publicado: false, errores: ["frontmatter ilegible"] };
  }
  const publicado = data.estado === "publicado";
  if (!SLUG_RE.test(slug) || slug.length > 120) errores.push("nombre de archivo inválido");

  const tipo: Tipo = data.tipo === "noticia" ? "noticia" : "articulo";
  if (data.tipo !== undefined && data.tipo !== "noticia" && data.tipo !== "articulo") errores.push("tipo desconocido");
  const tema = texto(data.tema);
  const temaOk = Object.hasOwn(TEMAS, tema) ? (tema as Tema) : null;
  if (!temaOk) errores.push("falta tema o no existe");

  const titulo = texto(data.titulo);
  const descripcion = texto(data.descripcion);
  const fecha = fechaIso(data.fecha);
  const actualizado = data.actualizado === undefined ? "" : fechaIso(data.actualizado);
  if (!titulo) errores.push("falta titulo");
  if (!descripcion) errores.push("falta descripcion");
  if (!fecha) errores.push("fecha inválida");
  if (data.actualizado !== undefined && (!actualizado || actualizado < fecha)) errores.push("actualizado inválido");

  const crudas = Array.isArray(data.fuentes) ? data.fuentes : [];
  const fuentes = crudas.flatMap((f): Fuente[] => {
    const url = urlSegura(f?.url);
    const t = texto(f?.titulo);
    return url && t ? [{ titulo: t, url }] : [];
  });
  if (fuentes.length !== crudas.length) errores.push("fuente sin título o sin enlace https");
  if (tipo === "noticia" && fuentes.length === 0) errores.push("una noticia necesita al menos una fuente");

  // Solo la portada de este artículo, del propio sitio: nunca una imagen de otro lado.
  const imagenAlt = texto(data.imagen_alt);
  const imagenOk = data.imagen !== undefined && data.imagen === `/portadas/${slug}.jpg` && imagenAlt !== "";
  if (data.imagen !== undefined && !imagenOk) errores.push("imagen inválida (debe ser /portadas/<slug>.jpg y llevar imagen_alt)");

  const pasos = lista(data.pasos), claves = lista(data.claves);
  if (data.pasos !== undefined && (!pasos || pasos.length > 3 || pasos.some((p) => p.length > 220 || /https?:|www\./i.test(p)))) errores.push("pasos inválidos (1 a 3 textos de hasta 220 caracteres, sin enlaces)");
  if (data.claves !== undefined && (!claves || claves.length > 8 || claves.some((c) => c.length < 3 || c.length > 40))) errores.push("claves inválidas (1 a 8, de 3 a 40 caracteres)");

  const cuerpo = content.trim();
  if (!cuerpo) errores.push("sin texto");
  if (/<\/?[a-z][^>]*>/i.test(cuerpo)) errores.push("trae HTML");
  if (/!\[[^\]]*\]\(/.test(cuerpo)) errores.push("trae imágenes");
  if (/^# /m.test(cuerpo)) errores.push("repite el título (# ) en el texto");

  const impublicable = !SLUG_RE.test(slug) || !titulo || !descripcion || !fecha || !cuerpo || (tipo === "noticia" && fuentes.length === 0);
  return {
    publicado,
    errores,
    articulo: impublicable ? null : {
      slug, tipo, tema: temaOk, titulo, descripcion, fecha, actualizado, fuentes,
      palabraClave: texto(data.palabra_clave), modelo: texto(data.modelo), cuerpo,
      imagen: imagenOk ? `/portadas/${slug}.jpg` : "", imagenAlt: imagenOk ? imagenAlt : "",
      pasos: (pasos ?? []).slice(0, 3), claves: (claves ?? []).slice(0, 8),
    },
  };
}

/** Ancla de un subtítulo: "¿Qué cambia?" → "que-cambia". */
export function ancla(t: string): string {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "seccion";
}

/** Subtítulos (##) del texto, para el índice lateral. */
export function indice(cuerpo: string): { id: string; texto: string }[] {
  const sinCodigo = cuerpo.replace(/^```[\s\S]*?^```/gm, "");
  return [...sinCodigo.matchAll(/^## +(.+?) *#*$/gm)].map((m) => {
    const t = m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").trim();
    return { id: ancla(t), texto: t };
  });
}

/** Minutos de lectura (200 palabras por minuto, mínimo 1). */
export function minutosLectura(cuerpo: string): number {
  return Math.max(1, Math.round(cuerpo.split(/\s+/).filter(Boolean).length / 200));
}

/** "2026-12-21" → "21 de diciembre de 2026" (sin depender de la zona horaria del servidor). */
export function fechaLarga(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** "2026-12-21" → "21 dic 2026", para tarjetas. */
export function fechaCorta(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][m - 1]} ${y}`;
}

export function ordenar(a: Articulo, b: Articulo): number {
  return b.fecha.localeCompare(a.fecha) || a.slug.localeCompare(b.slug);
}

/** Hasta `n` lecturas: primero las del mismo tema, luego las más recientes. */
export function relacionados(actual: Articulo, todos: Articulo[], n = 3): Articulo[] {
  const otros = todos.filter((a) => a.slug !== actual.slug).sort(ordenar);
  const mismo = otros.filter((a) => a.tema !== null && a.tema === actual.tema);
  return [...mismo, ...otros.filter((a) => !mismo.includes(a))].slice(0, n);
}

/** Secciones de /articulos/tema/<seccion>: «noticias» y cada tema. */
export function seccion(id: string): { nombre: string; incluye: (a: Articulo) => boolean } | null {
  if (id === "noticias") return { nombre: "Noticias", incluye: (a) => a.tipo === "noticia" };
  if (Object.hasOwn(TEMAS, id)) return { nombre: TEMAS[id as Tema], incluye: (a) => a.tema === id };
  return null;
}

/** Secciones con algo publicado, noticias primero. */
export function seccionesActivas(todos: Articulo[]): { id: string; nombre: string }[] {
  return ["noticias", ...Object.keys(TEMAS)].flatMap((id) => {
    const s = seccion(id)!;
    return todos.some(s.incluye) ? [{ id, nombre: s.nombre }] : [];
  });
}

const xml = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function rss(todos: Articulo[]): string {
  const items = todos.slice(0, 50).map((a) => `<item><title>${xml(a.titulo)}</title><link>${SITIO}/articulos/${a.slug}</link><guid isPermaLink="true">${SITIO}/articulos/${a.slug}</guid><pubDate>${new Date(`${a.fecha}T12:00:00Z`).toUTCString()}</pubDate><category>${xml(a.tipo === "noticia" ? "Noticias" : a.tema ? TEMAS[a.tema] : "Artículos")}</category><description>${xml(a.descripcion)}</description></item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Blog de Nasus</title><link>${SITIO}/articulos</link><atom:link href="${SITIO}/articulos/feed.xml" rel="self" type="application/rss+xml"/><description>Artículos y noticias de IA, automatización y software para empresas.</description><language>es-mx</language>${items.join("")}</channel></rss>
`;
}
