import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/** Reglas del grupo «*»: gana la ruta más larga (así lo lee Google). */
const grupo = readFileSync("public/robots.txt", "utf8").split(/\n(?=User-agent)/).find((g) => g.startsWith("User-agent: *"))!;
const reglas = [...grupo.matchAll(/^(Allow|Disallow): (\S+)/gm)].map((m) => ({ si: m[1] === "Allow", ruta: m[2] }));
const permitida = (ruta: string) => reglas.filter((r) => ruta.startsWith(r.ruta)).sort((a, b) => b.ruta.length - a.ruta.length || Number(b.si) - Number(a.si))[0]?.si ?? true;

test("lo que está en el sitemap no lo bloquea robots.txt", () => {
  const rutas = [...readFileSync("app/sitemap.ts", "utf8").matchAll(/url: `\$\{BASE\}(\/[a-z/-]*)`/g)].map((m) => m[1]);
  assert.ok(rutas.includes("/asistente/manual"));
  assert.deepEqual(rutas.filter((r) => !permitida(r)), []);
});

test("los tableros y el panel siguen cerrados a los buscadores", () => {
  for (const r of ["/asistente/abc123/inventario", "/admin/leads", "/pagar/x", "/propuesta/c-x"]) assert.equal(permitida(r), false, r);
});

test("el sitio principal ya no enseña nasus.lat ni hereda la dirección de Inicio", () => {
  assert.doesNotMatch(readFileSync("app/layout.tsx", "utf8"), /canonical/);
  assert.doesNotMatch(readFileSync("app/page.tsx", "utf8").replace('"https://mundo.nasus.lat"', ""), /nasus\.lat/);
});

test("/crm-para-whatsapp: el botón comercial no abre una prueba y el de prueba sí", async () => {
  const { WHATSAPP_PHRASES } = await import("@/lib/acquisition/whatsapp-phrases");
  const { esIntencionPrueba, TEXTO_PRUEBA } = await import("@/lib/asistente/giro");
  assert.equal(esIntencionPrueba(WHATSAPP_PHRASES.crm_agente), false);
  assert.equal(esIntencionPrueba(TEXTO_PRUEBA), true);
  const pagina = readFileSync("app/crm-para-whatsapp/page.tsx", "utf8");
  assert.doesNotMatch(pagina, /\$\s?(140|235|1,?500|2,?500)\b/); // los precios salen de planes.ts
});
