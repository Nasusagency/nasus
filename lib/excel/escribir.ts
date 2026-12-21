import { strToU8, zipSync } from "fflate";

/**
 * Escribe un .xlsx sencillo (texto, números, pesos y anchos de columna) sin librería externa: reemplaza a `xlsx`,
 * que tiene fallos de seguridad sin parche en npm. Solo ESCRIBE; para leer archivos ajenos se usa `read-excel-file`.
 * Todo texto va como texto (`inlineStr`), nunca como fórmula. Funciona en el servidor y en el navegador.
 */
export type Celda = string | number | null | undefined | { pesos: number };
export type HojaXlsx = { nombre: string; filas: Celda[][]; anchos?: number[] };

export const MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const MAX_TEXTO = 32_767; // Límite de Excel por celda.

const xml = (s: string) => s
  // Caracteres que XML 1.0 no admite (Excel diría que el archivo está dañado), incluidos los pares sueltos de emoji.
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
  .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** 0 → A, 25 → Z, 26 → AA. */
export function columna(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function celda(v: Celda, ref: string): string {
  if (v === null || v === undefined || v === "") return "";
  const n = typeof v === "object" ? v.pesos : v;
  if (typeof n === "number") return Number.isFinite(n) ? `<c r="${ref}"${typeof v === "object" ? ' s="1"' : ""}><v>${n}</v></c>` : "";
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(n.slice(0, MAX_TEXTO))}</t></is></c>`;
}

function hojaXml(h: HojaXlsx): string {
  const cols = h.anchos?.length ? `<cols>${h.anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join("")}</cols>` : "";
  const filas = h.filas.map((f, r) => `<row r="${r + 1}">${f.map((v, c) => celda(v, `${columna(c)}${r + 1}`)).join("")}</row>`).join("");
  return `${CAB}<worksheet xmlns="${NS}">${cols}<sheetData>${filas}</sheetData></worksheet>`;
}

const CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PAQ = "http://schemas.openxmlformats.org/package/2006";
const TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml";

/** Nombre válido y sin repetir: Excel admite 31 caracteres, sin : \ / ? * [ ] y sin distinguir mayúsculas. */
function nombresDeHoja(hojas: HojaXlsx[]): string[] {
  const usados = new Set<string>();
  return hojas.map((h, i) => {
    const base = h.nombre.replace(/[:\\/?*[\]]/g, " ").replace(/^'+|'+$/g, "").trim().slice(0, 31).trim() || `Hoja ${i + 1}`;
    let nombre = base;
    for (let n = 2; usados.has(nombre.toLowerCase()); n++) nombre = `${base.slice(0, 27).trim()} ${n}`;
    usados.add(nombre.toLowerCase());
    return nombre;
  });
}

export function escribirXlsx(hojas: HojaXlsx[]): Uint8Array<ArrayBuffer> {
  if (!hojas.length) throw new Error("xlsx_sin_hojas");
  const nombres = nombresDeHoja(hojas);
  const partes: Record<string, string> = {
    "[Content_Types].xml": `${CAB}<Types xmlns="${PAQ}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TIPO}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TIPO}.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TIPO}.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${CAB}<Relationships xmlns="${PAQ}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${CAB}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${nombres.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${CAB}<Relationships xmlns="${PAQ}/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${CAB}<styleSheet xmlns="${NS}"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  hojas.forEach((h, i) => { partes[`xl/worksheets/sheet${i + 1}.xml`] = hojaXml(h); });
  return zipSync(Object.fromEntries(Object.entries(partes).map(([k, v]) => [k, strToU8(v)]))) as Uint8Array<ArrayBuffer>;
}

/** Lista de objetos → filas con encabezado: las columnas son la unión de sus claves, en orden de aparición. */
export function filasDeObjetos(objetos: Array<Record<string, Celda>>, columnas?: string[]): Celda[][] {
  const cols = columnas ?? [...new Set(objetos.flatMap((o) => Object.keys(o)))];
  return cols.length ? [cols, ...objetos.map((o) => cols.map((c) => o[c]))] : [];
}
