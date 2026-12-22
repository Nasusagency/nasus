"use client";

import { useCallback, useMemo, useState } from "react";
import type { ClienteCaja, FormaCobro, FormaPago, ProductoCaja } from "@/lib/asistente/caja";
import { buscarPorCodigo, folioTexto, FORMAS_PAGO, limpiarCodigo, NOMBRE_FORMA, ticketTexto } from "@/lib/asistente/caja";
import Escaner, { hayEscaner } from "./Escaner";
import CobroMp, { type CobroPendiente, type FacturaTicket } from "./CobroMp";
import Corte from "./Corte";
import Pedidos from "./Pedidos";
import Copiar from "./Copiar";

type Linea = { clave: string; productoId: string | null; nombre: string; unidad: string; cantidad: number; precio: string };

const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const precioNum = (s: string) => { const n = Number(s.replace(/[$,\s]/g, "")); return s.trim() && Number.isFinite(n) && n >= 0 ? n : null; };
const waNumero = (tel: string | null) => (tel && /^52\d{10}$/.test(tel) ? tel : null);

/** Caja (punto de venta) del tablero: productos más vendidos, carrito, cliente y forma de cobro. */
export default function Caja(props: { token: string; negocio: string; productos: ProductoCaja[]; clientes: ClienteCaja[]; soloLectura: boolean; puedeLigar: boolean; mp: "conectada" | "con_error" | null; rol: "dueno" | "encargado" | "equipo" }) {
  const [vista, setVista] = useState<"cobrar" | "pedidos" | "corte">("cobrar");
  const vistas = [["cobrar", "Cobrar"], ["pedidos", "Pedidos"], ["corte", "Corte de hoy"]] as const;
  const i = vistas.findIndex(([v]) => v === vista);
  return <div className="space-y-4">
    {/* Pastilla que se desliza a la pestaña elegida (columnas iguales: se mueve de 100 % en 100 %). */}
    <div className="relative grid w-full max-w-md grid-cols-3 rounded-full border border-white/10 p-1" role="tablist">
      <span aria-hidden="true" className="mi-pastilla absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-[#c4a882]" style={{ transform: `translateX(${i * 100}%)` }} />
      {vistas.map(([v, nombre]) => <button key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)}
        className={`mi-press relative z-10 rounded-full px-2 py-1.5 text-sm transition-colors ${vista === v ? "font-semibold text-[#050508]" : "text-zinc-400 hover:text-[#f6f3ec]"}`}>{nombre}</button>)}
    </div>
    {vista === "cobrar" ? <Cobrar {...props} /> : vista === "pedidos" ? <Pedidos token={props.token} negocio={props.negocio} clientes={props.clientes} soloLectura={props.soloLectura} /> : <Corte token={props.token} negocio={props.negocio} soloLectura={props.soloLectura} rol={props.rol} />}
  </div>;
}

