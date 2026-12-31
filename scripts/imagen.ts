/**
 * Prepara una imagen hecha por un tercero: la vuelve a dibujar completa (sin metadatos), la recorta y la guarda en JPEG. El archivo puede
 * ser una imagen o la respuesta en base64 del conector de Google Drive (texto o JSON).
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

export function falla(m: string): never { console.error(m); process.exit(1); }

/** El trozo de base64 más largo del archivo, venga suelto o dentro de un JSON. */
function deBase64(t: string): Buffer {
  const trozos = t.replace(/\\[nr/]/g, (m) => (m === "\\/" ? "/" : "")).match(/[A-Za-z0-9+/_-]{200,}={0,2}/g) ?? [];
  const mejor = trozos.sort((a, b) => b.length - a.length)[0];
  return mejor ? Buffer.from(mejor.replace(/-/g, "+").replace(/_/g, "/"), "base64") : falla("El archivo no es una imagen ni trae base64.");
}

export async function prepara(archivo: string, destino: string, [ancho, alto]: readonly [number, number], minimo: readonly [number, number] = [1000, 560]): Promise<string> {
  if (fs.statSync(archivo).size > 40_000_000) falla("El archivo pesa más de 40 MB.");
  let datos: Buffer = fs.readFileSync(archivo);
  const formato = async (b: Buffer) => { try { return (await sharp(b, { limitInputPixels: 50_000_000 }).metadata()); } catch { return null; } };
  let meta = await formato(datos);
  if (!meta) { datos = deBase64(datos.toString("utf8")); meta = await formato(datos); }
  if (!meta || !["jpeg", "png", "webp"].includes(meta.format ?? "")) falla("Solo JPEG, PNG o WebP.");
  if ((meta.width ?? 0) < minimo[0] || (meta.height ?? 0) < minimo[1]) falla(`Muy chica: ${meta.width}×${meta.height}. Mínimo ${minimo[0]}×${minimo[1]}.`);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  const r = await sharp(datos, { limitInputPixels: 50_000_000 }).rotate().resize(ancho, alto, { fit: "cover", position: "attention" })
    .flatten({ background: "#050508" }).jpeg({ quality: 78, mozjpeg: true }).toFile(destino);
  return `Lista: ${path.relative(process.cwd(), destino)} (${Math.round(r.size / 1024)} KB).`;
}
