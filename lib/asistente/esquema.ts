/**
 * Personalización sin SQL (docs/nasus-assistant-pro-promax.md §5b). Puro: sin red ni base.
 *
 * El administrador IA propone un cambio estructurado («agrega Código de cliente a Movimientos»,
 * «crea una tabla Mascotas»). Este módulo lo valida contra lo que ya tiene el negocio, lo normaliza
 * y arma el texto de confirmación y el cambio inverso para deshacer. Nunca hay SQL: los campos y
 * objetos son filas en asistente_campos / asistente_objetos y los valores viven en jsonb.
 */
import { canonicoNumero } from "./core";

export const TIPOS_CAMPO = ["texto", "numero", "dinero", "fecha", "si_no", "opcion", "telefono"] as const;
export type TipoCampo = (typeof TIPOS_CAMPO)[number];
export const OBJETOS_BASE = ["productos", "movimientos"] as const;

/** Guardas técnicas contra errores o bucles de la IA (no son límites comerciales). */
export const MAX_CAMPOS_POR_OBJETO = 50;
export const MAX_OBJETOS = 20;
export const MAX_OPCIONES = 30;
export const MAX_TEXTO = 500;

/** Columnas reales de los objetos base: un campo propio no puede llamarse igual. */
const RESERVADOS: Record<string, string[]> = {
  productos: ["id", "nombre", "nombre_norm", "unidad", "stock_minimo", "costo", "precio", "sku", "created_at", "extra"],
  movimientos: ["id", "producto", "producto_id", "tipo", "cantidad", "contraparte", "monto", "fiado", "nota", "registrado_por", "anulado_at", "created_at", "extra"],
};

export interface CampoDef { objeto: string; clave: string; nombre: string; tipo: TipoCampo; opciones: string[]; archivado: boolean }
export interface ObjetoDef { clave: string; nombre: string; archivado: boolean }
export interface EsquemaNegocio { objetos: ObjetoDef[]; campos: CampoDef[] }

export type Cambio =
  | { tipo: "crear_campo"; objeto: string; nombre: string; tipo_campo: TipoCampo; opciones?: string[] }
  | { tipo: "crear_objeto"; nombre: string; campos?: { nombre: string; tipo_campo: TipoCampo; opciones?: string[] }[] }
  | { tipo: "renombrar_campo"; objeto: string; clave: string; nombre: string }
  | { tipo: "archivar_campo"; objeto: string; clave: string }
  | { tipo: "restaurar_campo"; objeto: string; clave: string }
  | { tipo: "archivar_objeto"; clave: string }
  | { tipo: "restaurar_objeto"; clave: string };

/** Cambio ya validado: lleva las claves calculadas y lo necesario para deshacerlo. */
export type CambioListo =
  | { tipo: "crear_campo"; campo: Omit<CampoDef, "archivado"> }
  | { tipo: "crear_objeto"; objeto: Omit<ObjetoDef, "archivado">; campos: Omit<CampoDef, "archivado">[] }
  | { tipo: "renombrar_campo"; objeto: string; clave: string; nombre: string; anterior: string }
  | { tipo: "archivar_campo" | "restaurar_campo"; objeto: string; clave: string }
  | { tipo: "archivar_objeto" | "restaurar_objeto"; clave: string };

export type Resultado = { ok: true; cambio: CambioListo; resumen: string } | { ok: false; error: string; mensaje: string };

const falla = (error: string, mensaje: string): Resultado => ({ ok: false, error, mensaje });

/** «Código de cliente» → codigo_de_cliente. Siempre empieza con letra; máx. 40. */
export function claveDe(nombre: string): string {
  let c = nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  if (!/^[a-z]/.test(c)) c = `c_${c}`;
  return c.slice(0, 40).replace(/_+$/, "");
}

function limpiarNombre(n: unknown): string {
  return typeof n === "string" ? n.replace(/\s+/g, " ").trim().slice(0, 60) : "";
}

const esTipo = (t: unknown): t is TipoCampo => (TIPOS_CAMPO as readonly string[]).includes(t as string);

