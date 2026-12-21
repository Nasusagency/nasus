/** Revisa todos los .md de content/articulos/ (npm run articulo:revisar). Sale con error si alguno no cumple. */
import fs from "node:fs";
import path from "node:path";
import { revisarArticulo } from "../lib/articulos/core";

const DIR = path.join(process.cwd(), "content", "articulos");
let mal = 0;
const archivos = fs.readdirSync(DIR).filter((f) => f.endsWith(".md"));
for (const f of archivos) {
  const { errores } = revisarArticulo(f.replace(/\.md$/, ""), fs.readFileSync(path.join(DIR, f), "utf8"));
  if (errores.length) { mal++; console.error(`${f}: ${errores.join("; ")}`); }
}
console.log(`${archivos.length} artículos revisados, ${mal} con errores`);
process.exit(mal ? 1 : 0);
