/**
 * Lee lo necesario de un CFDI (3.3 o 4.0) sin librería de XML (puro). No resuelve entidades externas ni DTD: un archivo
 * con DOCTYPE se rechaza. Los montos salen en pesos con el tipo de cambio de la propia factura.
 */
export const MAX_XML = 1_500_000;
export type CfdiLeido = {
  uuid: string; tipo: "I" | "E"; fecha: string; emisor: { rfc: string; nombre: string }; receptor: { rfc: string; nombre: string };
  concepto: string; total: number; iva: number; retenido: number; moneda: string; totalOriginal: number | null; aCredito: boolean;
};
export type Lectura = { ok: true; cfdi: CfdiLeido } | { ok: false; codigo: "no_es_cfdi" | "sin_timbre" | "complemento_pago" | "nomina" | "traslado" | "moneda_sin_tc" };

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const texto = (v: string) => v.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos);/gi, (m, e: string) => {
  if (e[0] !== "#") return ENT[e.toLowerCase()] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 31 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : " ";
}).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();

type Atributos = Record<string, string>;
/** Atributos de las etiquetas `nombre` (con cualquier prefijo), en orden. */
function etiquetas(xml: string, nombre: string): Atributos[] {
  const out: Atributos[] = [];
  for (const m of xml.matchAll(new RegExp(`<(?:[A-Za-z_][\\w.-]*:)?${nombre}(\\s(?:[^>"']|"[^"]*"|'[^']*')*)?/?>`, "g"))) {
    const a: Atributos = {};
    for (const x of (m[1] ?? "").matchAll(/([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) a[x[1]] = texto(x[2] ?? x[3] ?? "");
    out.push(a);
  }
  return out;
}
const num = (v: string | undefined) => { const n = Number(v); return Number.isFinite(n) && Math.abs(n) < 1e10 ? n : 0; };
const c2 = (n: number) => Math.round((n + Math.sign(n) * 1e-9) * 100) / 100;

export function leerCfdi(crudo: string): Lectura {
  if (crudo.length > MAX_XML || /<!DOCTYPE|<!ENTITY/i.test(crudo)) return { ok: false, codigo: "no_es_cfdi" };
  const xml = crudo.replace(/<!--[\s\S]*?-->/g, "");
  const c = etiquetas(xml, "Comprobante")[0], e = etiquetas(xml, "Emisor")[0], r = etiquetas(xml, "Receptor")[0];
  if (!c || !e?.Rfc || !r?.Rfc || !/^\d{4}-\d{2}-\d{2}T/.test(c.Fecha ?? "")) return { ok: false, codigo: "no_es_cfdi" };
  const tipo = c.TipoDeComprobante;
  if (tipo === "P") return { ok: false, codigo: "complemento_pago" };
  if (tipo === "N") return { ok: false, codigo: "nomina" };
  if (tipo === "T") return { ok: false, codigo: "traslado" };
  if (tipo !== "I" && tipo !== "E") return { ok: false, codigo: "no_es_cfdi" };
  const uuid = etiquetas(xml, "TimbreFiscalDigital")[0]?.UUID?.toLowerCase() ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(uuid)) return { ok: false, codigo: "sin_timbre" };
  const moneda = (c.Moneda || "MXN").toUpperCase(), tc = moneda === "MXN" ? 1 : num(c.TipoCambio);
  if (!/^[A-Z]{3}$/.test(moneda) || !(tc > 0)) return { ok: false, codigo: "moneda_sin_tc" };
  // Los impuestos del comprobante van después de los conceptos; los de cada concepto, dentro.
  const corte = xml.search(/<\/(?:[\w.-]+:)?Conceptos>/), fin = xml.search(/<(?:[\w.-]+:)?Complemento[\s>]/);
  const resumen = corte < 0 ? "" : xml.slice(corte, fin > corte ? fin : undefined);
  const iva = etiquetas(resumen, "Traslado").filter((x) => x.Impuesto === "002").reduce((n, x) => n + num(x.Importe), 0);
  const retenido = etiquetas(resumen, "Retencion").reduce((n, x) => n + num(x.Importe), 0);
  const signo = tipo === "E" ? -1 : 1, conceptos = etiquetas(xml, "Concepto").map((x) => x.Descripcion).filter(Boolean);
  return { ok: true, cfdi: {
    uuid, tipo, fecha: c.Fecha.slice(0, 10), emisor: { rfc: e.Rfc.toUpperCase(), nombre: e.Nombre || e.Rfc }, receptor: { rfc: r.Rfc.toUpperCase(), nombre: r.Nombre || r.Rfc },
    concepto: `${conceptos[0] ?? ""}${conceptos.length > 1 ? ` (y ${conceptos.length - 1} más)` : ""}`.slice(0, 300),
    total: c2(signo * num(c.Total) * tc), iva: c2(signo * iva * tc), retenido: c2(signo * retenido * tc), moneda, totalOriginal: moneda === "MXN" ? null : c2(signo * num(c.Total)), aCredito: c.MetodoPago === "PPD",
  } };
}
