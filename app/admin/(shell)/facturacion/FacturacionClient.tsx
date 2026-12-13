"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "../_ui/Badge";
import { aplicaRetencionResico, armarFactura, nombreRegimen, type ClienteFila, type EmisorFila, type ProductoFila } from "@/lib/facturacion/armar";
import { calcularTotales } from "@/lib/facturacion/calculo";
import { FORMAS_PAGO, REGIMENES, RFC_GENERICO_NACIONAL, USOS_CFDI } from "@/lib/facturacion/validar";

type Emisor = (EmisorFila & { id: string; csd_estado: string }) | null;
type Cliente = ClienteFila & { id: string; correo: string | null };
type Comprobante = {
  id: string; estado: string; serie: string | null; folio: string | null; uuid_sat: string | null; total: number;
  error_codigo: string | null; timbrada_at: string | null; created_at: string; cliente: { razon_social: string; rfc: string } | null;
};

const campo = "w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200";
const boton = "h-9 rounded-lg bg-[#c4a882] text-black px-4 text-xs disabled:opacity-40";
const secundario = "h-8 rounded-lg border border-zinc-700 px-3 text-xs disabled:opacity-40";
const caja = "rounded-xl border border-zinc-800 p-4 space-y-3 text-xs";

const FORMAS: Record<string, string> = { "01": "Efectivo", "02": "Cheque nominativo", "03": "Transferencia", "04": "Tarjeta de crédito", "28": "Tarjeta de débito", "99": "Por definir" };
const USOS: Record<string, string> = { G01: "Adquisición de mercancías", G03: "Gastos en general", I04: "Equipo de cómputo", S01: "Sin efectos fiscales", CP01: "Pagos" };
const MOTIVOS: Record<string, string> = { "01": "01 · Con errores, con relación (se sustituye)", "02": "02 · Con errores, sin relación", "03": "03 · No se llevó a cabo la operación", "04": "04 · Operación nominativa en factura global" };
const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const TONO: Record<string, "success" | "warning" | "danger" | "neutral" | "info"> = { timbrada: "success", timbrando: "warning", error: "danger", cancelada: "neutral", borrador: "info" };

async function enviar(body: Record<string, unknown>): Promise<{ ok: boolean; t: string; uuid?: string }> {
  const r = await fetch("/api/admin/facturacion", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, t: r.ok ? "Listo." : (j.message ?? "No se pudo."), uuid: j.uuid };
}

export function FacturacionClient(p: { emisor: Emisor; clientes: Cliente[]; productos: ProductoFila[]; comprobantes: Comprobante[]; llaves: boolean; sandbox: boolean }) {
  return <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
    <div className="space-y-6">
      <NuevaFactura {...p} />
      <Facturas comprobantes={p.comprobantes} />
    </div>
    <div className="space-y-6">
      <EmisorForm emisor={p.emisor} />
      <Clientes clientes={p.clientes} emisor={p.emisor} />
      <Productos productos={p.productos} />
    </div>
  </div>;
}

function Msg({ m }: { m: { ok: boolean; t: string } | null }) {
  return m ? <p className={m.ok ? "text-emerald-400" : "text-red-400"}>{m.t}</p> : null;
}

function useAccion() {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  async function correr(body: Record<string, unknown>, okTexto = "Guardado.") {
    setOcupado(true); setMsg(null);
    const r = await enviar(body);
    setOcupado(false);
    setMsg(r.ok ? { ok: true, t: okTexto } : { ok: false, t: r.t });
    if (r.ok) router.refresh();
    return r;
  }
  return { ocupado, msg, correr, setMsg };
}

