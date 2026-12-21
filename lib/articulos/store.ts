import "server-only";
import fs from "node:fs";
import path from "node:path";
import { ordenar, revisarArticulo, type Articulo } from "./core";

export type { Articulo } from "./core";

/**
 * Artículos de /articulos: archivos .md en content/articulos/ con frontmatter.
 *
 * Se lee del disco al construir (las páginas son estáticas). Un artículo sale
 * en el sitio, el sitemap y el índice solo si `estado: publicado`. El flujo
 * normal es: el script scripts/generar-articulo.ts abre un pull request con el
 * archivo; al aprobarlo (merge) Vercel lo publica.
 *
 * Ojo: NO usar /blog. Esa ruta es un sensor del Laberinto de Nasus y debe
 * seguir devolviendo 404 (ver RUTAS_SENSOR en lib/guia/routes.ts).
 */
export const ARTICULOS_DIR = path.join(process.cwd(), "content", "articulos");

function leer(file: string): Articulo | null {
  const r = revisarArticulo(file.replace(/\.md$/, ""), fs.readFileSync(path.join(ARTICULOS_DIR, file), "utf8"));
  return r.publicado ? r.articulo : null;
}

/** Artículos publicados, del más reciente al más antiguo. */
export function listarArticulos(): Articulo[] {
  if (!fs.existsSync(ARTICULOS_DIR)) return [];
  return fs
    .readdirSync(ARTICULOS_DIR)
    .filter((f) => f.endsWith(".md"))
    .map(leer)
    .filter((a): a is Articulo => a !== null)
    .sort(ordenar);
}

export function obtenerArticulo(slug: string): Articulo | undefined {
  return listarArticulos().find((a) => a.slug === slug);
}

export type ColaEntrada = { palabraClave: string; hecho: boolean };

/** Cola de palabras clave (content/articulos/cola.json), en el orden en que se escribirán. */
export function leerCola(): ColaEntrada[] {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(ARTICULOS_DIR, "cola.json"), "utf8")) as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((e) => (e && typeof e.palabra_clave === "string" ? [{ palabraClave: e.palabra_clave, hecho: e.hecho === true }] : []));
  } catch {
    return [];
  }
}
