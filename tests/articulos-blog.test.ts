import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ANCHO, DIBUJOS, portada, versus } from "@/lib/articulos/portada";
import { ESCENA_MANUAL, ESCENA_SECCION, RECORRIDO } from "@/lib/asistente/escenas";
import { MANUAL } from "@/lib/asistente/manual";
import { SECCIONES } from "@/lib/asistente/menu-tablero";
import { fechaLarga, indice, minutosLectura, relacionados, revisarArticulo, rss, seccion, seccionesActivas, TEMAS, urlSegura, type Articulo } from "@/lib/articulos/core";
import { GUIA_NODES } from "@/lib/guia/routes";
import { articuloSlugFromPath } from "@/lib/guia/log";

const md = (extra = "", cuerpo = "Texto.", base = 'titulo: "T"\ndescripcion: "D"\nfecha: 2026-12-21\ntema: whatsapp\nestado: publicado') => `---\n${base}\n${extra}\n---\n\n${cuerpo}\n`;
const FUENTE = 'fuentes:\n  - titulo: "F"\n    url: https://example.com/a';
const art = (slug: string, x: Partial<Articulo> = {}): Articulo => ({ slug, tipo: "articulo", tema: "whatsapp", titulo: slug, descripcion: "d", fecha: "2026-12-01", actualizado: "", fuentes: [], palabraClave: "", modelo: "", imagen: "", imagenAlt: "", pasos: [], claves: [], cuerpo: "x", ...x });

test("artículo normal: se publica y toma los valores", () => {
  const r = revisarArticulo("a-b", md());
  assert.deepEqual(r.errores, []);
  assert.equal(r.publicado, true);
  assert.equal(r.articulo?.tipo, "articulo");
  assert.equal(r.articulo?.fecha, "2026-12-21");
});

test("una noticia sin fuente válida no se publica", () => {
  assert.equal(revisarArticulo("n", md("tipo: noticia")).articulo, null);
  assert.equal(revisarArticulo("n", md('tipo: noticia\nfuentes:\n  - titulo: "F"\n    url: "javascript:alert(1)"')).articulo, null);
  assert.equal(revisarArticulo("n", md(`tipo: noticia\nfuentes: no-es-lista`)).articulo, null);
  const ok = revisarArticulo("n", md(`tipo: noticia\n${FUENTE}`));
  assert.deepEqual(ok.errores, []);
  assert.equal(ok.articulo?.fuentes.length, 1);
});

test("frontmatter roto, en JavaScript o con fechas imposibles no revienta ni se publica", () => {
  assert.equal(revisarArticulo("x", "---\ntitulo: [\n---\nhola").articulo, null);
  const g = globalThis as { __ejecutado?: boolean };
  for (const lang of ["js", "javascript"]) {
    assert.equal(revisarArticulo("x", `---${lang}\n(globalThis.__ejecutado = true, {titulo:"T",descripcion:"D",fecha:"2026-12-21",estado:"publicado"})\n---\nhola`).articulo, null);
  }
  assert.equal(g.__ejecutado, undefined);
  assert.equal(revisarArticulo("x", md("", "T", 'titulo: T\ndescripcion: D\nfecha: "2026-02-31"\ntema: whatsapp\nestado: publicado')).articulo, null);
  assert.equal(revisarArticulo("../x", md()).articulo, null);
  assert.equal(revisarArticulo("x", "").articulo, null);
});

test("borradores y contenido no permitido se señalan", () => {
  assert.equal(revisarArticulo("x", md().replace("publicado", "borrador")).publicado, false);
  assert.ok(revisarArticulo("x", md("", "<script>alert(1)</script>")).errores.includes("trae HTML"));
  assert.ok(revisarArticulo("x", md("", "![a](https://x.com/a.png)")).errores.includes("trae imágenes"));
  assert.ok(revisarArticulo("x", md("tipo: anuncio")).errores.includes("tipo desconocido"));
  assert.ok(revisarArticulo("x", md("actualizado: 2026-12-01")).errores.includes("actualizado inválido"));
  assert.ok(revisarArticulo("x", md().replace("tema: whatsapp", "tema: constructor")).errores.length > 0);
});

test("fuentes: solo https sin credenciales", () => {
  for (const malo of ["http://example.com", "javascript:alert(1)", "https://u:p@example.com", "https://localhost", "", null, 3]) assert.equal(urlSegura(malo), null);
  assert.equal(urlSegura("https://example.com/a"), "https://example.com/a");
});

test("fecha, lectura, relacionados y secciones", () => {
  assert.equal(fechaLarga("2026-12-21"), "21 de diciembre de 2026");
  assert.equal(minutosLectura(""), 1);
  assert.equal(minutosLectura("a ".repeat(1000)), 5);
  const todos = [art("a"), art("b", { tema: "documentos", fecha: "2026-12-20" }), art("c"), art("d", { tipo: "noticia", tema: "inteligencia-artificial" })];
  assert.deepEqual(relacionados(todos[0], todos).map((a) => a.slug), ["c", "b", "d"]);
  assert.deepEqual(relacionados(todos[0], [todos[0]]), []);
  assert.deepEqual(seccionesActivas(todos).map((s) => s.id), ["noticias", "inteligencia-artificial", "whatsapp", "documentos"]);
  assert.equal(seccion("constructor"), null);
});