function EmisorForm({ emisor }: { emisor: Emisor }) {
  const [f, setF] = useState({ rfc: emisor?.rfc ?? "", razon_social: emisor?.razon_social ?? "", regimen_fiscal: emisor?.regimen_fiscal ?? "626", codigo_postal: emisor?.codigo_postal ?? "", serie: emisor?.serie ?? "" });
  const a = useAccion();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return <section className={caja}>
    <h2 className="text-sm font-bold text-zinc-200">Emisor (tus datos fiscales)</h2>
    <p className="text-[10px] text-zinc-600">Tal cual tu constancia de situación fiscal. El sello (CSD) se sube en el panel de Facturama, no aquí: Nasus nunca guarda tu certificado ni su contraseña.</p>
    <div className="grid grid-cols-2 gap-2">
      <label>RFC<input value={f.rfc} onChange={set("rfc")} maxLength={13} className={campo} autoComplete="off" /></label>
      <label>Código postal fiscal<input value={f.codigo_postal} onChange={set("codigo_postal")} maxLength={5} inputMode="numeric" className={campo} /></label>
    </div>
    <label className="block">Nombre o razón social<input value={f.razon_social} onChange={set("razon_social")} maxLength={250} className={campo} /></label>
    <div className="grid grid-cols-[1fr_7rem] gap-2">
      <label>Régimen<select value={f.regimen_fiscal} onChange={set("regimen_fiscal")} className={campo}>{Object.entries(REGIMENES).map(([k, v]) => <option key={k} value={k}>{k} · {v.nombre}</option>)}</select></label>
      <label>Serie<input value={f.serie} onChange={set("serie")} maxLength={10} placeholder="A" className={campo} /></label>
    </div>
    <Msg m={a.msg} />
    <button onClick={() => a.correr({ accion: "emisor", ...f })} disabled={a.ocupado} className={boton}>{emisor ? "Guardar cambios" : "Guardar emisor"}</button>
  </section>;
}

function Clientes({ clientes, emisor }: { clientes: Cliente[]; emisor: Emisor }) {
  const vacio = { rfc: "", razon_social: "", regimen_fiscal: "601", codigo_postal: "", uso_cfdi: "G03", correo: "" };
  const [f, setF] = useState(vacio);
  const [abierto, setAbierto] = useState(false);
  const a = useAccion();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  function publicoGeneral() {
    setF({ rfc: RFC_GENERICO_NACIONAL, razon_social: "PUBLICO EN GENERAL", regimen_fiscal: "616", codigo_postal: emisor?.codigo_postal ?? "", uso_cfdi: "S01", correo: "" });
    setAbierto(true);
  }
  return <section className={caja}>
    <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-zinc-200">Clientes ({clientes.length})</h2>
      <div className="flex gap-2"><button onClick={publicoGeneral} className={secundario}>Público en general</button><button onClick={() => setAbierto(!abierto)} className={secundario}>{abierto ? "Cerrar" : "+ Cliente"}</button></div></div>
    {abierto && <div className="space-y-2 border-t border-zinc-900 pt-3">
      <div className="grid grid-cols-2 gap-2">
        <label>RFC<input value={f.rfc} onChange={set("rfc")} maxLength={13} className={campo} autoComplete="off" /></label>
        <label>C.P. fiscal<input value={f.codigo_postal} onChange={set("codigo_postal")} maxLength={5} inputMode="numeric" className={campo} /></label>
      </div>
      <label className="block">Razón social (como su constancia)<input value={f.razon_social} onChange={set("razon_social")} maxLength={250} className={campo} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label>Régimen<select value={f.regimen_fiscal} onChange={set("regimen_fiscal")} className={campo}>{Object.entries(REGIMENES).map(([k, v]) => <option key={k} value={k}>{k} · {v.nombre}</option>)}</select></label>
        <label>Uso del CFDI<select value={f.uso_cfdi} onChange={set("uso_cfdi")} className={campo}>{USOS_CFDI.map((u) => <option key={u} value={u}>{u}{USOS[u] ? ` · ${USOS[u]}` : ""}</option>)}</select></label>
      </div>
      <label className="block">Correo para enviarle la factura (opcional)<input value={f.correo} onChange={set("correo")} maxLength={200} className={campo} /></label>
      <Msg m={a.msg} />
      <button onClick={async () => { const r = await a.correr({ accion: "cliente", ...f }, "Cliente guardado."); if (r.ok) { setF(vacio); setAbierto(false); } }} disabled={a.ocupado} className={boton}>Guardar cliente</button>
      <p className="text-[10px] text-zinc-600">Si el RFC ya existe, se actualizan sus datos.</p>
    </div>}
    <ul className="divide-y divide-zinc-900">{clientes.map((c) => <li key={c.id} className="py-1.5"><span className="text-zinc-300">{c.razon_social}</span> <span className="text-zinc-600">{c.rfc} · {c.regimen_fiscal} · {c.uso_cfdi}</span></li>)}</ul>
  </section>;
}

