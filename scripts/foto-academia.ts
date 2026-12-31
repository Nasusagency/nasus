/** Prepara una foto del periódico de la academia (1200×675, en public/academia/fotos/): npm run academia:foto -- <archivo> <escena> */
import path from "node:path";
import { ESCENAS } from "../lib/academia/fotos";
import { falla, prepara } from "./imagen";

const [archivo, escena] = process.argv.slice(2);
if (!archivo || !Object.hasOwn(ESCENAS, escena ?? "")) falla(`Uso: npm run academia:foto -- <archivo> <escena>\nEscenas: ${Object.keys(ESCENAS).join(", ")}`);
void prepara(archivo, path.join(process.cwd(), "public", "academia", "fotos", `${escena}.jpg`), [1200, 675]).then((m) => console.log(`${m} Anótala en HAY, en lib/academia/fotos.ts.`));
