// Huella de una respuesta del candado del regalo (app/regalo/Candado.tsx).
// Uso: node scripts/regalo-huella.mjs "texto"  → una huella por palabra y una del texto completo.
import { createHash } from "node:crypto";

const normalizar = (t) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
const huella = (t) => createHash("sha256").update("regalo-v1|" + t).digest("hex");

const v = normalizar(process.argv.slice(2).join(" "));
if (!v) process.exit(1);
console.log("completo:", huella(/^\d+$/.test(v) ? String(Number(v)) : v));
for (const p of v.split(" ")) console.log(`${p}:`, huella(p));
