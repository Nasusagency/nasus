"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "@/app/admin/(shell)/_ui/router";
import { boton, caja, campo, Msg, secundario } from "../facturacion/FacturacionClient";
import { categoria, categoriasDe } from "@/lib/resultados/categorias";
import { dinero, type Fijo, type Movimiento } from "@/lib/resultados/calculo";

const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
type Evento = { target: { value: string } };

function useAccion() {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  async function correr(body: Record<string, unknown>, okTexto = "Guardado."): Promise<boolean> {
    setOcupado(true); setMsg(null);
    try {
      const r = await fetch("/api/admin/resultados", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = (await r.json().catch(() => ({}))) as { message?: string };
      setMsg({ ok: r.ok, t: r.ok ? okTexto : j.message ?? "No se pudo." });
      if (r.ok) router.refresh();
      return r.ok;
    } catch { setMsg({ ok: false, t: "Sin conexión. Intenta otra vez." }); return false; } finally { setOcupado(false); }
  }
  return { ocupado, msg, correr };
}
const Categorias = ({ tipo, value, onChange }: { tipo: "gasto" | "ingreso"; value: string; onChange: (e: Evento) => void }) => <select value={value} onChange={onChange} className={campo}>{categoriasDe(tipo).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>;

// ── Gastos fijos ──

const COMUNES: Array<[string, string]> = [["Claude (suscripción)", "herramientas"], ["Google Workspace (2 correos)", "herramientas"], ["Meta One", "herramientas"], ["WoopSocial", "herramientas"], ["Dominios", "servidores"], ["Contador", "contador"]];
const vacio = { proveedor: "", categoria: "herramientas", total: "", dia: "1" };

/** Lo que se paga cada mes: se escribe una vez y se anota solo en su día. */
export function Fijos({ fijos, mesActual }: { fijos: Fijo[]; mesActual: string }) {
  const [f, setF] = useState<typeof vacio | null>(null), [desde, setDesde] = useState(mesActual), [intento, setIntento] = useState("");
  const a = useAccion(), total = fijos.reduce((n, x) => n + Math.round(x.total * 100), 0) / 100;
  const abrir = (proveedor = "", cat = "herramientas") => { setF({ ...vacio, proveedor, categoria: cat }); setIntento(crypto.randomUUID()); };
  const set = (k: keyof typeof vacio) => (e: Evento) => setF((x) => x && { ...x, [k]: e.target.value });
  const sugeridos = COMUNES.filter(([n]) => !fijos.some((x) => x.proveedor === n));
  return <section className={caja}>
    <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-zinc-200">Gastos fijos{total > 0 && <span className="font-normal text-zinc-500"> · {dinero(total)} al mes</span>}</h2><button onClick={() => (f ? setF(null) : abrir())} className={`${secundario} shrink-0 whitespace-nowrap`}>{f ? "Cerrar" : "+ Agregar"}</button></div>
    {!fijos.length && !f && <p className="text-zinc-500">Escribe una vez lo que pagas cada mes y se anota solo en su día.</p>}
    {(f || !fijos.length) && sugeridos.length > 0 && <div className="flex flex-wrap gap-2">{sugeridos.map(([n, c]) => <button key={n} onClick={() => abrir(n, c)} className={`${secundario} ${f?.proveedor === n ? "border-[#8a6a2f]" : ""}`}>{n}</button>)}</div>}
    {f && <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); if (await a.correr({ accion: "fijo_nuevo", ...f, dia: Number(f.dia), desde, intento }, "Guardado. Se anota solo cada mes.")) setF(null); }}>
      <label className="block">Qué pagas<input value={f.proveedor} onChange={set("proveedor")} maxLength={160} required className={campo} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label>Cuánto al mes, en pesos<input value={f.total} onChange={set("total")} inputMode="decimal" required className={campo} /></label>
        <label>Día de cobro<input value={f.dia} onChange={set("dia")} inputMode="numeric" maxLength={2} required className={campo} /></label>
        <label>Categoría<Categorias tipo="gasto" value={f.categoria} onChange={set("categoria")} /></label>
        <label>Desde<input type="month" value={desde} max={mesActual} onChange={(e) => setDesde(e.target.value)} required className={campo} /></label>
      </div>
      <p className="text-zinc-500">Si te cobran en dólares, pon lo que sale en tu estado de cuenta.</p>
      <button disabled={a.ocupado} className={boton}>Guardar gasto fijo</button>
    </form>}
    <Msg m={a.msg} />
    <ul className="divide-y divide-black/10">{fijos.map((x) => <FilaFijo key={x.id} x={x} mesActual={mesActual} />)}</ul>
  </section>;
}
function FilaFijo({ x, mesActual }: { x: Fijo; mesActual: string }) {
  const [f, setF] = useState<{ proveedor: string; categoria: string; total: string; dia: string } | null>(null);
  const a = useAccion(), set = (k: "proveedor" | "categoria" | "total" | "dia") => (e: Evento) => setF((y) => y && { ...y, [k]: e.target.value });
  return <li className="py-2">
    <div className="flex items-center justify-between gap-2">
      <span className="min-w-0"><span className="text-zinc-300">{x.proveedor}</span> <span className="text-zinc-500">día {x.dia}{x.hasta === mesActual ? " · termina este mes" : ""}</span></span>
      <span className="flex shrink-0 items-center gap-2"><span className="tabular-nums text-zinc-200">{dinero(x.total)}</span><button onClick={() => setF(f ? null : { proveedor: x.proveedor, categoria: x.categoria, total: String(x.total), dia: String(x.dia) })} className={secundario}>{f ? "Cerrar" : "Cambiar"}</button></span>
    </div>
    {f && <div className="mt-2 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <label>Qué pagas<input value={f.proveedor} onChange={set("proveedor")} maxLength={160} className={campo} /></label>
        <label>Cuánto, en pesos<input value={f.total} onChange={set("total")} inputMode="decimal" className={campo} /></label>
        <label>Día de cobro<input value={f.dia} onChange={set("dia")} inputMode="numeric" maxLength={2} className={campo} /></label>
        <label>Categoría<Categorias tipo="gasto" value={f.categoria} onChange={set("categoria")} /></label>
      </div>
      <p className="text-zinc-500">El cambio vale para los próximos meses. Lo ya anotado se corrige en su mes.</p>
      <div className="flex flex-wrap gap-2">
        <button onClick={async () => { if (await a.correr({ accion: "fijo_editar", id: x.id, ...f, dia: Number(f.dia) })) setF(null); }} disabled={a.ocupado} className={boton}>Guardar</button>
        {!x.hasta && <button onClick={() => confirm(`¿Dejar de anotar ${x.proveedor}? Los meses anteriores se conservan.`) && a.correr({ accion: "fijo_terminar", id: x.id }, "Ya no se anotará.")} disabled={a.ocupado} className={`${secundario} h-9`}>Ya no lo pago</button>}
      </div>
    </div>}
    <Msg m={a.msg} />
  </li>;
}

