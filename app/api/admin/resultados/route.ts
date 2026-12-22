import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import type { Res } from "@/lib/facturacion/store";
import { esMes, mesDe } from "@/lib/facturacion/reglas";
import { categoriaValida } from "@/lib/resultados/categorias";
import { mensajeRes } from "@/lib/resultados/mensajes";
import { agregarFijo, agregarMovimiento, confirmarListos, descartarMovimiento, editarFijo, guardarMovimiento, guardarTc, hoyMx, juntarMovimientos, terminarFijo } from "@/lib/resultados/store";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Estado de resultados (admin). Una ruta con `accion`: nuevo | guardar | confirmar_listos | descartar | juntar | fijo_nuevo |
 * fijo_editar | fijo_terminar | tc. Solo sesión de admin (sin ella, 404) y mismo origen.
 */
export async function POST(req: Request) {
  if (!(await isAdminRequest(req))) return new Response("No encontrado", { status: 404 });
  const origin = req.headers.get("origin");
  let mismo = false;
  try { mismo = !!origin && new URL(origin).host === new URL(req.url).host; } catch { mismo = false; }
  if (!mismo) return NextResponse.json({ error: "origen" }, { status: 403 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "json_invalido" }, { status: 400 }); }
  if (!b || typeof b !== "object") return NextResponse.json({ error: "json_invalido" }, { status: 400 });

  const fallo = (codigo: string, status = 400) => NextResponse.json({ error: codigo, message: mensajeRes(codigo) }, { status });
  const responder = (r: Res<unknown>) => (r.ok ? NextResponse.json({ ok: true, ...(r.data && typeof r.data === "object" ? r.data : {}) }) : fallo(r.codigo, r.codigo === "error_guardar" ? 500 : 400));
  const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v : null);
  const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
  const numero = (v: unknown) => { const x = typeof v === "number" ? v : typeof v === "string" && /^[\d,]*\.?\d*$/.test(v.trim()) ? Number(v.replace(/,/g, "") || NaN) : NaN; return Number.isFinite(x) && x < 100_000_000 ? Math.round(x * 100) / 100 : null; };
  /** Campos comunes de un gasto o ingreso; regresa el código del primer error. */
  const campos = (tipo: "gasto" | "ingreso") => {
    const tercero = texto(b.tercero, 160), total = numero(b.total), iva = b.iva === undefined || b.iva === "" ? 0 : numero(b.iva);
    if (!tercero) return "tercero_requerido";
    if (!total) return "monto_invalido";
    if (iva === null || iva > Math.round((total / 1.16) * 16) / 100 + 0.01) return "iva_invalido";
    if (typeof b.fecha !== "string" || !/^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(b.fecha) || new Date(b.fecha).toISOString().slice(0, 10) !== b.fecha || b.fecha > hoyMx()) return "fecha_invalida";
    if (!categoriaValida(b.categoria, tipo)) return "categoria_invalida";
    return { tercero, total, iva, fecha: b.fecha, categoria: b.categoria, concepto: texto(b.concepto, 300) || null };
  };
  const fijo = () => {
    const proveedor = texto(b.proveedor, 160), total = numero(b.total), dia = Number(b.dia);
    if (!proveedor) return "tercero_requerido";
    if (!total) return "monto_invalido";
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) return "dia_invalido";
    if (!categoriaValida(b.categoria, "gasto")) return "categoria_invalida";
    return { proveedor, total, dia, categoria: b.categoria };
  };

  const id = uuid(b.id), intento = uuid(b.intento);
  switch (b.accion) {
    case "nuevo": {
      const tipo = b.tipo === "ingreso" ? "ingreso" : "gasto", v = campos(tipo);
      if (typeof v === "string") return fallo(v);
      return intento ? responder(await agregarMovimiento({ ...v, tipo, intento })) : fallo("json_invalido");
    }
    case "guardar": {
      // En una nota de crédito (XML) el total es negativo y no se edita: solo se validan los demás campos.
      const v = campos(b.tipo === "ingreso" ? "ingreso" : "gasto");
      if (typeof v === "string") return fallo(v);
      return id ? responder(await guardarMovimiento(id, v)) : fallo("no_encontrado");
    }
    case "confirmar_listos": return responder(await confirmarListos());
    case "descartar": return id ? responder(await descartarMovimiento(id)) : fallo("no_encontrado");
    case "juntar": { const con = uuid(b.con); return id && con ? responder(await juntarMovimientos(id, con)) : fallo("no_encontrado"); }
    case "fijo_nuevo": {
      const v = fijo();
      if (typeof v === "string") return fallo(v);
      const mes = mesDe(new Date()), desde = b.desde;
      if (!esMes(desde) || desde > mes || desde < `${Number(mes.slice(0, 4)) - 1}${mes.slice(4)}`) return fallo("desde_invalido");
      return intento ? responder(await agregarFijo({ ...v, desde, intento })) : fallo("json_invalido");
    }
    case "fijo_editar": { const v = fijo(); if (typeof v === "string") return fallo(v); return id ? responder(await editarFijo(id, v)) : fallo("no_encontrado"); }
    case "fijo_terminar": return id ? responder(await terminarFijo(id)) : fallo("no_encontrado");
    case "tc": {
      const tc = b.tc === "" || b.tc === null ? null : Number(b.tc);
      return tc === null || (tc >= 5 && tc <= 60) ? responder(await guardarTc(tc)) : fallo("tc_invalido");
    }
    default: return fallo("accion_invalida");
  }
}