function Productos({ productos }: { productos: ProductoFila[] }) {
  const vacio = { descripcion: "", clave_prod_serv: "81112500", clave_unidad: "E48", precio_sin_iva: "", objeto_imp: "02", iva_tasa: "0.16" };
  const [f, setF] = useState(vacio);
  const [abierto, setAbierto] = useState(false);
  const a = useAccion();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return <section className={caja}>
    <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-zinc-200">Productos y servicios ({productos.length})</h2>
      <button onClick={() => setAbierto(!abierto)} className={secundario}>{abierto ? "Cerrar" : "+ Producto"}</button></div>
    {abierto && <div className="space-y-2 border-t border-zinc-900 pt-3">
      <label className="block">Descripción<input value={f.descripcion} onChange={set("descripcion")} maxLength={1000} placeholder="Suscripción mensual Nasus Assistant Pro" className={campo} /></label>
      <div className="grid grid-cols-3 gap-2">
        <label>Clave SAT<input value={f.clave_prod_serv} onChange={set("clave_prod_serv")} maxLength={8} inputMode="numeric" className={campo} /></label>
        <label>Unidad<input value={f.clave_unidad} onChange={set("clave_unidad")} maxLength={3} className={campo} /></label>
        <label>Precio sin IVA<input value={f.precio_sin_iva} onChange={set("precio_sin_iva")} inputMode="decimal" className={campo} /></label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label>Objeto de impuesto<select value={f.objeto_imp} onChange={set("objeto_imp")} className={campo}><option value="02">02 · Sí objeto de impuesto</option><option value="01">01 · No objeto</option><option value="03">03 · Sí objeto, sin desglose</option></select></label>
        <label>IVA<select value={f.iva_tasa} onChange={set("iva_tasa")} disabled={f.objeto_imp !== "02"} className={campo}><option value="0.16">16 %</option><option value="0.08">8 % (frontera)</option><option value="0">0 %</option></select></label>
      </div>
      <p className="text-[10px] text-zinc-600">81112500 = servicios de software (SaaS) · E48 = unidad de servicio. Confirma la clave con tu contador. Si tu precio incluye IVA, divídelo entre 1.16.</p>
      <Msg m={a.msg} />
      <button onClick={async () => { const r = await a.correr({ accion: "producto", ...f }, "Producto guardado."); if (r.ok) { setF(vacio); setAbierto(false); } }} disabled={a.ocupado} className={boton}>Guardar producto</button>
    </div>}
    <ul className="divide-y divide-zinc-900">{productos.map((p) => <li key={p.id} className="py-1.5 flex items-center justify-between gap-2">
      <span className="min-w-0"><span className="text-zinc-300">{p.descripcion}</span> <span className="text-zinc-600">{p.clave_prod_serv} · {p.clave_unidad} · {pesos(p.precio_sin_iva)} + IVA</span></span>
      <button onClick={() => confirm("¿Quitar este producto de la lista? Las facturas ya emitidas no cambian.") && a.correr({ accion: "archivar_producto", id: p.id }, "Quitado.")} className="text-zinc-600 hover:text-red-400" title="Quitar">×</button>
    </li>)}</ul>
  </section>;
}

