/** Prospectos de directorios públicos (puro): leer el CSV y limpiar cada renglón. */
export const ESTATUS = { nuevo: "Nuevo", contactado: "Contactado", respondio: "Respondió", descartado: "Descartado" } as const;
export type Estatus = keyof typeof ESTATUS;
export const esEstatus = (v: unknown): v is Estatus => typeof v === "string" && Object.hasOwn(ESTATUS, v);
export const POR_LOTE = 500;
export const POR_PAGINA = 50;

export interface ProspectoNuevo {
  correo: string; empresa: string; razon_social: string | null; tipo_correo: string | null; telefono: string | null; sitio_web: string | null;
  sector: string | null; giro: string | null; codigo_scian: string | null; empleados: string | null; estado: string | null; municipio: string | null; localidad: string | null; domicilio: string | null;
  puntaje: number | null; prioridad: "A" | "B" | "C" | null; estatus: Estatus; contactado_at: string | null; fuente: string | null; campana: string | null; fuente_id: string | null;
}

/** CSV con comillas, comas y saltos de línea dentro de una celda. */
export function leerCsv(texto: string): string[][] {
  const filas: string[][] = [], t = texto.replace(/^\ufeff/, "");
  let fila: string[] = [], celda = "", dentro = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dentro) { if (c !== '"') celda += c; else if (t[i + 1] === '"') { celda += '"'; i++; } else dentro = false; }
    else if (c === '"') dentro = true;
    else if (c === ",") { fila.push(celda); celda = ""; }
    else if (c === "\n") { fila.push(celda.replace(/\r$/, "")); filas.push(fila); fila = []; celda = ""; }
    else celda += c;
  }
  if (celda || fila.length) { fila.push(celda.replace(/\r$/, "")); filas.push(fila); }
  return filas.filter((f) => f.some((x) => x.trim()));
}

const clave = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
/** Renglones como objetos, con el encabezado sin acentos ni mayúsculas. null si falta Correo o Empresa. */
export function renglonesDe(texto: string): Array<Record<string, string>> | null {
  const [cab, ...filas] = leerCsv(texto), nombres = (cab ?? []).map(clave);
  if (!nombres.includes("correo") || !nombres.includes("empresa")) return null;
  return filas.map((f) => Object.fromEntries(nombres.map((n, i) => [n, (f[i] ?? "").trim()])));
}

const CORREO = /^[^\s@,;<>"]{1,64}@[a-z0-9.-]{1,80}\.[a-z]{2,}$/;
/** Un renglón listo para guardar, o null si no trae correo válido y empresa. */
export function limpiarProspecto(v: unknown): ProspectoNuevo | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const t = (k: string, max = 200) => { const x = o[k]; const y = typeof x === "string" ? x.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : ""; return y || null; };
  const correo = (t("correo", 200) ?? "").toLowerCase(), empresa = t("empresa");
  if (!empresa || correo.length > 120 || !CORREO.test(correo)) return null;
  const tel = (t("telefono", 30) ?? "").replace(/\D/g, ""), puntos = Number(t("puntaje", 5) ?? NaN), prioridad = (t("prioridad", 2) ?? "").toUpperCase();
  const est = clave(t("estatus", 40) ?? ""), dia = t("fecha primer contacto", 10) ?? "";
  const contactado_at = /^\d{4}-\d{2}-\d{2}$/.test(dia) && new Date(`${dia}T00:00:00Z`).toJSON()?.startsWith(dia) ? dia : null;
  return {
    correo, empresa, razon_social: t("razon social"), tipo_correo: t("tipo de correo", 40), telefono: /^\d{10,13}$/.test(tel) ? tel : null, sitio_web: t("sitio web", 150)?.toLowerCase() ?? null,
    sector: t("sector", 80), giro: t("giro (scian)") ?? t("giro"), codigo_scian: t("codigo scian", 12), empleados: t("empleados (rango)", 20) ?? t("empleados", 20), estado: t("estado", 60), municipio: t("municipio", 100), localidad: t("localidad", 100), domicilio: t("domicilio"),
    puntaje: Number.isInteger(puntos) && puntos >= 0 && puntos <= 100 ? puntos : null, prioridad: prioridad === "A" || prioridad === "B" || prioridad === "C" ? prioridad : null,
    estatus: /respond/.test(est) ? "respondio" : /descart/.test(est) ? "descartado" : est.startsWith("contactad") ? "contactado" : "nuevo", contactado_at,
    fuente: t("fuente", 80), campana: t("campana", 80), fuente_id: t("id denue", 30),
  };
}

/** Todo lo que se sabe de una empresa, con su nombre para la pantalla. Lo vacío no sale. */
export function datosDe(p: Omit<ProspectoNuevo, "estatus">): Array<[nombre: string, valor: string]> {
  const localidad = p.localidad && p.localidad.toLowerCase() !== p.municipio?.toLowerCase() ? p.localidad : null;
  return ([["Correo", p.correo], ["Tipo de correo", p.tipo_correo], ["Teléfono", p.telefono], ["Sitio web", p.sitio_web], ["Razón social", p.razon_social], ["Sector", p.sector], ["Giro", p.giro && p.codigo_scian ? `${p.giro} (${p.codigo_scian})` : p.giro], ["Empleados", p.empleados], ["Domicilio", p.domicilio], ["Localidad", localidad], ["Municipio", p.municipio], ["Estado", p.estado], ["Prioridad", p.prioridad], ["Puntaje", p.puntaje?.toString() ?? null], ["Primer contacto", p.contactado_at], ["Campaña", p.campana], ["Fuente", p.fuente], ["ID DENUE", p.fuente_id]] as Array<[string, string | null]>).filter((x): x is [string, string] => !!x[1]);
}

export interface Filtros { q: string; sector: string; estado: string; estatus: Estatus | ""; prioridad: string; tel: boolean; pagina: number }
export function leerFiltros(q: Record<string, string | string[] | undefined>): Filtros {
  const t = (k: string, max = 80) => { const v = q[k]; return typeof v === "string" ? v.trim().slice(0, max) : ""; };
  const p = Number(t("p", 5)), estatus = t("estatus");
  return { q: t("q").toLowerCase(), sector: t("sector"), estado: t("estado"), estatus: esEstatus(estatus) ? estatus : "", prioridad: /^[ABC]$/.test(t("prioridad")) ? t("prioridad") : "", tel: t("tel") === "1", pagina: Number.isInteger(p) && p > 0 && p <= 5000 ? p : 1 };
}