// ── Subir o escribir ──

/** Las fotos del celular pesan de más para una sola petición: se achican en el navegador antes de mandarlas. */
async function achicar(a: File): Promise<File> {
  if (!a.type.startsWith("image/") || a.size < 900_000) return a;
  try {
    const img = await createImageBitmap(a, { imageOrientation: "from-image" }), k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return b ? new File([b], a.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }) : a;
  } catch { return a; }
}
const LOTE = 3_500_000;
type Fila = { nombre: string; ok: boolean; mensaje: string };

export function Agregar({ rfcListo }: { rfcListo: boolean }) {
  const router = useRouter(), entrada = useRef<HTMLInputElement>(null);
  const [avance, setAvance] = useState<string | null>(null), [filas, setFilas] = useState<Fila[]>([]), [manual, setManual] = useState<"gasto" | "ingreso" | null>(null);
  async function subir(lista: FileList | null) {
    if (!lista?.length) return;
    const archivos = [...lista], total = archivos.length, res: Fila[] = [];
    setFilas([]);
    // Los XML van juntos; cada foto, PDF o ZIP va sola para no pasar del tamaño permitido.
    const lotes: File[][] = []; let xml: File[] = [], peso = 0;
    for (const a of archivos) {
      if (/\.xml$/i.test(a.name)) { if (xml.length >= 50 || peso + a.size > LOTE) { lotes.push(xml); xml = []; peso = 0; } xml.push(a); peso += a.size; } else lotes.push([a]);
    }
    if (xml.length) lotes.push(xml);
    let hechos = 0;
    for (const lote of lotes) {
      setAvance(`Leyendo ${Math.min(hechos + lote.length, total)} de ${total}…`);
      try {
        const f = new FormData();
        for (const a of lote) f.append("archivos", await achicar(a));
        const r = await fetch("/api/admin/resultados/subir", { method: "POST", body: f }), j = (await r.json().catch(() => ({}))) as { filas?: Fila[]; message?: string };
        res.push(...(r.ok && j.filas ? j.filas : lote.map((a) => ({ nombre: a.name, ok: false, mensaje: j.message ?? (r.status === 413 ? "Pesa demasiado." : "No se pudo.") }))));
      } catch { res.push(...lote.map((a) => ({ nombre: a.name, ok: false, mensaje: "Sin conexión." }))); }
      hechos += lote.length;
    }
    setAvance(null); setFilas(res); router.refresh();
    if (entrada.current) entrada.current.value = "";
  }
  const bien = filas.filter((f) => f.ok).length;
  return <section className={caja}>
    <h2 className="text-sm font-bold text-zinc-200">Agregar otros gastos o ingresos</h2>
    <p className="text-zinc-500">Sube la factura (XML o el ZIP del SAT), un PDF o la foto del ticket. El archivo se lee y no se guarda.</p>
    <input ref={entrada} type="file" multiple accept=".xml,.zip,.pdf,image/jpeg,image/png,image/webp" onChange={(e) => subir(e.target.files)} className="sr-only" id="res-archivos" />
    <div className="flex flex-wrap gap-2">
      <button onClick={() => entrada.current?.click()} disabled={!!avance} className={boton}>{avance ?? "Subir archivos"}</button>
      <button onClick={() => setManual(manual === "gasto" ? null : "gasto")} className={`${secundario} h-9`}>Escribir gasto</button>
      <button onClick={() => setManual(manual === "ingreso" ? null : "ingreso")} className={`${secundario} h-9`}>Escribir ingreso</button>
    </div>
    {!rfcListo && <p className="text-amber-700">Para leer XML falta tu RFC: guárdalo en <Link href="/admin/facturacion" className="underline">Facturación</Link>. Los PDF y fotos ya funcionan.</p>}
    {filas.length > 0 && <div role="status">{bien > 0 && <p className="text-emerald-700">{bien === 1 ? "1 anotado" : `${bien} anotados`}: revísalos en «Por confirmar».</p>}<ul className="space-y-0.5">{filas.filter((f) => !f.ok).slice(0, 30).map((f, i) => <li key={i} className="break-words text-amber-700">{f.nombre}: {f.mensaje}</li>)}</ul></div>}
    {manual && <Manual key={manual} tipo={manual} alTerminar={() => setManual(null)} />}
  </section>;
}

