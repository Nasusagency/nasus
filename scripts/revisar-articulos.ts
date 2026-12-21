/** Revisa todos los .md de content/articulos/ (npm run articulo:revisar). Sale con error si alguno no cumple. */
import fs from "node:fs";
import path from "node:path";
import { revisarArticulo } from "../lib/articulos/core";

const DIR = path.join(process.cwd(), "content", "articulos");
let mal = 0;
const archivos = fs.readdirSync(DIR).filter((f) => f.endsWith(".md"));
for (const f of archivos) {
  const { errores, articulo } = revisarArticulo(f.replace(/\.md$/, ""), fs.readFileSync(path.join(DIR, f), "utf8"));
  if (articulo?.imagen) {
    const img = path.join(process.cwd(), "public", articulo.imagen);
    if (!fs.existsSync(img)) errores.push("falta el archivo de la portada");
    else if (fs.statSync(img).size > 500_000) errores.push("la portada pesa más de 500 KB (usa npm run articulo:portada)");
  }
  if (errores.length) { mal++; console.error(`${f}: ${errores.join("; ")}`); }
}
console.log(`${archivos.length} artículos revisados, ${mal} con errores`);
process.exit(mal ? 1 : 0);