function NuevaFactura({ emisor, clientes, productos, llaves, sandbox }: { emisor: Emisor; clientes: Cliente[]; productos: ProductoFila[]; llaves: boolean; sandbox: boolean }) {
  const [clienteId, setClienteId] = useState("");
  const [lineas, setLineas] = useState<{ productoId: string; cantidad: string }[]>([{ productoId: "", cantidad: "1" }]);
  const [formaPago, setFormaPago] = useState("03");
  const [metodoPago, setMetodoPago] = useState<"PUE" | "PPD">("PUE");
  const [retenerIsr, setRetenerIsr] = useState(true);
  const a = useAccion();
  const cliente = clientes.find((c) => c.id === clienteId);
  const retencion = Boolean(emisor && cliente && aplicaRetencionResico(emisor, cliente));
  const validas = lineas.filter((l) => l.productoId && Number(l.cantidad) > 0);

  const vista = useMemo(() => {
    if (!emisor || !cliente || !validas.length) return null;
    try {
      const f = armarFactura({ emisor, cliente, productos, lineas: validas.map((l) => ({ productoId: l.productoId, cantidad: Number(l.cantidad) })), formaPago, metodoPago, retenerIsr });
      return calcularTotales(f.conceptos);
    } catch { return null; }
  }, [emisor, cliente, productos, validas, formaPago, metodoPago, retenerIsr]);

  function cambiarMetodo(m: "PUE" | "PPD") { setMetodoPago(m); if (m === "PPD") setFormaPago("99"); else if (formaPago === "99") setFormaPago("03"); }

  async function timbrar() {
    if (!vista || !cliente) return;
    const aviso = sandbox ? "Se timbrará en el SANDBOX (pruebas, sin valor fiscal)." : "Se timbrará una FACTURA REAL ante el SAT. Para corregirla después habrá que cancelarla.";
    if (!confirm(`${aviso}\n\n${cliente.razon_social} · ${pesos(vista.total)}\n\n¿Timbrar?`)) return;
    const r = await a.correr({ accion: "emitir", clienteId, formaPago, metodoPago, retenerIsr, lineas: validas.map((l) => ({ productoId: l.productoId, cantidad: Number(l.cantidad) })) }, "Factura timbrada.");
    if (r.ok) { setLineas([{ productoId: "", cantidad: "1" }]); a.setMsg({ ok: true, t: `Factura timbrada. Folio fiscal: ${r.uuid}` }); }
  }

  if (!emisor) return <section className={caja}><h2 className="text-sm font-bold text-zinc-200">Nueva factura</h2><p className="text-zinc-500">Primero guarda tus datos de emisor (a la derecha).</p></section>;
  return <section className={caja}>
    <h2 className="text-sm font-bold text-zinc-200">Nueva factura</h2>
    <label className="block">Cliente<select value={clienteId} onChange={(e) => setClienteId(e.target.value)} className={campo}><option value="">Elige un cliente…</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.razon_social} · {c.rfc}</option>)}</select></label>
    {cliente && <p className="text-[10px] text-zinc-600">{nombreRegimen(cliente.regimen_fiscal)} · uso {cliente.uso_cfdi} · C.P. {cliente.codigo_postal}</p>}
    <div className="space-y-2">{lineas.map((l, i) => <div key={i} className="grid grid-cols-[1fr_5rem_2rem] gap-2">
      <select value={l.productoId} onChange={(e) => setLineas(lineas.map((x, j) => (j === i ? { ...x, productoId: e.target.value } : x)))} className={campo}><option value="">Concepto…</option>{productos.map((p) => <option key={p.id} value={p.id}>{p.descripcion} · {pesos(p.precio_sin_iva)}</option>)}</select>
      <input value={l.cantidad} onChange={(e) => setLineas(lineas.map((x, j) => (j === i ? { ...x, cantidad: e.target.value } : x)))} inputMode="decimal" aria-label="Cantidad" className={campo} />
      <button onClick={() => setLineas(lineas.length > 1 ? lineas.filter((_, j) => j !== i) : lineas)} className="text-zinc-600 hover:text-red-400" aria-label="Quitar concepto">×</button>
    </div>)}
      <button onClick={() => setLineas([...lineas, { productoId: "", cantidad: "1" }])} className={secundario}>+ Concepto</button></div>
    <div className="grid grid-cols-2 gap-2">
      <label>Método de pago<select value={metodoPago} onChange={(e) => cambiarMetodo(e.target.value as "PUE" | "PPD")} className={campo}><option value="PUE">PUE · Pago en una sola exhibición</option><option value="PPD">PPD · En parcialidades o diferido</option></select></label>
      <label>Forma de pago<select value={formaPago} onChange={(e) => setFormaPago(e.target.value)} disabled={metodoPago === "PPD"} className={campo}>{FORMAS_PAGO.filter((f) => (metodoPago === "PPD" ? f === "99" : f !== "99")).map((f) => <option key={f} value={f}>{f}{FORMAS[f] ? ` · ${FORMAS[f]}` : ""}</option>)}</select></label>
    </div>
    {retencion && <label className="flex items-start gap-2 text-zinc-400"><input type="checkbox" checked={retenerIsr} onChange={(e) => setRetenerIsr(e.target.checked)} className="mt-0.5" />
      <span>Retención de ISR 1.25 % (RESICO facturando a una persona moral). Confírmalo con tu contador.</span></label>}
    {vista && <div className="rounded-lg bg-zinc-900/60 p-3 space-y-1">
      <Fila k="Subtotal" v={vista.subtotal} />
      {vista.descuento > 0 && <Fila k="Descuento" v={-vista.descuento} />}
      <Fila k="IVA trasladado" v={vista.trasladado} />
      {vista.retenido > 0 && <Fila k="Retenciones" v={-vista.retenido} />}
      <div className="border-t border-zinc-800 pt-1"><Fila k="Total" v={vista.total} fuerte /></div>
    </div>}
    <Msg m={a.msg} />
    <button onClick={timbrar} disabled={a.ocupado || !vista || !llaves} className={boton}>{a.ocupado ? "Timbrando…" : sandbox ? "Timbrar (sandbox)" : "Timbrar factura real"}</button>
    {!llaves && <p className="text-[10px] text-amber-300">Faltan las llaves de Facturama en Vercel.</p>}
  </section>;
}