function limpiarOpciones(tipo: TipoCampo, opciones: unknown): string[] | null {
  if (tipo !== "opcion") return [];
  if (!Array.isArray(opciones)) return null;
  const vistas = new Set<string>();
  const out: string[] = [];
  for (const o of opciones) {
    const t = limpiarNombre(o).slice(0, 40);
    if (!t || vistas.has(t.toLowerCase())) continue;
    vistas.add(t.toLowerCase());
    out.push(t);
  }
  return out.length >= 2 && out.length <= MAX_OPCIONES ? out : null;
}

const objetoExiste = (e: EsquemaNegocio, objeto: string) =>
  (OBJETOS_BASE as readonly string[]).includes(objeto) || e.objetos.some((o) => `o:${o.clave}` === objeto && !o.archivado);

const nombreObjeto = (e: EsquemaNegocio, objeto: string) =>
  objeto === "productos" ? "Productos" : objeto === "movimientos" ? "Movimientos" : e.objetos.find((o) => `o:${o.clave}` === objeto)?.nombre ?? objeto;

function validarCampoNuevo(e: EsquemaNegocio, objeto: string, nombreCrudo: unknown, tipo: unknown, opciones: unknown, extraEnLote: string[] = []): Omit<CampoDef, "archivado"> | Resultado {
  const nombre = limpiarNombre(nombreCrudo);
  if (!nombre) return falla("campo_sin_nombre", "Falta el nombre del campo.");
  if (!esTipo(tipo)) return falla("campo_tipo", "Ese tipo de dato no existe.");
  const clave = claveDe(nombre);
  if (!clave) return falla("campo_sin_nombre", "Falta el nombre del campo.");
  if ((RESERVADOS[objeto] ?? []).includes(clave)) return falla("campo_reservado", `«${nombre}» ya existe en ${nombreObjeto(e, objeto)}.`);
  const mismos = e.campos.filter((c) => c.objeto === objeto);
  const previo = mismos.find((c) => c.clave === clave);
  if (previo) return falla(previo.archivado ? "campo_archivado" : "campo_existe", previo.archivado ? `«${previo.nombre}» existió antes; se puede restaurar.` : `«${previo.nombre}» ya existe.`);
  if (extraEnLote.includes(clave)) return falla("campo_repetido", `«${nombre}» viene dos veces.`);
  if (mismos.filter((c) => !c.archivado).length + extraEnLote.length >= MAX_CAMPOS_POR_OBJETO) return falla("campo_limite", `${nombreObjeto(e, objeto)} ya tiene el máximo de campos.`);
  const ops = limpiarOpciones(tipo, opciones);
  if (ops === null) return falla("campo_opciones", `Una lista necesita entre 2 y ${MAX_OPCIONES} opciones.`);
  return { objeto, clave, nombre, tipo, opciones: ops };
}

const ETIQUETA_TIPO: Record<TipoCampo, string> = { texto: "texto", numero: "número", dinero: "dinero", fecha: "fecha", si_no: "sí/no", opcion: "lista", telefono: "teléfono" };