type Campos = { tercero: string; concepto: string; categoria: string; total: string; iva: string; fecha: string };
function CamposMov({ tipo, f, set, fijo }: { tipo: "gasto" | "ingreso"; f: Campos; set: (k: keyof Campos) => (e: Evento) => void; fijo?: boolean }) {
  return <div className="grid grid-cols-2 gap-2">
    <label>{tipo === "gasto" ? "A quién le pagaste" : "Quién te pagó"}<input value={f.tercero} onChange={set("tercero")} maxLength={160} disabled={fijo} className={`${campo} disabled:opacity-60`} /></label>
    <label>Total en pesos<input value={f.total} onChange={set("total")} inputMode="decimal" disabled={fijo} className={`${campo} disabled:opacity-60`} /></label>
    <label>{tipo === "gasto" ? "Fecha en que pagaste" : "Fecha en que te pagaron"}<input type="date" value={f.fecha} max={hoy()} onChange={set("fecha")} className={campo} /></label>
    <label>Categoría<Categorias tipo={tipo} value={f.categoria} onChange={set("categoria")} /></label>
    <label>Concepto<input value={f.concepto} onChange={set("concepto")} maxLength={300} className={campo} /></label>
    {!fijo && <label>IVA, solo con factura<input value={f.iva} onChange={set("iva")} inputMode="decimal" placeholder="0" className={campo} /></label>}
  </div>;
}
function Manual({ tipo, alTerminar }: { tipo: "gasto" | "ingreso"; alTerminar: () => void }) {
  const [f, setF] = useState<Campos>({ tercero: "", concepto: "", categoria: tipo === "gasto" ? "otros" : "proyectos", total: "", iva: "", fecha: hoy() }), [intento] = useState(() => crypto.randomUUID()), a = useAccion();
  return <form className="space-y-2 border-t border-zinc-800 pt-3" onSubmit={async (e) => { e.preventDefault(); if (await a.correr({ accion: "nuevo", tipo, intento, ...f })) alTerminar(); }}>
    {tipo === "ingreso" && <p className="text-zinc-500">Solo para lo que ya facturaste por fuera de este panel. Si aún no lo facturas, anótalo en Facturación → «+ Pago recibido» y contará aquí.</p>}
    <CamposMov tipo={tipo} f={f} set={(k) => (e) => setF({ ...f, [k]: e.target.value })} />
    <Msg m={a.msg} />
    <button disabled={a.ocupado} className={boton}>Guardar {tipo}</button>
  </form>;
}

// ── Revisar ──

