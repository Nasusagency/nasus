/**
 * Prepara la portada de un artículo:
 *   npm run articulo:portada -- <archivo> <slug>
 * <archivo> puede ser una imagen o la respuesta en base64 del conector de Google
 * Drive guardada en un archivo (texto o JSON). La imagen es de un tercero: se
 * vuelve a dibujar completa (sin metadatos), se recorta a 1600×900 y se guarda en
 * public/portadas/<slug>.jpg.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { SLUG_RE } from "../lib/articulos/core";

function falla(m: string): never { console.error(m); process.exit(1); }

/** El trozo de base64 más largo del archivo, venga suelto o dentro de un JSON. */
function deBase64(t: string): Buffer {
  const trozos = t.replace(/\\[nr/]/g, (m) => (m === "\\/" ? "/" : "")).match(/[A-Za-z0-9+/_-]{200,}={0,2}/g) ?? [];
  const mejor = trozos.sort((a, b) => b.length - a.length)[0];
  return mejor ? Buffer.from(mejor.replace(/-/g, "+").replace(/_/g, "/"), "base64") : falla("El archivo no es una imagen ni trae base64.");
}

async function main() {
  const [archivo, slug] = process.argv.slice(2);
  if (!archivo || !slug || !SLUG_RE.test(slug)) falla("Uso: npm run articulo:portada -- <archivo> <slug>");
  if (fs.statSync(archivo).size > 40_000_000) falla("El archivo pesa más de 40 MB.");
  let datos: Buffer = fs.readFileSync(archivo);
  const formato = async (b: Buffer) => { try { return (await sharp(b, { limitInputPixels: 50_000_000 }).metadata()); } catch { return null; } };
  let meta = await formato(datos);
  if (!meta) { datos = deBase64(datos.toString("utf8")); meta = await formato(datos); }
  if (!meta || !["jpeg", "png", "webp"].includes(meta.format ?? "")) falla("Solo JPEG, PNG o WebP.");
  if ((meta.width ?? 0) < 1000 || (meta.height ?? 0) < 560) falla(`Muy chica: ${meta.width}×${meta.height}. Mínimo 1000×560.`);
  const destino = path.join(process.cwd(), "public", "portadas", `${slug}.jpg`);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  const r = await sharp(datos, { limitInputPixels: 50_000_000 }).rotate().resize(1600, 900, { fit: "cover", position: "attention" })
    .flatten({ background: "#050508" }).jpeg({ quality: 78, mozjpeg: true }).toFile(destino);
  console.log(`Lista: ${path.relative(process.cwd(), destino)} (${Math.round(r.size / 1024)} KB). En el .md: imagen: /portadas/${slug}.jpg e imagen_alt.`);
}
void main();
