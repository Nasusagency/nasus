/**
 * Validaciones puras de datos fiscales (sin red, sin base). El SAT valida de verdad al timbrar: esto solo
 * evita mandar basura y da mensajes claros antes. Catálogos mínimos (los completos vienen de Facturama).
 */
const RFC_MORAL = /^[A-ZÑ&]{3}\d{6}[A-Z0-9]{3}$/;
const RFC_FISICA = /^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/;
export const RFC_GENERICO_NACIONAL = "XAXX010101000";
export const RFC_GENERICO_EXTRANJERO = "XEXX010101000";

export type TipoPersona = "fisica" | "moral" | "generico";

export const normalizarRfc = (v: string): string => v.replace(/\s+/g, "").toUpperCase();

function fechaValida(aa: string, mm: string, dd: string): boolean {
  const m = Number(mm), d = Number(dd);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const anio = Number(aa) + (Number(aa) <= 30 ? 2000 : 1900); // moral: fundación; física: nacimiento
  const dias = new Date(anio, m, 0).getDate();
  return d <= dias;
}

export function tipoDeRfc(rfc: string): TipoPersona | null {
  const r = normalizarRfc(rfc);
  if (r === RFC_GENERICO_NACIONAL || r === RFC_GENERICO_EXTRANJERO) return "generico";
  if (RFC_MORAL.test(r) && fechaValida(r.slice(3, 5), r.slice(5, 7), r.slice(7, 9))) return "moral";
  if (RFC_FISICA.test(r) && fechaValida(r.slice(4, 6), r.slice(6, 8), r.slice(8, 10))) return "fisica";
  return null;
}

export const esCodigoPostal = (v: string) => /^\d{5}$/.test(v);

/** Régimen fiscal (c_RegimenFiscal) permitido por tipo de persona. Subconjunto de los más usados. */
export const REGIMENES: Record<string, { nombre: string; personas: ("fisica" | "moral")[] }> = {
  "601": { nombre: "General de Ley Personas Morales", personas: ["moral"] },
  "603": { nombre: "Personas Morales con Fines no Lucrativos", personas: ["moral"] },
  "605": { nombre: "Sueldos y Salarios", personas: ["fisica"] },
  "606": { nombre: "Arrendamiento", personas: ["fisica"] },
  "612": { nombre: "Personas Físicas con Actividades Empresariales y Profesionales", personas: ["fisica"] },
  "616": { nombre: "Sin obligaciones fiscales", personas: ["fisica", "moral"] },
  "621": { nombre: "Incorporación Fiscal", personas: ["fisica"] },
  "625": { nombre: "Actividades Empresariales con ingresos a través de Plataformas Tecnológicas", personas: ["fisica"] },
  "626": { nombre: "Régimen Simplificado de Confianza", personas: ["fisica", "moral"] },
};

export function regimenCompatible(regimen: string, rfc: string): boolean {
  const t = tipoDeRfc(rfc);
  const r = REGIMENES[regimen];
  if (!t || !r) return false;
  return t === "generico" ? true : r.personas.includes(t);
}

export const USOS_CFDI = ["G01", "G02", "G03", "I01", "I02", "I03", "I04", "I05", "I06", "I07", "I08", "D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08", "D09", "D10", "S01", "CP01", "CN01"] as const;
/**
 * Uso del CFDI permitido por régimen del receptor (c_UsoCFDI). El rechazo más común del SAT es G03 con «Sin obligaciones
 * fiscales» o «Sueldos»: ahí va S01. Los D (deducciones personales) son solo de personas físicas.
 */
const REGIMENES_GI = ["601", "603", "606", "612", "621", "625", "626"], REGIMENES_D = ["605", "606", "612", "625"];
export function usoCompatible(uso: string, regimen: string, rfc: string): boolean {
  if (uso === "S01" || uso === "CP01") return true;
  if (uso === "CN01") return regimen === "605";
  if (uso.startsWith("D")) return REGIMENES_D.includes(regimen) && tipoDeRfc(rfc) !== "moral";
  return REGIMENES_GI.includes(regimen);
}
/** Uso con el que arranca un formulario: el que ese régimen sí admite. */
export const usoSugerido = (regimen: string): string => (REGIMENES_GI.includes(regimen) ? "G03" : "S01");
export const FORMAS_PAGO = ["01", "02", "03", "04", "05", "06", "08", "12", "13", "14", "15", "17", "23", "24", "25", "26", "27", "28", "29", "30", "31", "99"] as const;
export const METODOS_PAGO = ["PUE", "PPD"] as const;