type Pendiente = { m: Movimiento; doble: { id: string | null; texto: string } | null; listo: boolean };
export function PorConfirmar({ lista }: { lista: Pendiente[] }) {
  const a = useAccion(), listos = lista.filter((x) => x.listo).length;
  return <section className={`${caja} border-amber-600/60`}>
    <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-zinc-200">Por confirmar ({lista.length})</h2>{listos > 1 && <button onClick={() => a.correr({ accion: "confirmar_listos" }, "Confirmados.")} disabled={a.ocupado} className={secundario}>Confirmar {listos} facturas claras</button>}</div>
    <p className="text-zinc-500">Todavía no se suman. Revisa la categoría y confirma.</p>
    <Msg m={a.msg} />
    <ul className="divide-y divide-black/10">{lista.map((x) => <FilaMov key={x.m.id} {...x} />)}</ul>
  </section>;
}
export function Movimientos({ lista }: { lista: Movimiento[] }) {
  if (!lista.length) return null;
  return <details className="rounded-xl border border-zinc-800 p-4 text-xs"><summary className="cursor-pointer font-bold text-zinc-200">Corregir lo anotado este mes ({lista.length})</summary><ul className="mt-2 divide-y divide-black/10">{lista.map((m) => <FilaMov key={m.id} m={m} doble={null} />)}</ul></details>;
}
function FilaMov({ m, doble }: { m: Movimiento; doble: Pendiente["doble"] }) {
  const pendiente = m.estado === "por_confirmar", xml = m.origen === "xml";
  const inicial = (): Campos => ({ tercero: m.tercero, concepto: m.concepto ?? "", categoria: m.categoria, total: m.total === null ? "" : String(m.total), iva: m.iva ? String(m.iva) : "", fecha: m.fecha });
  const [f, setF] = useState<Campos | null>(null), a = useAccion();
  // En un XML los montos no se editan: los de la factura mandan (y una nota de crédito es negativa).
  const guardar = async (v: Campos) => { if (await a.correr({ accion: "guardar", id: m.id, tipo: m.tipo, ...v, ...(xml ? { total: Math.abs(m.total ?? 0), iva: 0 } : {}) }, "Confirmado.")) setF(null); };
  return <li className="space-y-1.5 py-2.5">
    <div className="flex items-start justify-between gap-3">
      <span className="min-w-0 break-words"><span className="text-zinc-300">{m.tercero}</span> <span className="text-zinc-500">{m.concepto ? `${m.concepto} · ` : ""}{m.fecha} · {categoria(m.categoria).nombre}{m.tipo === "ingreso" ? " · ingreso" : ""}{m.uuid_sat ? " · con factura" : ""}</span></span>
      <span className={`shrink-0 tabular-nums ${m.tipo === "ingreso" ? "text-emerald-700" : "text-zinc-200"}`}>{m.total === null ? `${m.total_original} ${m.moneda}` : dinero(m.total)}</span>
    </div>
    {pendiente && m.total === null && <p className="text-amber-700">Está en {m.moneda}: abre «Editar» y pon cuánto te cobraron en pesos.</p>}
    {pendiente && m.total !== null && m.moneda !== "MXN" && !xml && <p className="text-amber-700">Son {m.total_original} {m.moneda} al tipo de cambio guardado. Si sabes cuánto te cobraron, corrígelo.</p>}
    {pendiente && m.a_credito && <p className="text-amber-700">Es a crédito (PPD): pon la fecha en que se pagó, o déjala aquí hasta que se pague.</p>}
    {pendiente && doble && <p className="text-amber-700">{doble.texto}</p>}
    {f && <CamposMov tipo={m.tipo} f={f} set={(k) => (e) => setF({ ...f, [k]: e.target.value })} fijo={xml} />}
    <div className="flex flex-wrap gap-2">
      {pendiente && doble?.id && !f && <button onClick={() => a.correr({ accion: "juntar", id: m.id, con: doble.id }, "Listo: cuenta una sola vez.")} disabled={a.ocupado} className={secundario}>Es el mismo</button>}
      {f ? <button onClick={() => guardar(f)} disabled={a.ocupado} className={secundario}>{pendiente ? "Confirmar" : "Guardar"}</button>
        : pendiente && m.total !== null && !m.a_credito && <button onClick={() => guardar(inicial())} disabled={a.ocupado} className={secundario}>{doble ? "Es otro: confirmar" : "Confirmar"}</button>}
      <button onClick={() => setF(f ? null : inicial())} className={secundario}>{f ? "Cerrar" : "Editar"}</button>
      <button onClick={() => (pendiente || confirm("¿Quitarlo del estado de resultados?")) && a.correr({ accion: "descartar", id: m.id }, "Quitado.")} disabled={a.ocupado} className={secundario}>{pendiente ? "No es del negocio" : "Quitar"}</button>
    </div>
    <Msg m={a.msg} />
  </li>;
}

export function TipoCambio({ tc }: { tc: number | null }) {
  const [v, setV] = useState(tc ? String(tc) : ""), a = useAccion();
  return <div className="mt-3 border-t border-zinc-800 pt-3"><div className="flex items-end gap-2"><label>Pesos por dólar, para los estimados<input value={v} onChange={(e) => setV(e.target.value)} inputMode="decimal" className={campo} /></label><button onClick={() => a.correr({ accion: "tc", tc: v })} disabled={a.ocupado} className={boton}>Guardar</button></div><Msg m={a.msg} /></div>;
}