test("RSS escapa el texto", () => {
  const x = rss([art("a", { titulo: `A & B <script> "c"\u0007` })]);
  assert.ok(x.includes("A &amp; B &lt;script&gt; &quot;c&quot;</title>"));
  assert.ok(!x.includes("<script>"));
});

test("las secciones y el RSS no cuentan como visita de artículo", () => {
  assert.equal(articuloSlugFromPath("/articulos/tema/noticias"), null);
  assert.equal(articuloSlugFromPath("/articulos/feed.xml"), null);
});

test("todo lo que hay en content/articulos cumple y sus enlaces internos existen", () => {
  const dir = path.join(process.cwd(), "content", "articulos");
  const archivos = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
  const rutas = new Set([...GUIA_NODES.map((n) => (n.slug ? `/${n.slug}` : "/guia")), "/", "/contacto", "/validador", "/facturas", "/articulos", "/asistente", "/asistente/simulador", "/asistente/planes", "/asistente/manual", "/crm-para-whatsapp", "/privacidad", "/terminos", ...archivos.map((f) => `/articulos/${f.slice(0, -3)}`)]);
  const claves = new Map<string, string>();
  for (const f of archivos) {
    const r = revisarArticulo(f.slice(0, -3), fs.readFileSync(path.join(dir, f), "utf8"));
    assert.deepEqual(r.errores, [], f);
    for (const [, url] of r.articulo!.cuerpo.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^https:/.test(url)) continue;
      assert.ok(rutas.has(url.split("#")[0]), `${f}: enlace interno roto ${url}`);
    }
    const k = r.articulo!.palabraClave.toLowerCase();
    if (k) { assert.ok(!claves.has(k), `${f} repite el tema de ${claves.get(k)}`); claves.set(k, f); }
  }
  const cola = JSON.parse(fs.readFileSync(path.join(dir, "cola.json"), "utf8")) as { palabra_clave: string; tema?: string; hecho: boolean }[];
  for (const e of cola.filter((e) => !e.hecho)) assert.ok(e.tema && Object.hasOwn(TEMAS, e.tema), `cola: ${e.palabra_clave} sin tema`);
});

test("portada propia: solo /portadas/<slug>.jpg y con texto alternativo", () => {
  const ok = revisarArticulo("a-b", md('imagen: /portadas/a-b.jpg\nimagen_alt: "Una caja"'));
  assert.deepEqual(ok.errores, []);
  assert.equal(ok.articulo?.imagen, "/portadas/a-b.jpg");
  for (const malo of ["imagen: /portadas/a-b.jpg", 'imagen: https://x.com/a.jpg\nimagen_alt: "A"', 'imagen: /portadas/otro.jpg\nimagen_alt: "A"', 'imagen: 3\nimagen_alt: "A"']) {
    const r = revisarArticulo("a-b", md(malo));
    assert.equal(r.errores.length, 1);
    assert.equal(r.articulo?.imagen, "");
  }
});

test("índice: subtítulos con ancla, sin formato ni bloques de código", () => {
  assert.deepEqual(indice("## ¿Qué **cambia**?\ntexto\n### no\n```\n## tampoco\n```\n## Ver [guía](/guia)"), [{ id: "que-cambia", texto: "¿Qué cambia?" }, { id: "ver-guia", texto: "Ver guía" }]);
});

test("portadas dibujadas: filas parejas, estables y dentro del cuadro", () => {
  for (const [n, d] of Object.entries(DIBUJOS)) assert.equal(new Set(d.filas.map((f) => f.length)).size, 1, n);
  for (const tema of [...Object.keys(TEMAS), null] as Articulo["tema"][]) {
    const p = portada(art("x-y", { tema }));
    assert.deepEqual(p, portada(art("x-y", { tema })));
    for (const c of [...p.dibujo, ...p.piezas.flat()]) assert.ok(c.x >= 0 && c.y >= 0 && c.x < ANCHO, JSON.stringify(c));
  }
  assert.deepEqual(versus("Claude Opus 5.6 vs Opus 5.5: qué cambia"), { nombre: "Opus", nuevo: "5.6", anterior: "5.5" });
  assert.deepEqual(versus("GPT-6 vs GPT-5.6"), { nombre: "GPT", nuevo: "6", anterior: "5.6" });
  assert.equal(versus("Agenda de citas por WhatsApp"), null);
});
test("cada parte del producto tiene su dibujo", () => {
  for (const a of MANUAL) assert.ok(ESCENA_MANUAL[a.id] in DIBUJOS, a.id);
  for (const s of SECCIONES) assert.ok(ESCENA_SECCION[s.id] in DIBUJOS, s.id);
  for (const id of RECORRIDO) assert.ok(MANUAL.some((a) => a.id === id), id);
});