export function validarCambio(esquema: EsquemaNegocio, c: Cambio): Resultado {
  switch (c.tipo) {
    case "crear_campo": {
      if (!objetoExiste(esquema, c.objeto)) return falla("objeto_no_existe", "Esa tabla no existe.");
      const r = validarCampoNuevo(esquema, c.objeto, c.nombre, c.tipo_campo, c.opciones);
      if ("ok" in r) return r;
      const lista = r.opciones.length ? ` (${r.opciones.join(", ")})` : "";
      return { ok: true, cambio: { tipo: "crear_campo", campo: r }, resumen: `Agregar «${r.nombre}» (${ETIQUETA_TIPO[r.tipo]}${lista}) a ${nombreObjeto(esquema, c.objeto)}` };
    }
    case "crear_objeto": {
      const nombre = limpiarNombre(c.nombre);
      if (!nombre) return falla("objeto_sin_nombre", "Falta el nombre de la tabla.");
      const clave = claveDe(nombre);
      if ((OBJETOS_BASE as readonly string[]).includes(clave)) return falla("objeto_reservado", `«${nombre}» ya existe.`);
      const previo = esquema.objetos.find((o) => o.clave === clave);
      if (previo) return falla(previo.archivado ? "objeto_archivado" : "objeto_existe", previo.archivado ? `«${previo.nombre}» existió antes; se puede restaurar.` : `«${previo.nombre}» ya existe.`);
      if (esquema.objetos.filter((o) => !o.archivado).length >= MAX_OBJETOS) return falla("objeto_limite", "Ya tienes el máximo de tablas.");
      const objeto = `o:${clave}`;
      const campos: Omit<CampoDef, "archivado">[] = [];
      for (const f of c.campos ?? []) {
        const r = validarCampoNuevo(esquema, objeto, f.nombre, f.tipo_campo, f.opciones, campos.map((x) => x.clave));
        if ("ok" in r) return r;
        campos.push(r);
      }
      const detalle = campos.length ? `: ${campos.map((x) => x.nombre).join(", ")}` : "";
      return { ok: true, cambio: { tipo: "crear_objeto", objeto: { clave, nombre }, campos }, resumen: `Crear la tabla «${nombre}»${detalle}` };
    }
    case "renombrar_campo": {
      const campo = esquema.campos.find((x) => x.objeto === c.objeto && x.clave === c.clave && !x.archivado);
      if (!campo) return falla("campo_no_existe", "Ese campo no existe.");
      const nombre = limpiarNombre(c.nombre);
      if (!nombre) return falla("campo_sin_nombre", "Falta el nombre nuevo.");
      if (nombre === campo.nombre) return falla("sin_cambio", "Ya se llama así.");
      // La clave no cambia: los valores guardados siguen ligados al mismo campo.
      return { ok: true, cambio: { tipo: "renombrar_campo", objeto: c.objeto, clave: c.clave, nombre, anterior: campo.nombre }, resumen: `Cambiar «${campo.nombre}» por «${nombre}»` };
    }
    case "archivar_campo":
    case "restaurar_campo": {
      const archivar = c.tipo === "archivar_campo";
      const campo = esquema.campos.find((x) => x.objeto === c.objeto && x.clave === c.clave && x.archivado !== archivar);
      if (!campo) return falla("campo_no_existe", "Ese campo no existe.");
      if (!archivar && esquema.campos.filter((x) => x.objeto === c.objeto && !x.archivado).length >= MAX_CAMPOS_POR_OBJETO) return falla("campo_limite", "Ya tienes el máximo de campos.");
      return { ok: true, cambio: { tipo: c.tipo, objeto: c.objeto, clave: c.clave }, resumen: archivar ? `Quitar «${campo.nombre}» (los datos se conservan)` : `Recuperar «${campo.nombre}»` };
    }
    case "archivar_objeto":
    case "restaurar_objeto": {
      const archivar = c.tipo === "archivar_objeto";
      const obj = esquema.objetos.find((o) => o.clave === c.clave && o.archivado !== archivar);
      if (!obj) return falla("objeto_no_existe", "Esa tabla no existe.");
      if (!archivar && esquema.objetos.filter((o) => !o.archivado).length >= MAX_OBJETOS) return falla("objeto_limite", "Ya tienes el máximo de tablas.");
      return { ok: true, cambio: { tipo: c.tipo, clave: c.clave }, resumen: archivar ? `Quitar la tabla «${obj.nombre}» (los datos se conservan)` : `Recuperar la tabla «${obj.nombre}»` };
    }
    default:
      return falla("cambio_desconocido", "No sé hacer ese cambio.");
  }
}

/** El cambio que deshace a otro ya aplicado. Nada se borra: crear se deshace archivando. */
export function inverso(c: CambioListo): CambioListo {
  switch (c.tipo) {
    case "crear_campo": return { tipo: "archivar_campo", objeto: c.campo.objeto, clave: c.campo.clave };
    case "crear_objeto": return { tipo: "archivar_objeto", clave: c.objeto.clave };
    case "renombrar_campo": return { tipo: "renombrar_campo", objeto: c.objeto, clave: c.clave, nombre: c.anterior, anterior: c.nombre };
    case "archivar_campo": return { tipo: "restaurar_campo", objeto: c.objeto, clave: c.clave };
    case "restaurar_campo": return { tipo: "archivar_campo", objeto: c.objeto, clave: c.clave };
    case "archivar_objeto": return { tipo: "restaurar_objeto", clave: c.clave };
    case "restaurar_objeto": return { tipo: "archivar_objeto", clave: c.clave };
  }
}

