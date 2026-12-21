import { escribirXlsx, MIME_XLSX, type Celda } from "@/lib/excel/escribir";
import type { FacturaExtraccion } from "./types";

/** Importe con formato de pesos en Excel (el valor sigue siendo un número). */
const pesos = (n: number): Celda => (typeof n === "number" ? { pesos: n } : n);

function safeStr(v: string | null | undefined) {
  return v ?? "";
}

/** Arma el archivo (sin descargarlo). */
export function facturasXlsx(data: FacturaExtraccion): Uint8Array<ArrayBuffer> {
  // ── Hoja 1: Resumen ─────────────────────────────────────────────
  const resumenRows: Celda[][] = [
    ["NASUS FACTURAS — RESUMEN"],
    [],
    ["Tipo", data.tipo === "google" ? "Google Ads" : "Meta Ads"],
    ["Número de documento", safeStr(data.numero_documento)],
    ["Fecha", safeStr(data.fecha)],
    ["Período", safeStr(data.periodo)],
    ["RFC Emisor", safeStr(data.rfc_emisor)],
    ["RFC Receptor", safeStr(data.rfc_receptor)],
    [],
    ["Subtotal", pesos(data.subtotal)],
    ["IVA 16%", pesos(data.iva)],
    ["Total", pesos(data.total)],
    [],
    ["─── RESUMEN POR CUENTA ───"],
    ["Cuenta", "ID Cuenta", "Campañas", "Total MXN"],
  ];

  for (const c of data.cuentas) {
    resumenRows.push([
      c.nombre,
      safeStr(c.id_cuenta),
      c.campanas.length,
      c.total,
    ]);
  }

  // ── Hoja 2: Detalle de Campañas ─────────────────────────────────
  const detalleRows: Celda[][] = [
    ["Cuenta", "ID Cuenta", "Campaña", "Cantidad", "Unidades", "Importe MXN"],
  ];

  for (const cuenta of data.cuentas) {
    for (const camp of cuenta.campanas) {
      detalleRows.push([
        cuenta.nombre,
        cuenta.id_cuenta ?? "",
        camp.nombre,
        camp.cantidad ?? "",
        camp.unidades ?? "",
        pesos(camp.importe),
      ]);
    }
    // Subtotal row per account
    detalleRows.push([
      `SUBTOTAL — ${cuenta.nombre}`,
      "",
      "",
      "",
      "",
      pesos(cuenta.subtotal),
    ]);
  }

  // Grand total row
  detalleRows.push(["", "", "", "", "IVA 16%", pesos(data.iva)]);
  detalleRows.push(["", "", "", "", "TOTAL GENERAL", pesos(data.total)]);

  // ── Hoja 3: Para Contabilidad ────────────────────────────────────
  const contabRows: Celda[][] = [
    ["Período", "RFC Emisor", "RFC Receptor", "Subtotal", "IVA 16%", "Total"],
    [
      safeStr(data.periodo),
      safeStr(data.rfc_emisor),
      safeStr(data.rfc_receptor),
      pesos(data.subtotal),
      pesos(data.iva),
      pesos(data.total),
    ],
  ];

  return escribirXlsx([
    { nombre: "Resumen", filas: resumenRows, anchos: [28, 20, 12, 16] },
    { nombre: "Detalle de Campañas", filas: detalleRows, anchos: [30, 18, 40, 12, 14, 16] },
    { nombre: "Para Contabilidad", filas: contabRows, anchos: [24, 18, 18, 16, 16, 16] },
  ]);
}

export function downloadExcel(data: FacturaExtraccion) {
  const periodo = (data.periodo ?? "sin-periodo")
    .replace(/\s+/g, "-")
    .replace(/[/\\]/g, "-")
    .replace(/[^a-zA-Z0-9-_áéíóúÁÉÍÓÚ]/g, "");
  const rfc = (data.rfc_receptor ?? "sin-rfc").replace(/[^A-Z0-9]/gi, "");
  const filename = `Nasus_Facturas_${periodo}_${rfc}.xlsx`;

  const blob = new Blob([facturasXlsx(data)], { type: MIME_XLSX });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
