import { escribirXlsx, type Celda } from "@/lib/excel/escribir";
import { mesAnterior, nombreMes } from "@/lib/facturacion/reglas";
import { categoria, CATEGORIAS } from "./categorias";
import { estadoDe, explicar, ivaDelMes, mesesDelAnio, partidasDe, type Datos, type Estado } from "./calculo";

const ORIGEN: Record<string, string> = { xml: "XML del SAT", lectura: "Foto o PDF", manual: "A mano", fijo: "Gasto fijo" };
/** Excel del mes (puro): estado de resultados, detalle peso por peso y movimientos con su folio fiscal. */
export function excelResultados(d: Datos, mes: string, enCurso: boolean): Uint8Array<ArrayBuffer> {
  const { partidas, avisos } = partidasDe(d), ant = mesAnterior(mes);
  const col: Estado[] = [estadoDe(partidas, [mes]), estadoDe(partidas, [ant]), estadoDe(partidas, mesesDelAnio(mes))];
  const p = (n: number): Celda => ({ pesos: n }), fila = (t: string, f: (e: Estado) => number): Celda[] => [t, ...col.map((e) => p(f(e)))];
  const grupo = (g: string) => CATEGORIAS.filter((c) => c.grupo === g && col.some((e) => e.porCategoria[c.id])).map((c) => fila(`  ${c.nombre}`, (e) => e.porCategoria[c.id] ?? 0));
  const iva = ivaDelMes(d, mes);
  return escribirXlsx([
    { nombre: "Estado de resultados", anchos: [44, 18, 18, 18], filas: [
      [`Nasus · Estado de resultados de ${nombreMes(mes)}${enCurso ? " (mes en curso)" : ""}`], ["Por lo cobrado y lo pagado, en pesos y sin IVA. Es para administrar el negocio: no sustituye la declaración."], [],
      ["", nombreMes(mes), nombreMes(ant), `Año ${mes.slice(0, 4)}`],
      fila("Ingresos", (e) => e.ingresos), ...grupo("ingreso"), fila("Costo de dar el servicio", (e) => e.costos), ...grupo("costo"), fila("Utilidad bruta", (e) => e.bruta),
      fila("Gastos del negocio", (e) => e.gastos), ...grupo("gasto"), fila("Utilidad antes de impuestos", (e) => e.utilidad), [],
      ...explicar(mes, col[0], col[1], enCurso).map((t): Celda[] => [t]), ...avisos.filter((a) => a.mes === mes).map((a): Celda[] => [`Aviso: ${a.texto}`]), [],
      ["IVA cobrado a clientes", p(iva.cobrado)], ["IVA pagado con factura", p(iva.pagado)],
    ] },
    { nombre: "Detalle", anchos: [12, 34, 60, 14, 12], filas: [["Fecha", "Categoría", "Concepto", "Monto sin IVA", "Estimado"], ...partidas.filter((x) => x.mes === mes).map((x): Celda[] => [x.estimado ? "" : x.fecha, categoria(x.categoria).nombre, x.texto, p(x.monto), x.estimado ? "sí" : ""])] },
    { nombre: "Gastos e ingresos anotados", anchos: [12, 10, 36, 44, 30, 14, 12, 12, 14, 40], filas: [["Fecha", "Tipo", "Proveedor o cliente", "Concepto", "Categoría", "Total", "IVA", "Retenido", "Origen", "Folio fiscal"],
      ...d.movimientos.filter((m) => m.estado === "confirmado" && m.fecha.startsWith(mes)).map((m): Celda[] => [m.fecha, m.tipo, m.tercero, m.concepto ?? "", categoria(m.categoria).nombre, p(m.total ?? 0), p(m.iva), p(m.retenido), ORIGEN[m.origen], m.uuid_sat ?? ""])] },
  ]);
}