/** Valida el valor que se guarda en un campo propio. null = vacío (permitido). */
export function validarValor(campo: Pick<CampoDef, "tipo" | "opciones">, valor: unknown): { ok: true; valor: string | number | boolean | null } | { ok: false } {
  if (valor === null || valor === undefined || valor === "") return { ok: true, valor: null };
  switch (campo.tipo) {
    case "texto": {
      if (typeof valor !== "string" && typeof valor !== "number") return { ok: false };
      const t = String(valor).trim();
      return t.length <= MAX_TEXTO ? { ok: true, valor: t } : { ok: false };
    }
    case "numero":
    case "dinero": {
      const n = typeof valor === "number" ? valor : Number(String(valor).replace(/[$,\s]/g, ""));
      if (!Number.isFinite(n) || Math.abs(n) > 1e12) return { ok: false };
      if (campo.tipo === "dinero") return n >= 0 ? { ok: true, valor: Math.round(n * 100) / 100 } : { ok: false };
      return { ok: true, valor: n };
    }
    case "fecha": {
      const s = String(valor).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return { ok: false };
      const d = new Date(`${s}T12:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? { ok: true, valor: s } : { ok: false };
    }
    case "si_no": {
      if (typeof valor === "boolean") return { ok: true, valor };
      const s = String(valor).trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      if (["si", "s", "true", "1"].includes(s)) return { ok: true, valor: true };
      if (["no", "n", "false", "0"].includes(s)) return { ok: true, valor: false };
      return { ok: false };
    }
    case "opcion": {
      const s = String(valor).trim().toLowerCase();
      const o = campo.opciones.find((x) => x.toLowerCase() === s);
      return o ? { ok: true, valor: o } : { ok: false };
    }
    case "telefono": {
      const n = canonicoNumero(String(valor));
      return n ? { ok: true, valor: n } : { ok: false };
    }
  }
}

// ── Valores en los registros ────────────────────────────────────────────────

export type ValorCampo = string | number | boolean;

/** Campos activos de un objeto, en orden de creación. */
export const camposActivos = (campos: CampoDef[], objeto: string) => campos.filter((c) => c.objeto === objeto && !c.archivado);

/**
 * Deja solo campos activos de ese objeto y valores válidos para su tipo. Acepta la clave o el nombre
 * visible («Código de cliente»), porque la IA a veces usa uno u otro. Lo inválido se descarta en silencio.
 */
export function limpiarExtra(campos: CampoDef[], objeto: string, raw: unknown): Record<string, ValorCampo> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const activos = camposActivos(campos, objeto);
  const out: Record<string, ValorCampo> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, MAX_CAMPOS_POR_OBJETO)) {
    const campo = activos.find((c) => c.clave === k || c.clave === claveDe(k));
    if (!campo) continue;
    const r = validarValor(campo, v);
    if (r.ok && r.valor !== null) out[campo.clave] = r.valor;
  }
  return out;
}

/** Valor para mostrar en tablero, Excel y mensajes. */
export function mostrarValor(campo: Pick<CampoDef, "tipo">, v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  if (campo.tipo === "si_no") return v === true ? "Sí" : v === false ? "No" : "";
  if (campo.tipo === "dinero" && typeof v === "number") return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(v);
  if (campo.tipo === "fecha" && typeof v === "string") {
    const d = new Date(`${v}T12:00:00Z`);
    return Number.isNaN(d.getTime()) ? v : new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "UTC" }).format(d);
  }
  return String(v);
}

/** «Código de cliente: A12 · Especie: Perro» con los campos que tienen valor. */
export function resumenExtra(campos: CampoDef[], objeto: string, extra: Record<string, unknown> | null | undefined): string {
  if (!extra) return "";
  return camposActivos(campos, objeto).filter((c) => extra[c.clave] !== undefined && extra[c.clave] !== null && extra[c.clave] !== "")
    .map((c) => `${c.nombre}: ${mostrarValor(c, extra[c.clave])}`).join(" · ");
}

/** Primer campo de tipo fecha de los productos («Caduca»), si el negocio tiene uno. */
export const campoFecha = (e: EsquemaNegocio) => camposActivos(e.campos, "productos").find((c) => c.tipo === "fecha") ?? null;

/** «¿Qué se me caduca?»: lo que tiene fecha y todavía queda, de lo más próximo a lo más lejano. */
export function formatearPorFecha(filas: Array<{ producto: { nombre: string; unidad: string; extra?: Record<string, unknown> | null }; stock: number }>, campo: CampoDef, hoy: string): string {
  const dias = (f: string) => Math.round((Date.parse(`${f}T12:00:00Z`) - Date.parse(`${hoy}T12:00:00Z`)) / 86_400_000);
  const con = filas.flatMap((f) => { const v = f.producto.extra?.[campo.clave]; return typeof v === "string" && f.stock > 0 && !Number.isNaN(Date.parse(v)) ? [{ ...f, fecha: v, d: dias(v) }] : []; }).sort((a, b) => a.d - b.d);
  if (!con.length) return `Todavía no tengo fechas de «${campo.nombre}» en lo que te queda. Dímelas al registrar, por ejemplo: «Entraron 20 cajas de mango, caducan el viernes».`;
  const cuando = (d: number) => (d < 0 ? `hace ${-d} ${d === -1 ? "día" : "días"}` : d === 0 ? "hoy" : d === 1 ? "mañana" : `en ${d} días`);
  return `⏳ ${campo.nombre}, de lo más próximo a lo más lejano:\n${con.slice(0, 15).map((f) => `${f.d <= 2 ? "⚠️" : "•"} ${f.producto.nombre}: ${mostrarValor(campo, f.fecha)} (${cuando(f.d)}), ${f.stock < 0 ? 0 : new Intl.NumberFormat("es-MX", { maximumFractionDigits: 3 }).format(f.stock)} ${f.producto.unidad}`).join("\n")}${con.length > 15 ? `\ny ${con.length - 15} más en tu tablero.` : ""}`;
}

/** Lo que la IA necesita saber de los campos y tablas propias del negocio (vacío si no hay). */
export function promptCamposPropios(esquema: EsquemaNegocio): string {
  const desc = (c: CampoDef) => `${c.clave} «${c.nombre}» (${c.tipo}${c.opciones.length ? `: ${c.opciones.join(", ")}` : ""})`;
  const partes: string[] = [];
  const mov = camposActivos(esquema.campos, "movimientos");
  const prod = camposActivos(esquema.campos, "productos");
  if (mov.length) partes.push(`Campos propios de cada movimiento: ${mov.map(desc).join("; ")}. Si el mensaje los menciona, ponlos en "extra" de ese movimiento con su clave. No los inventes ni los pidas si no los dicen.`);
  if (prod.length) partes.push(`Campos propios de cada producto: ${prod.map(desc).join("; ")}. Para guardarlos usa datos_producto; las fechas van como AAAA-MM-DD.`);
  const tablas = esquema.objetos.filter((o) => !o.archivado);
  if (tablas.length) {
    partes.push(`Tablas propias del negocio (usa registrar_en_tabla para guardar y consultar_tabla para buscar):\n${tablas.map((o) => `- ${o.clave} «${o.nombre}»: ${camposActivos(esquema.campos, `o:${o.clave}`).map(desc).join("; ") || "sin campos"}`).join("\n")}`);
  }
  return partes.join("\n");
}

/** Busca una tabla propia por clave o por nombre. */
export function buscarObjeto(esquema: EsquemaNegocio, q: unknown): ObjetoDef | null {
  if (typeof q !== "string" || !q.trim()) return null;
  const k = claveDe(q.replace(/^o:/, ""));
  return esquema.objetos.find((o) => !o.archivado && (o.clave === k || claveDe(o.nombre) === k)) ?? null;
}
