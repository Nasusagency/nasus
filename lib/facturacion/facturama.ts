import "server-only";

/**
 * Cliente mínimo de Facturama (PAC). Solo servidor. Credenciales en FACTURAMA_USER / FACTURAMA_PASSWORD
 * (SENSIBLES, solo Vercel); `FACTURAMA_ENV=produccion` para timbrar de verdad: por omisión usa el SANDBOX, así
 * un olvido nunca timbra algo real. Sin credenciales, nada se llama. Errores: solo códigos, jamás el cuerpo de
 * la respuesta ni los datos fiscales (RFC, razón social) en consola.
 * Rutas y campos comparados con la colección oficial de Postman y los SDK de Facturama (dic-2026). Falta timbrar uno
 * de prueba en su sandbox (ver docs/facturacion-facturama-contabilidad.md).
 */
const base = () => (process.env.FACTURAMA_ENV === "produccion" ? "https://api.facturama.mx" : "https://apisandbox.facturama.mx");
const cred = () => {
  const u = process.env.FACTURAMA_USER?.trim(), p = process.env.FACTURAMA_PASSWORD?.trim();
  return u && p ? `Basic ${Buffer.from(`${u}:${p}`).toString("base64")}` : null;
};
export const facturamaConfigurado = (): boolean => cred() !== null;
export const facturamaEsSandbox = (): boolean => process.env.FACTURAMA_ENV !== "produccion";

export type ResultadoFacturama<T> = { ok: true; data: T } | { ok: false; codigo: string; status: number };

/** Cuenta de Facturama de un negocio del Assistant (caja, fase 3c). Sin ella se usa la de Nasus. */
export interface CuentaFacturama { usuario: string; clave: string; produccion: boolean }
const authDe = (c: CuentaFacturama) => `Basic ${Buffer.from(`${c.usuario}:${c.clave}`).toString("base64")}`;
const baseDe = (c: CuentaFacturama) => (c.produccion ? "https://api.facturama.mx" : "https://apisandbox.facturama.mx");

async function llamar<T>(metodo: string, ruta: string, cuerpo?: unknown, cuenta?: CuentaFacturama): Promise<ResultadoFacturama<T>> {
  const auth = cuenta ? authDe(cuenta) : cred();
  if (!auth) return { ok: false, codigo: "facturama_sin_llaves", status: 503 };
  try {
    const r = await fetch(`${cuenta ? baseDe(cuenta) : base()}${ruta}`, {
      method: metodo, headers: { authorization: auth, "content-type": "application/json", accept: "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo), signal: AbortSignal.timeout(25_000), cache: "no-store",
    });
    if (!r.ok) {
      console.error(`[facturacion] facturama_${metodo.toLowerCase()}_${r.status}`);
      return { ok: false, codigo: `facturama_${r.status}`, status: r.status };
    }
    const txt = await r.text();
    return { ok: true, data: (txt ? JSON.parse(txt) : null) as T };
  } catch {
    console.error("[facturacion] facturama_red");
    return { ok: false, codigo: "facturama_red", status: 502 };
  }
}

export type CfdiTimbrado = { id: string; uuid: string; folio?: string; serie?: string; total?: number; fechaTimbrado?: string };

/** Timbra un CFDI. El cuerpo sale de `aCuerpoFacturama`. */
export async function timbrarCfdi(cuerpo: Record<string, unknown>, cuenta?: CuentaFacturama): Promise<ResultadoFacturama<CfdiTimbrado>> {
  const r = await llamar<{ Id?: string; Folio?: string; Serie?: string; Total?: number; Complement?: { TaxStamp?: { Uuid?: string; Date?: string } } }>("POST", "/3/cfdis", cuerpo, cuenta);
  if (!r.ok) return r;
  const uuid = r.data?.Complement?.TaxStamp?.Uuid;
  if (!r.data?.Id || !uuid) return { ok: false, codigo: "facturama_respuesta_incompleta", status: 502 };
  return { ok: true, data: { id: r.data.Id, uuid, folio: r.data.Folio, serie: r.data.Serie, total: r.data.Total, fechaTimbrado: r.data.Complement?.TaxStamp?.Date } };
}

/** Comprobantes con ese número de orden (para saber si uno que se cortó sí se timbró). `null` = no se pudo consultar. */
export async function buscarPorOrden(orden: string, cuenta?: CuentaFacturama): Promise<unknown | null> {
  const q = new URLSearchParams({ type: "issued", folioStart: "-1", folioEnd: "-1", rfc: "", dateStart: "", dateEnd: "", status: "all", OrderNumber: orden, page: "0" });
  const r = await llamar<unknown>("GET", `/cfdi?${q}`, undefined, cuenta);
  return r.ok ? r.data : null;
}

/** Estado actual de un CFDI en Facturama (para seguir una cancelación en proceso). */
export async function estadoCfdi(id: string, cuenta?: CuentaFacturama): Promise<ResultadoFacturama<{ estado: string | null }>> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) return { ok: false, codigo: "id_invalido", status: 400 };
  const r = await llamar<{ Status?: string }>("GET", `/cfdi/${id}?type=issued`, undefined, cuenta);
  return r.ok ? { ok: true, data: { estado: r.data?.Status ?? null } } : r;
}

