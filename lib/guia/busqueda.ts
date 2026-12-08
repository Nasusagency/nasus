/**
 * Búsqueda libre del Laberinto de Agentes (`/buscar?q=`).
 *
 * Lo que alguien escribe en el buscador es lo más cercano a la pregunta que una
 * persona le hizo a su IA. Se guarda (columna `consulta` de laberinto_visitas)
 * para el estudio, con estas reglas:
 * - Es dato no confiable: se guarda y se muestra como texto plano, nunca se
 *   ejecuta ni se manda a un modelo.
 * - Máximo 200 caracteres.
 * - Se tachan correos, teléfonos, números largos y enlaces antes de guardar
 *   (`limpiarConsulta`): el registro no debe acumular datos personales.
 * - Nunca va a consola.
 *
 * El buscador recorre solo el texto escrito a mano de la guía (routes.ts y
 * content.ts): las respuestas no dependen de lo que escriba el visitante.
 */
import { GUIA_CONTENT } from "./content";
import { GUIA_NODES, type GuiaNode } from "./routes";

export const MAX_CONSULTA = 200;

/** Quita datos personales y ruido de una consulta. null si no queda nada útil. */
export function limpiarConsulta(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  let q = raw.slice(0, 1000).normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, " ");
  q = q
    .replace(/\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g, "[correo]")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[enlace]")
    // Teléfonos y números largos (7+ dígitos, con espacios, guiones, puntos o paréntesis).
    .replace(/\+?\(?\d[\d\s().-]{5,}\d/g, (m) => (m.replace(/\D/g, "").length >= 7 ? "[número]" : m))
    .replace(/\s+/g, " ")
    .trim();
  if (!q) return null;
  return q.slice(0, MAX_CONSULTA).trim() || null;
}

const PALABRAS_VACIAS = new Set([
  "a", "al", "algo", "como", "con", "cual", "cuales", "de", "del", "el", "en", "es", "esta", "este", "hay", "la", "las", "lo",
  "los", "me", "mi", "mis", "o", "para", "pero", "por", "que", "se", "si", "sin", "su", "sus", "tu", "tus", "un", "una", "uno",
  "y", "ya", "yo", "the", "of", "and", "for", "to", "in", "is", "do", "does", "how", "what", "nasus",
]);

/** minúsculas, sin acentos, solo letras y números. */
export function normalizar(texto: string): string {
  return texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ]+/g, " ").trim();
}

function terminos(q: string): string[] {
  const out = new Set<string>();
  for (const t of normalizar(q).split(" ")) {
    if (t.length < 2 || PALABRAS_VACIAS.has(t)) continue;
    out.add(t.length > 4 && t.endsWith("s") ? t.slice(0, -1) : t); // plural simple: precios → precio
  }
  return [...out].slice(0, 12);
}

type Indexado = { node: GuiaNode; titulo: string; resumen: string; cuerpo: string; ruta: string };

const INDICE: Indexado[] = GUIA_NODES.map((node) => {
  const blocks = GUIA_CONTENT[node.slug]?.blocks ?? [];
  return {
    node,
    titulo: normalizar(node.title),
    resumen: normalizar(node.summary),
    cuerpo: normalizar(blocks.flat().join(" ")),
    ruta: normalizar(node.slug.replace(/[/-]/g, " ")),
  };
});

const contiene = (texto: string, t: string) => ` ${texto} `.includes(` ${t}`);

/** Páginas de la guía que mejor responden a la consulta (máx. `limite`). */
export function buscarGuia(consulta: string, limite = 10): GuiaNode[] {
  const ts = terminos(consulta);
  if (!ts.length) return [];
  return INDICE
    .map((x) => {
      let puntos = 0, encontrados = 0;
      for (const t of ts) {
        const p = (contiene(x.titulo, t) ? 4 : 0) + (contiene(x.ruta, t) ? 3 : 0) + (contiene(x.resumen, t) ? 2 : 0) + (contiene(x.cuerpo, t) ? 1 : 0);
        if (p) encontrados++;
        puntos += p;
      }
      // Premia las páginas que cubren más términos de la pregunta, no solo uno repetido.
      return { node: x.node, puntos: puntos * (encontrados / ts.length) };
    })
    .filter((r) => r.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos || a.node.slug.length - b.node.slug.length)
    .slice(0, limite)
    .map((r) => r.node);
}