function Cobrar({ token, negocio, productos: inicial, clientes, soloLectura, puedeLigar, mp }: { token: string; negocio: string; productos: ProductoCaja[]; clientes: ClienteCaja[]; soloLectura: boolean; puedeLigar: boolean; mp: "conectada" | "con_error" | null }) {
  const [conEnlace, setConEnlace] = useState(false);
  const [cobroMp, setCobroMp] = useState<(CobroPendiente & { lineas: Array<{ nombre: string; unidad: string; cantidad: number; precio: number | null }>; cliente: string | null; descuento: number; tel: string | null }) | null>(null);
  const [productos, setProductos] = useState(inicial);
  const [escaneando, setEscaneando] = useState(false);
  const [sinCodigo, setSinCodigo] = useState<string | null>(null);
  const [ligarA, setLigarA] = useState("");
  const [conDescuento, setConDescuento] = useState(false);
  const [descTipo, setDescTipo] = useState<"monto" | "porcentaje">("monto");
  const [descValor, setDescValor] = useState("");
  const [formaPago, setFormaPago] = useState<FormaPago>("efectivo");
  const [recibe, setRecibe] = useState("");
  const [deuda, setDeuda] = useState<string | null>(null);
  const [apartar, setApartar] = useState(false);
  const [anticipo, setAnticipo] = useState("");
  const [para, setPara] = useState("");
  const [nota, setNota] = useState("");
  const [busca, setBusca] = useState("");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [cliente, setCliente] = useState("");
  const [forma, setForma] = useState<FormaCobro>("contado");
  const [abono, setAbono] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<{ texto: string; tel: string | null; titulo?: string; qr?: string | null; nota?: string } | null>(null);

  const q = norm(busca);
  const visibles = useMemo(() => (q ? productos.filter((p) => norm(p.nombre).includes(q) || (p.sku != null && norm(p.sku) === q)) : productos).slice(0, 40), [productos, q]);
  const sugeridos = useMemo(() => { const c = norm(cliente); return c ? clientes.filter((x) => norm(x.nombre).includes(c) && norm(x.nombre) !== c).slice(0, 5) : []; }, [clientes, cliente]);
  const elegido = clientes.find((x) => norm(x.nombre) === norm(cliente)) ?? null;
  const subtotal = Math.round(lineas.reduce((s, l) => s + (precioNum(l.precio) ?? 0) * l.cantidad, 0) * 100) / 100;
  const descV = conDescuento && !apartar ? precioNum(descValor) : null;
  const descuento = descV ? Math.round((descTipo === "porcentaje" ? (subtotal * descV) / 100 : descV) * 100) / 100 : 0;
  const descuentoMal = descuento > 0 && (descuento >= subtotal || (descTipo === "porcentaje" && descV! >= 100));
  /** Cuántos productos lleva la venta; la cuenta rebota también al cambiar cantidades. */
  const piezas = lineas.reduce((n, l) => n + l.cantidad, 0);
  const total = descuentoMal ? subtotal : Math.round((subtotal - descuento) * 100) / 100;
  const sinPrecio = lineas.some((l) => precioNum(l.precio) == null);

  function agregar(p: { id: string | null; nombre: string; unidad: string; precio: number | null }) {
    setTicket(null); setError(null);
    setLineas((ls) => {
      const i = ls.findIndex((l) => (p.id ? l.productoId === p.id : !l.productoId && norm(l.nombre) === norm(p.nombre)));
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, cantidad: l.cantidad + 1 } : l));
      return [...ls, { clave: crypto.randomUUID(), productoId: p.id, nombre: p.nombre, unidad: p.unidad, cantidad: 1, precio: p.precio != null ? String(p.precio) : "" }];
    });
  }
  /** Lector de código (USB/Bluetooth escribe y da Enter; la cámara llama igual). */
  const escaneado = useCallback((texto: string) => {
    setEscaneando(false);
    const p = buscarPorCodigo(productos, texto);
    if (p) { agregar(p); setBusca(""); setSinCodigo(null); return; }
    const c = limpiarCodigo(texto);
    if (c && /\d{4,}/.test(c)) { setSinCodigo(c); setBusca(""); return; }
    const q2 = norm(texto);
    const unico = productos.filter((x) => norm(x.nombre).includes(q2));
    if (q2 && unico.length === 1) { agregar(unico[0]); setBusca(""); }
  }, [productos]);

  async function ligar() {
    const p = productos.find((x) => x.id === ligarA);
    if (!sinCodigo || !p) return;
    setEnviando(true); setError(null);
    const r = await fetch(`/api/asistente/${token}/caja`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "codigo", productoId: p.id, codigo: sinCodigo }) }).catch(() => null);
    const j = r ? (await r.json().catch(() => null)) as { ok?: boolean; message?: string } | null : null;
    setEnviando(false);
    if (!j?.ok) { setError(j?.message ?? "No se pudo guardar el código."); return; }
    const codigo = sinCodigo;
    setProductos((ps) => ps.map((x) => (x.id === p.id ? { ...x, sku: codigo } : x)));
    agregar(p); setSinCodigo(null); setLigarA("");
  }

  const cambiar = (clave: string, cambio: Partial<Linea>) => setLineas((ls) => ls.map((l) => (l.clave === clave ? { ...l, ...cambio } : l)).filter((l) => l.cantidad > 0));

  async function apartarPedido() {
    if (!cliente.trim()) { setError("Para apartar, escribe para quién es."); return; }
    setEnviando(true); setError(null);
    const cuerpo = {
      accion: "pedido", cliente: cliente.trim(), anticipo: precioNum(anticipo) ?? 0, entregaPara: para || null, nota: nota.trim() || null, formaPago,
      lineas: lineas.map((l) => ({ productoId: l.productoId, nombre: l.productoId ? null : l.nombre, unidad: l.unidad, cantidad: l.cantidad, precio: precioNum(l.precio) })),
    };
    const r = await fetch(`/api/asistente/${token}/caja`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const j = r ? (await r.json().catch(() => null)) as { ok?: boolean; message?: string; pedido?: { total: number; anticipo: number; lineas: Array<{ nombre: string; unidad: string; cantidad: number }> } } | null : null;
    setEnviando(false);
    if (!j?.ok || !j.pedido) { setError(j?.message ?? "No se pudo apartar. Revisa tu conexión."); return; }
    const p = j.pedido;
    const texto = [`📦 ${negocio}`, `Pedido de ${cuerpo.cliente}`, para ? `Para: ${para.split("-").reverse().join("/")}` : null, "",
      ...p.lineas.map((l) => `• ${l.cantidad} ${l.unidad} ${l.nombre}`), "", p.total > 0 ? `Total: ${pesos(p.total)}` : null,
      p.anticipo > 0 ? `Anticipo: ${pesos(p.anticipo)} · resta ${pesos(Math.max(0, p.total - p.anticipo))}` : null, "", "Te avisamos cuando esté listo."].filter((x) => x !== null).join("\n");
    setTicket({ texto, tel: waNumero(elegido?.telefono ?? null), titulo: "✓ Pedido apartado" });
    setLineas([]); setCliente(""); setApartar(false); setAnticipo(""); setPara(""); setNota("");
  }

  async function cobrarConEnlace() {
    if (descuentoMal) { setError("El descuento debe ser menor al total."); return; }
    setEnviando(true); setError(null);
    const lineasVenta = lineas.map((l) => ({ productoId: l.productoId, nombre: l.productoId ? null : l.nombre, unidad: l.unidad, cantidad: l.cantidad, precio: precioNum(l.precio) }));
    const cuerpo = { accion: "cobro_mp", lineas: lineasVenta, cliente: cliente.trim() || null, descuento: descuento > 0 ? { tipo: descTipo, valor: descV } : null };
    const r = await fetch(`/api/asistente/${token}/caja`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const j = r ? (await r.json().catch(() => null)) as { ok?: boolean; message?: string; id?: string; enlace?: string; qr?: string; monto?: number; descuento?: number } | null : null;
    setEnviando(false);
    if (!j?.ok || !j.id || !j.enlace || !j.qr) { setError(j?.message ?? "No se pudo crear el enlace. Revisa tu conexión."); return; }
    setCobroMp({ id: j.id, enlace: j.enlace, qr: j.qr, monto: j.monto ?? total, descuento: j.descuento ?? 0, cliente: cuerpo.cliente, tel: waNumero(elegido?.telefono ?? null),
      lineas: lineas.map((l) => ({ nombre: l.nombre, unidad: l.unidad, cantidad: l.cantidad, precio: precioNum(l.precio) })) });
    setLineas([]); setCliente(""); setConDescuento(false); setDescValor(""); setTicket(null);
  }

  const alPagar = useCallback((folio: number | null, factura: FacturaTicket | null) => {
    const c = cobroMp;
    if (!c) return;
    const fecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" }).format(new Date());
    setTicket({ texto: ticketTexto(negocio, c.lineas, { total: c.monto, forma: "contado", abono: null, cliente: c.cliente, formaPago: "mercadopago", folio, descuento: c.descuento, enlaceFactura: factura?.enlace }, fecha), tel: c.tel, qr: factura?.qr, titulo: "✓ Pagado con Mercado Pago" });
    setCobroMp(null);
  }, [cobroMp, negocio]);

  async function cobrar() {
    if (apartar) return apartarPedido();
    if (conEnlace && forma === "contado") return cobrarConEnlace();
    setEnviando(true); setError(null);
    const cuerpo = {
      lineas: lineas.map((l) => ({ productoId: l.productoId, nombre: l.productoId ? null : l.nombre, unidad: l.unidad, cantidad: l.cantidad, precio: precioNum(l.precio) })),
      cliente: cliente.trim() || null, forma, abono: forma === "abono" ? precioNum(abono) : null, formaPago: forma === "fiado" ? null : formaPago,
      descuento: descuento > 0 ? { tipo: descTipo, valor: descV } : null,
    };
    if (descuentoMal) { setEnviando(false); setError("El descuento debe ser menor al total."); return; }
    const r = await fetch(`/api/asistente/${token}/caja`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const j = r ? (await r.json().catch(() => null)) as { ok?: boolean; message?: string; total?: number; debeAhora?: number | null; folio?: number | null; descuento?: number; factura?: FacturaTicket | null; facturandoSola?: boolean; lineas?: Array<{ nombre: string; unidad: string; cantidad: number; precio: number | null }> } | null : null;
    setEnviando(false);
    if (!j?.ok || !j.lineas) { setError(j?.message ?? "No se pudo registrar. Revisa tu conexión."); return; }
    const fecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" }).format(new Date());
    setTicket({ texto: ticketTexto(negocio, j.lineas, { total: j.total ?? total, forma, abono: cuerpo.abono, cliente: cuerpo.cliente, debeAhora: j.debeAhora, formaPago: cuerpo.formaPago, folio: j.folio, descuento: j.descuento, enlaceFactura: j.factura?.enlace }, fecha), tel: waNumero(elegido?.telefono ?? null), qr: j.factura?.qr, nota: j.facturandoSola ? "🧾 Su factura se está haciendo sola." : undefined });
    setLineas([]); setCliente(""); setForma("contado"); setAbono(""); setRecibe(""); setConDescuento(false); setDescValor("");
  }

  /** Cobrar una deuda sin vender nada. */
  async function cobrarDeuda() {
    const monto = precioNum(deuda ?? "");
    if (!elegido || !monto) { setError("Escribe cuánto pagó."); return; }
    setEnviando(true); setError(null);
    const r = await fetch(`/api/asistente/${token}/caja`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "pago", cliente: elegido.nombre, monto, formaPago }) }).catch(() => null);
    const j = r ? (await r.json().catch(() => null)) as { ok?: boolean; message?: string; debeAhora?: number; folio?: number | null } | null : null;
    setEnviando(false);
    if (!j?.ok) { setError(j?.message ?? "No se pudo registrar. Revisa tu conexión."); return; }
    const folio = folioTexto(j.folio);
    const fecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" }).format(new Date());
    const texto = [`🧾 ${negocio}`, ...(folio ? [`Folio ${folio}`] : []), fecha, `Cliente: ${elegido.nombre}`, "", `Pago recibido: ${pesos(monto)} (${NOMBRE_FORMA[formaPago].toLowerCase()})`,
      (j.debeAhora ?? 0) > 0 ? `Saldo pendiente: ${pesos(j.debeAhora ?? 0)}` : "Cuenta saldada ✓", "", "¡Gracias!"].join("\n");
    setTicket({ texto, tel: waNumero(elegido.telefono) });
    setDeuda(null); setCliente("");
  }

  const boton = (activo: boolean) => `mi-press rounded-full border px-3 py-1.5 text-xs transition-colors ${activo ? "border-[#c4a882] bg-[#c4a882]/10 text-[#f6f3ec]" : "border-white/10 text-zinc-400"}`;

  return <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
    <section className="min-w-0 space-y-3">
      <div className="flex gap-2">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && busca.trim() && !soloLectura) { e.preventDefault(); escaneado(busca.trim()); } }}
          placeholder="Buscar producto o escanear código…" aria-label="Buscar producto o código de barras" className="w-full rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm" />
        {!soloLectura && hayEscaner() && <button type="button" onClick={() => setEscaneando(true)} aria-label="Escanear con la cámara" className="shrink-0 rounded-lg border border-white/10 px-3 text-sm">📷</button>}
      </div>
      {escaneando && <Escaner onCodigo={escaneado} onCerrar={() => setEscaneando(false)} />}
      {sinCodigo && <div className="space-y-2 rounded-xl border border-amber-300/30 bg-amber-300/5 p-3 text-sm">
        <p className="text-amber-200">El código <span className="font-mono">{sinCodigo}</span> no está ligado a ningún producto.</p>
        {puedeLigar && productos.length > 0 ? <div className="flex flex-wrap items-center gap-2">
          <select value={ligarA} onChange={(e) => setLigarA(e.target.value)} aria-label="Producto para este código" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0d0d14] px-2 py-1.5 text-sm">
            <option value="">¿De qué producto es?</option>
            {[...productos].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map((p) => <option key={p.id} value={p.id}>{p.nombre}{p.sku ? ` (ya tiene ${p.sku})` : ""}</option>)}
          </select>
          <button type="button" disabled={!ligarA || enviando} onClick={ligar} className="rounded-lg bg-[#c4a882] px-3 py-1.5 text-sm font-semibold text-[#050508] disabled:opacity-50">Ligar y agregar</button>
        </div> : <p className="text-xs text-zinc-400">{puedeLigar ? "Primero registra el producto." : "Pídele al dueño o al encargado que lo ligue desde la caja."}</p>}
        <button type="button" onClick={() => setSinCodigo(null)} className="text-xs text-zinc-500">Cerrar</button>
      </div>}
      {productos.length === 0 && !q && <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-zinc-400">Aún no tienes productos. Escribe uno en el buscador y agrégalo, o registra tus ventas por WhatsApp: la caja se arma sola con lo que vendes.</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {visibles.map((p) => <button key={p.id} type="button" disabled={soloLectura} onClick={() => agregar(p)}
          className="mi-press rounded-xl border border-white/10 bg-white/[.02] p-3 text-left transition-[border-color,transform] hover:border-[#c4a882]/60 disabled:opacity-60">
          <span className="block truncate text-sm text-[#f6f3ec]">{p.nombre}</span>
          <span className="mt-1 block font-mono text-xs text-zinc-400">{p.precio != null ? pesos(p.precio) : "sin precio"} · {p.unidad}</span>
        </button>)}
        {q && !visibles.some((p) => norm(p.nombre) === q) && !soloLectura && <button type="button" onClick={() => { agregar({ id: null, nombre: busca.trim(), unidad: "pza", precio: null }); setBusca(""); }}
          className="rounded-xl border border-dashed border-[#c4a882]/50 p-3 text-left text-sm text-[#c4a882]">+ Agregar «{busca.trim()}»</button>}
      </div>
    </section>

    <aside className="space-y-3 rounded-2xl border border-white/10 bg-white/[.02] p-4 lg:sticky lg:top-4 lg:self-start">
      <h2 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-lg text-[#f6f3ec]">Venta
        {lineas.length > 0 && <span key={piezas} className="mi-pop rounded-full bg-[#c4a882] px-2 py-0.5 font-mono text-xs text-[#050508]" aria-label={`${lineas.length} productos en la venta`}>{lineas.length}</span>}</h2>
      {lineas.length === 0 ? <p className="text-sm text-zinc-500">Toca un producto para agregarlo.</p> : <ul className="space-y-2">
        {lineas.map((l) => <li key={l.clave} className="mi-entra rounded-lg border border-white/5 p-2 text-sm">
          <div className="flex items-center justify-between gap-2"><span className="truncate">{l.nombre}</span>
            <button type="button" onClick={() => cambiar(l.clave, { cantidad: 0 })} aria-label={`Quitar ${l.nombre}`} className="text-xs text-zinc-500">✕</button></div>
          <div className="mt-1 flex items-center gap-2">
            <button type="button" onClick={() => cambiar(l.clave, { cantidad: Math.max(0, l.cantidad - 1) })} aria-label="Menos" className="mi-press h-7 w-7 rounded border border-white/10">−</button>
            <input value={l.cantidad} inputMode="decimal" onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 0) cambiar(l.clave, { cantidad: n }); }} aria-label="Cantidad" className="w-14 rounded border border-white/10 bg-transparent px-1 py-1 text-center font-mono text-xs" />
            <button type="button" onClick={() => cambiar(l.clave, { cantidad: l.cantidad + 1 })} aria-label="Más" className="mi-press h-7 w-7 rounded border border-white/10">+</button>
            <span className="text-xs text-zinc-500">× $</span>
            <input value={l.precio} inputMode="decimal" placeholder="precio" onChange={(e) => cambiar(l.clave, { precio: e.target.value })} aria-label="Precio por unidad" className="w-20 rounded border border-white/10 bg-transparent px-1 py-1 text-right font-mono text-xs" />
          </div>
        </li>)}
      </ul>}

      <div className="relative">
        <input value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Cliente (opcional)" aria-label="Cliente" maxLength={80} className="w-full rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm" />
        {sugeridos.length > 0 && <ul className="absolute z-10 mt-1 w-full rounded-lg border border-white/10 bg-[#0d0d14] text-sm">
          {sugeridos.map((c) => <li key={c.nombre}><button type="button" onClick={() => setCliente(c.nombre)} className="flex w-full justify-between px-3 py-2 text-left hover:bg-white/5"><span>{c.nombre}</span>{c.debe > 0 && <span className="text-xs text-amber-300">debe {pesos(c.debe)}</span>}</button></li>)}
        </ul>}
        {elegido && elegido.debe > 0 && <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-amber-300">
          <span>{elegido.nombre} ya debe {pesos(elegido.debe)}.</span>
          {!soloLectura && deuda == null && <button type="button" onClick={() => setDeuda(String(elegido.debe))} className="rounded border border-amber-300/40 px-2 py-0.5">Cobrar deuda</button>}
        </div>}
        {elegido && deuda != null && <div className="mt-2 flex items-center gap-2">
          <input value={deuda} onChange={(e) => setDeuda(e.target.value)} inputMode="decimal" aria-label="Cuánto paga de su deuda" className="w-28 rounded-lg border border-white/10 bg-transparent px-2 py-1.5 text-sm" />
          <button type="button" disabled={enviando} onClick={cobrarDeuda} className="rounded-lg bg-[#c4a882] px-3 py-1.5 text-sm font-semibold text-[#050508] disabled:opacity-50">Recibir pago</button>
          <button type="button" onClick={() => setDeuda(null)} className="text-xs text-zinc-500">Cancelar</button>
        </div>}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className={boton(!apartar && forma === "contado")} onClick={() => { setApartar(false); setForma("contado"); }}>Pagó</button>
        <button type="button" className={boton(!apartar && forma === "fiado")} onClick={() => { setApartar(false); setForma("fiado"); }}>Fiado</button>
        <button type="button" className={boton(!apartar && forma === "abono")} onClick={() => { setApartar(false); setForma("abono"); }}>Dejó abono</button>
        <button type="button" className={boton(apartar)} onClick={() => setApartar(true)}>📦 Apartar</button>
      </div>
      {apartar && <div className="space-y-2">
        <input value={anticipo} onChange={(e) => setAnticipo(e.target.value)} inputMode="decimal" placeholder="Anticipo (opcional)" aria-label="Anticipo" className="w-full rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm" />
        <label className="flex items-center gap-2 text-xs text-zinc-400">Para el día <input type="date" value={para} onChange={(e) => setPara(e.target.value)} className="rounded-lg border border-white/10 bg-transparent px-2 py-1.5 text-sm text-[#f6f3ec]" /></label>
        <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} placeholder="Nota (opcional): sabor, color, dirección…" aria-label="Nota del pedido" className="w-full rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm" />
        <p className="text-xs text-zinc-500">El inventario se descuenta al entregarlo.</p>
      </div>}
      {!apartar && forma === "abono" && <input value={abono} onChange={(e) => setAbono(e.target.value)} inputMode="decimal" placeholder="¿Cuánto dejó?" aria-label="Abono" className="w-full rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm" />}
      {(apartar ? (precioNum(anticipo) ?? 0) > 0 : forma !== "fiado" || deuda != null) && <div className="flex flex-wrap items-center gap-2" aria-label="Forma de pago">
        <span className="text-xs text-zinc-500">Con:</span>
        {FORMAS_PAGO.map((f) => <button key={f} type="button" className={boton(!conEnlace && formaPago === f)} onClick={() => { setFormaPago(f); setConEnlace(false); }}>{NOMBRE_FORMA[f]}</button>)}
        {mp === "conectada" && !apartar && forma === "contado" && deuda == null && <button type="button" className={boton(conEnlace)} onClick={() => setConEnlace(true)}>Enlace Mercado Pago</button>}
      </div>}

      {!apartar && lineas.length > 0 && subtotal > 0 && (conDescuento ? <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-xs text-zinc-500">Descuento:</span>
        <input value={descValor} onChange={(e) => setDescValor(e.target.value)} inputMode="decimal" placeholder={descTipo === "porcentaje" ? "10" : "20"} aria-label="Descuento" className="w-20 rounded-lg border border-white/10 bg-transparent px-2 py-1.5 text-sm" />
        <button type="button" className={boton(descTipo === "monto")} onClick={() => setDescTipo("monto")}>$</button>
        <button type="button" className={boton(descTipo === "porcentaje")} onClick={() => setDescTipo("porcentaje")}>%</button>
        <button type="button" onClick={() => { setConDescuento(false); setDescValor(""); }} className="text-xs text-zinc-500">Quitar</button>
      </div> : <button type="button" onClick={() => setConDescuento(true)} className="text-xs text-[#c4a882]">+ Descuento</button>)}
      {descuento > 0 && <div className="space-y-0.5 border-t border-white/10 pt-2 font-mono text-xs text-zinc-400">
        <div className="flex justify-between"><span>Subtotal</span><span>{pesos(subtotal)}</span></div>
        <div className={`flex justify-between ${descuentoMal ? "text-red-400" : "text-emerald-300"}`}><span>Descuento</span><span>−{pesos(descuento)}</span></div>
      </div>}
      <div className="flex items-baseline justify-between border-t border-white/10 pt-3"><span className="text-sm text-zinc-400">Total</span><span key={total} className="mi-pop origin-right font-mono text-2xl text-[#f6f3ec]">{pesos(total)}</span></div>
      {sinPrecio && lineas.length > 0 && <p className="text-xs text-zinc-500">Lo que va sin precio se registra sin monto.</p>}
      {mp === "con_error" && !apartar && forma === "contado" && <p className="text-xs text-amber-300">Tu Mercado Pago necesita volver a conectarse en «Tus cuentas».</p>}
      {!apartar && forma === "contado" && !conEnlace && formaPago === "efectivo" && total > 0 && <div className="flex items-center justify-between gap-2 text-sm">
        <input value={recibe} onChange={(e) => setRecibe(e.target.value)} inputMode="decimal" placeholder="¿Con cuánto paga?" aria-label="Con cuánto paga" className="w-36 rounded-lg border border-white/10 bg-transparent px-2 py-1.5 text-sm" />
        {(precioNum(recibe) ?? 0) >= total && <span className="font-mono text-emerald-300">Cambio {pesos((precioNum(recibe) ?? 0) - total)}</span>}
      </div>}
      {cobroMp && <CobroMp token={token} cobro={cobroMp} tel={cobroMp.tel} onPagado={alPagar} onCerrar={() => setCobroMp(null)} />}
      <div className="relative">
      <button type="button" disabled={soloLectura || enviando || !lineas.length || !!cobroMp} onClick={cobrar} className="mi-press w-full rounded-xl bg-[#c4a882] py-3 font-semibold text-[#050508] disabled:opacity-50">
        {soloLectura ? "Vista de soporte" : enviando ? <><span className="mi-anillo mr-2" aria-hidden="true" />Registrando…</> : apartar ? "Apartar pedido" : forma === "contado" && conEnlace ? `Crear enlace de ${pesos(total)}` : forma === "contado" ? `Cobrar ${pesos(total)}` : "Registrar venta"}</button>
      {ticket && <span key={ticket.texto} className="mi-ok rounded-xl" aria-hidden="true"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" /></svg>Listo</span>}
      </div>
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}

      {ticket && <div key={ticket.texto} className="mi-entra space-y-2 rounded-lg border border-emerald-400/30 bg-emerald-400/5 p-3">
        <p className="text-sm text-emerald-300">{ticket.titulo ?? "✓ Venta registrada"}</p>
        <pre className="whitespace-pre-wrap break-words font-mono text-xs text-zinc-300">{ticket.texto}</pre>
        {ticket.nota && <p className="text-xs text-emerald-300">{ticket.nota}</p>}
        {ticket.qr && <details className="text-xs text-zinc-300"><summary className="cursor-pointer">🧾 QR para que pida su factura</summary>
          <div className="mx-auto mt-2 w-40 rounded bg-white p-2" aria-label="Código QR para pedir la factura" dangerouslySetInnerHTML={{ __html: ticket.qr }} /></details>}
        <div className="flex flex-wrap gap-2 text-xs">
          <Copiar texto={ticket.texto} />
          <a href={`https://wa.me/${ticket.tel ?? ""}?text=${encodeURIComponent(ticket.texto)}`} target="_blank" rel="noopener noreferrer" className="rounded border border-white/10 px-2 py-1">Mandar por WhatsApp</a>
        </div>
      </div>}
    </aside>
  </div>;
}