/** Acuse de cancelación en PDF (base64). */
export async function acuseCancelacion(id: string): Promise<ResultadoFacturama<{ base64: string }>> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) return { ok: false, codigo: "id_invalido", status: 400 };
  const r = await llamar<{ Content?: string }>("GET", `/acuse/pdf/issued/${id}`);
  if (!r.ok) return r;
  return r.data?.Content ? { ok: true, data: { base64: r.data.Content } } : { ok: false, codigo: "facturama_respuesta_incompleta", status: 502 };
}

/** XML o PDF del CFDI (base64). */
export async function descargarCfdi(id: string, formato: "xml" | "pdf", cuenta?: CuentaFacturama): Promise<ResultadoFacturama<{ base64: string }>> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) return { ok: false, codigo: "id_invalido", status: 400 };
  const r = await llamar<{ Content?: string }>("GET", `/cfdi/${formato}/issued/${id}`, undefined, cuenta);
  if (!r.ok) return r;
  return r.data?.Content ? { ok: true, data: { base64: r.data.Content } } : { ok: false, codigo: "facturama_respuesta_incompleta", status: 502 };
}

/** Motivos de cancelación del SAT: 01 con relación (exige UUID que sustituye), 02 sin relación, 03 no se llevó a cabo, 04 global. */
export async function cancelarCfdi(id: string, motivo: "01" | "02" | "03" | "04", uuidSustituto?: string, cuenta?: CuentaFacturama): Promise<ResultadoFacturama<{ estado: string | null }>> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) return { ok: false, codigo: "id_invalido", status: 400 };
  if (motivo === "01" && !(uuidSustituto && /^[0-9a-fA-F-]{36}$/.test(uuidSustituto))) return { ok: false, codigo: "falta_uuid_sustituto", status: 400 };
  const q = new URLSearchParams({ type: "issued", motive: motivo });
  if (motivo === "01" && uuidSustituto) q.set("uuidReplacement", uuidSustituto);
  const r = await llamar<{ Status?: string }>("DELETE", `/cfdi/${id}?${q}`, undefined, cuenta);
  return r.ok ? { ok: true, data: { estado: r.data?.Status ?? null } } : r;
}

/** Perfil fiscal de la cuenta (RFC, razón social, régimen, CP). Sirve también para comprobar las credenciales. */
export async function perfilFacturama(cuenta: CuentaFacturama): Promise<ResultadoFacturama<unknown>> {
  return llamar<unknown>("GET", "/TaxEntity", undefined, cuenta);
}

/** Perfil, sucursales y plan de la cuenta (sin `cuenta`, la de Nasus), para «Probar conexión». Solo lecturas: no timbra ni gasta folios. */
export async function leerCuentaFacturama(cuenta?: CuentaFacturama): Promise<ResultadoFacturama<{ perfil: unknown; sucursales: unknown; plan: unknown }>> {
  const perfil = await llamar<unknown>("GET", "/TaxEntity", undefined, cuenta);
  if (!perfil.ok) return perfil;
  const [suc, plan] = await Promise.all([llamar<unknown>("GET", "/BranchOffice", undefined, cuenta), llamar<unknown>("GET", "/SuscriptionPlan", undefined, cuenta)]);
  return { ok: true, data: { perfil: perfil.data, sucursales: suc.ok ? suc.data : null, plan: plan.ok ? plan.data : null } };
}

/** Facturama manda el CFDI (PDF y XML) al correo del cliente. El correo no se guarda en Nasus. */
export async function enviarCfdiCorreo(id: string, correo: string, cuenta?: CuentaFacturama): Promise<ResultadoFacturama<null>> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) return { ok: false, codigo: "id_invalido", status: 400 };
  const q = new URLSearchParams({ cfdiType: "issued", cfdiId: id, email: correo });
  const r = await llamar<{ success?: boolean } | null>("POST", `/Cfdi?${q}`, undefined, cuenta);
  if (!r.ok) return r;
  return r.data?.success === false ? { ok: false, codigo: "correo_no_enviado", status: 502 } : { ok: true, data: null };
}
