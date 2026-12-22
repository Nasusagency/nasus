import { NextResponse } from "next/server";
import { unzipSync } from "fflate";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { permitirUso } from "@/lib/seguridad/limites";
import { leerCfdi, MAX_XML } from "@/lib/resultados/cfdi-xml";
import { leerRecibo } from "@/lib/resultados/leer";
import { mensajeRes } from "@/lib/resultados/mensajes";
import { anotar, hoyMx, rfcPropio, tipoDeCambio, type Nuevo } from "@/lib/resultados/store";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_TOTAL = 4_300_000, MAX_XMLS = 200, MAX_ZIP_ABIERTO = 40_000_000;
type Fila = { nombre: string; ok: boolean; mensaje: string };
const clase = (b: Uint8Array): "xml" | "zip" | "pdf" | "imagen" | null => {
  const t = String.fromCharCode(...b.slice(0, 12));
  if (t.startsWith("%PDF")) return "pdf";
  if (t.startsWith("PK\u0003\u0004")) return "zip";
  if ((b[0] === 0xff && b[1] === 0xd8) || t.startsWith("\u0089PNG") || (t.startsWith("RIFF") && t.slice(8) === "WEBP")) return "imagen";
  return /^(\u00ef\u00bb\u00bf)?\s*</.test(t) ? "xml" : null;
};

/**
 * Sube comprobantes (multipart, campo `archivos`): XML o ZIP del SAT se leen con código; PDF y fotos, con IA. Se procesan en
 * memoria y no se guardan. Todo queda «por confirmar». Solo sesión de admin y mismo origen.
 */
export async function POST(req: Request) {
  if (!(await isAdminRequest(req))) return new Response("No encontrado", { status: 404 });
  const origin = req.headers.get("origin");
  let mismo = false;
  try { mismo = !!origin && new URL(origin).host === new URL(req.url).host; } catch { mismo = false; }
  if (!mismo) return NextResponse.json({ error: "origen" }, { status: 403 });
  if (Number(req.headers.get("content-length") ?? "0") > MAX_TOTAL + 100_000) return NextResponse.json({ error: "archivo_grande", message: mensajeRes("archivo_grande") }, { status: 413 });
  let archivos: File[];
  try { archivos = (await req.formData()).getAll("archivos").filter((x): x is File => x instanceof File).slice(0, 60); } catch { return NextResponse.json({ error: "archivo_no_admitido" }, { status: 400 }); }
  if (!archivos.length || archivos.reduce((n, a) => n + a.size, 0) > MAX_TOTAL) return NextResponse.json({ error: archivos.length ? "archivo_grande" : "archivo_no_admitido", message: mensajeRes(archivos.length ? "archivo_grande" : "archivo_no_admitido") }, { status: 400 });

  const filas: Fila[] = [], nuevos: Array<{ nombre: string; m: Nuevo }> = [], xmls: Array<{ nombre: string; texto: string }> = [], hoy = hoyMx();
  const mal = (nombre: string, codigo: string) => { filas.push({ nombre: nombre.slice(0, 80), ok: false, mensaje: mensajeRes(codigo) }); };
  try {
    for (const a of archivos) {
      const bytes = new Uint8Array(await a.arrayBuffer()), k = clase(bytes);
      if (!k) mal(a.name, "archivo_no_admitido");
      else if (k === "xml") { if (bytes.length > MAX_XML) mal(a.name, "archivo_grande"); else xmls.push({ nombre: a.name, texto: new TextDecoder().decode(bytes) }); }
      else if (k === "zip") {
        try {
          // Primero solo se suman los tamaños: un ZIP que al abrirse crece demasiado no se descomprime.
          let abierto = 0, cuantos = 0;
          const es = (f: { name: string; originalSize: number }) => /\.xml$/i.test(f.name) && f.originalSize <= MAX_XML;
          unzipSync(bytes, { filter(f) { if (es(f)) { abierto += f.originalSize; cuantos++; } return false; } });
          if (abierto > MAX_ZIP_ABIERTO || cuantos > MAX_XMLS) { mal(a.name, "archivo_grande"); continue; }
          for (const [nombre, c] of Object.entries(unzipSync(bytes, { filter: es }))) xmls.push({ nombre: nombre.split("/").pop() ?? nombre, texto: new TextDecoder().decode(c) });
          if (!cuantos) mal(a.name, "zip_invalido");
        } catch { mal(a.name, "zip_invalido"); }
      } else {
        if (!(await permitirUso("resultados-lectura", "admin", 100, 86_400_000))) { mal(a.name, "limite"); continue; }
        const r = await leerRecibo(Buffer.from(bytes), k, hoy);
        if (!r.ok) { mal(a.name, r.codigo); continue; }
        const x = r.recibo, mxn = x.moneda === "MXN", tc = mxn ? 1 : x.moneda === "USD" ? await tipoDeCambio() : null;
        nuevos.push({ nombre: a.name, m: { tipo: "gasto", origen: "lectura", fecha: x.fecha ?? hoy, tercero: x.proveedor, rfc: null, concepto: x.concepto || null, categoria: x.categoria === "otros" ? null : x.categoria, total: tc ? Math.round(x.total * tc * 100) / 100 : null, iva: mxn ? x.iva : 0, retenido: 0, moneda: x.moneda, total_original: mxn ? null : x.total, a_credito: false, uuid_sat: x.uuid } });
      }
    }
    const rfc = xmls.length ? await rfcPropio() : null;
    for (const { nombre, texto } of xmls.slice(0, MAX_XMLS)) {
      if (!rfc) { mal(nombre, "falta_emisor"); continue; }
      const r = leerCfdi(texto);
      if (!r.ok) { mal(nombre, r.codigo); continue; }
      const c = r.cfdi, mia = c.emisor.rfc === rfc, paraMi = c.receptor.rfc === rfc, general = c.receptor.rfc === "XAXX010101000";
      if (!mia && !paraMi && !general) { mal(nombre, "otro_rfc"); continue; }
      const otro = mia ? c.receptor : c.emisor;
      nuevos.push({ nombre, m: { tipo: mia ? "ingreso" : "gasto", origen: "xml", fecha: c.fecha > hoy ? hoy : c.fecha, tercero: otro.nombre.slice(0, 160), rfc: /^[A-ZÑ&0-9]{12,13}$/.test(otro.rfc) ? otro.rfc : null, concepto: c.concepto || null, categoria: null, total: c.total, iva: mia || paraMi ? c.iva : 0, retenido: c.retenido, moneda: c.moneda, total_original: c.totalOriginal, a_credito: c.aCredito, uuid_sat: c.uuid } });
    }
    const r = await anotar(nuevos.map((x) => x.m));
    if (!r) return NextResponse.json({ error: "sin_base", message: mensajeRes("sin_base") }, { status: 503 });
    r.forEach((x, i) => { if (x === "nuevo") filas.push({ nombre: nuevos[i].nombre.slice(0, 80), ok: true, mensaje: nuevos[i].m.tipo === "ingreso" ? "Ingreso anotado." : "Gasto anotado." }); else mal(nuevos[i].nombre, x); });
    return NextResponse.json({ ok: true, anotados: r.filter((x) => x === "nuevo").length, filas });
  } catch (e) {
    console.error(`[resultados] subir_${e instanceof Error ? e.name : "error"}`);
    return NextResponse.json({ error: "error_guardar", message: mensajeRes("error_guardar") }, { status: 500 });
  }
}
