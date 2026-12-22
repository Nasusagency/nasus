import { esCodigoPostal, normalizarRfc } from "./validar";

/**
 * «Probar conexión» con Facturama: compara lo que devuelve la cuenta (perfil, sucursales y plan) con los datos del
 * emisor. Puro. Nunca timbra ni devuelve datos fiscales: solo textos fijos. Todo se lee a la defensiva.
 */
export type Revision = { estado: "bien" | "mal" | "duda"; t: string };
export type CuentaLeida = { perfil: unknown; sucursales: unknown; plan: unknown };

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const nombre = (v: unknown) => String(v ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toUpperCase();
const cpDe = (o: Record<string, unknown>) => String(obj(o.Address).ZipCode ?? "").trim();

export function revisarConexion(c: CuentaLeida, emisor: { rfc: string; razon_social: string; regimen_fiscal: string; codigo_postal: string }, ahora = new Date()): Revision[] {
  const out: Revision[] = [{ estado: "bien", t: "Facturama aceptó tu usuario y contraseña." }];
  const p = obj(c.perfil), rfc = normalizarRfc(String(p.Rfc ?? "")), regimen = String(p.FiscalRegime ?? "").match(/\d{3}/)?.[0] ?? "";
  if (!rfc) out.push({ estado: "mal", t: "Falta tu RFC en el perfil fiscal de Facturama." });
  else out.push(rfc === normalizarRfc(emisor.rfc) ? { estado: "bien", t: "El RFC es el mismo en los dos lados." } : { estado: "mal", t: "El RFC de Facturama no es el que guardaste aquí como emisor." });
  if (rfc) {
    if (nombre(p.TaxName) !== nombre(emisor.razon_social)) out.push({ estado: "mal", t: "Tu nombre en Facturama no es idéntico al de tu constancia." });
    if (regimen !== emisor.regimen_fiscal) out.push({ estado: "mal", t: `El régimen en Facturama no es ${emisor.regimen_fiscal}.` });
  }

  const suc = Array.isArray(c.sucursales) ? c.sucursales.map(obj) : null;
  if (!suc) out.push({ estado: "duda", t: "No se pudieron leer tus lugares de expedición (sucursales)." });
  else if (suc.some((s) => cpDe(s) === emisor.codigo_postal)) out.push({ estado: "bien", t: "Tienes una sucursal con tu código postal." });
  else out.push({ estado: "mal", t: suc.some((s) => esCodigoPostal(cpDe(s))) ? "Ninguna sucursal de Facturama tiene tu código postal fiscal." : "Falta dar de alta una sucursal (lugar de expedición) con tu código postal fiscal." });

  const pl = obj(c.plan), vence = Date.parse(String(pl.ExpirationDate ?? "")), folios = pl.CurrentFolios === null || pl.CurrentFolios === undefined || pl.CurrentFolios === "" ? NaN : Number(pl.CurrentFolios);
  if (Number.isNaN(vence) && Number.isNaN(folios)) out.push({ estado: "duda", t: "No se pudo leer tu plan: confirma en Facturama que compraste la anualidad de la API." });
  else {
    if (!Number.isNaN(vence)) out.push(vence > ahora.getTime() ? { estado: "bien", t: `Tu plan está vigente hasta el ${new Date(vence).toLocaleDateString("es-MX", { timeZone: "America/Mexico_City", dateStyle: "long" })}.` } : { estado: "mal", t: "Tu plan de Facturama está vencido." });
    if (!Number.isNaN(folios)) out.push(folios > 0 ? { estado: "bien", t: `Te quedan ${folios.toLocaleString("es-MX")} folios.` } : { estado: "mal", t: "No te quedan folios." });
  }
  out.push({ estado: "duda", t: "El sello (CSD) y que el plan incluya la API solo se comprueban al hacer la primera factura." });
  return out;
}
