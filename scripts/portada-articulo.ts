/** Prepara la portada de un artículo (1600×900, en public/portadas/): npm run articulo:portada -- <archivo> <slug> */
import path from "node:path";
import { SLUG_RE } from "../lib/articulos/core";
import { falla, prepara } from "./imagen";

const [archivo, slug] = process.argv.slice(2);
if (!archivo || !slug || !SLUG_RE.test(slug)) falla("Uso: npm run articulo:portada -- <archivo> <slug>");
void prepara(archivo, path.join(process.cwd(), "public", "portadas", `${slug}.jpg`), [1600, 900]).then((m) => console.log(`${m} En el .md: imagen: /portadas/${slug}.jpg e imagen_alt.`));