function Fila({ k, v, fuerte }: { k: string; v: number; fuerte?: boolean }) {
  return <div className={`flex justify-between ${fuerte ? "text-zinc-100 font-bold" : "text-zinc-400"}`}><span>{k}</span><span>{pesos(v)}</span></div>;
}

function Facturas({ comprobantes }: { comprobantes: Comprobante[] }) {
  const a = useAccion();
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("02");
  const [sustituto, setSustituto] = useState("");
  return <section className={caja}>
    <h2 className="text-sm font-bold text-zinc-200">Facturas ({comprobantes.length})</h2>
    {!comprobantes.length && <p className="text-zinc-600">Aún no hay facturas.</p>}
    <Msg m={a.msg} />
    <ul className="divide-y divide-zinc-900">{comprobantes.map((c) => <li key={c.id} className="py-2 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0"><span className="text-zinc-300">{c.cliente?.razon_social ?? "—"}</span> <span className="text-zinc-600">{c.serie ?? ""}{c.folio ?? ""} · {new Date(c.timbrada_at ?? c.created_at).toLocaleDateString("es-MX")}</span></span>
        <span className="flex items-center gap-2 shrink-0"><span className="text-zinc-200">{pesos(Number(c.total))}</span><Badge tone={TONO[c.estado] ?? "neutral"}>{c.estado}</Badge></span>
      </div>
      {c.uuid_sat && <p className="text-[10px] text-zinc-600 break-all">{c.uuid_sat}</p>}
      {c.error_codigo && <p className="text-[10px] text-red-400">{c.estado === "timbrando" ? "No sabemos si se timbró (se cortó la conexión): revísalo en Facturama antes de repetirla." : `Error: ${c.error_codigo}`}</p>}
      {c.estado === "timbrada" && <div className="flex flex-wrap gap-2">
        <a href={`/api/admin/facturacion/${c.id}/pdf`} className={secundario + " inline-flex items-center"}>PDF</a>
        <a href={`/api/admin/facturacion/${c.id}/xml`} className={secundario + " inline-flex items-center"}>XML</a>
        <button onClick={() => setCancelando(cancelando === c.id ? null : c.id)} className={secundario}>Cancelar…</button>
      </div>}
      {cancelando === c.id && <div className="space-y-2 rounded-lg border border-red-900/40 p-3">
        <label className="block">Motivo<select value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo}>{Object.entries(MOTIVOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {motivo === "01" && <label className="block">Folio fiscal (UUID) de la factura que la sustituye<input value={sustituto} onChange={(e) => setSustituto(e.target.value)} className={campo} /></label>}
        <button onClick={async () => { if (!confirm("¿Cancelar esta factura ante el SAT? No se puede deshacer.")) return; const r = await a.correr({ accion: "cancelar", id: c.id, motivo, uuidSustituto: sustituto || undefined }, "Factura cancelada."); if (r.ok) setCancelando(null); }} disabled={a.ocupado} className="h-9 rounded-lg bg-red-500/80 text-white px-4 text-xs disabled:opacity-40">Cancelar ante el SAT</button>
        <p className="text-[10px] text-zinc-600">Si el cliente debe aceptar la cancelación, queda en proceso hasta que responda.</p>
      </div>}
    </li>)}</ul>
  </section>;
}
