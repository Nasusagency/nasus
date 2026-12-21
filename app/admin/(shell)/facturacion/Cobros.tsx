"use client";

import { useState } from "react";
import { Badge, type BadgeTone } from "../_ui/Badge";
import type { CobroFila } from "@/lib/facturacion/motor";
import { mensaje } from "@/lib/facturacion/armar";
import { MOTIVOS_COBRO } from "@/lib/facturacion/reglas";
import { FORMAS_PAGO } from "@/lib/facturacion/validar";
import { boton, caja, campo, FORMAS, Msg, secundario, useAccion } from "./FacturacionClient";

type Cobro = CobroFila & { cliente: string | null; negocio: string | null };
const ESTADO: Record<string, [string, BadgeTone]> = { pendiente: ["sin factura", "info"], procesando: ["timbrando", "warning"], facturado: ["facturado", "success"], en_global: ["en global", "success"], revisar: ["revisar", "danger"], excluido: ["no se factura", "neutral"] };
const PROVEEDOR: Record<string, string> = { mercadopago: "Mercado Pago", paypal: "PayPal", stripe: "Stripe", manual: "a mano" };
const dinero = (n: number, m: string) => new Intl.NumberFormat("es-MX", { style: "currency", currency: m }).format(n);
const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());

/** Libro de cobros: cada peso recibido y qué pasó con su factura. */
export function Cobros({ cobros, clientes, llaves, sandbox }: { cobros: Cobro[]; clientes: Array<{ id: string; nombre: string; rfc: string }>; llaves: boolean; sandbox: boolean }) {
  const porVer = cobros.filter((c) => c.estado === "revisar" || (["facturado", "en_global"].includes(c.estado) && c.devuelto > c.acreditado));
  const [todos, setTodos] = useState(false);
  const [nuevo, setNuevo] = useState(false);
  const lista = todos || !porVer.length ? cobros : porVer;
  return <section className={caja}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-bold text-zinc-200">Cobros ({cobros.length}){porVer.length > 0 && <span className="text-amber-700"> · {porVer.length} por resolver</span>}</h2>
      <div className="flex gap-2">{porVer.length > 0 && <button onClick={() => setTodos(!todos)} className={secundario}>{todos ? "Solo por resolver" : "Ver todos"}</button>}<button onClick={() => setNuevo(!nuevo)} className={secundario}>{nuevo ? "Cerrar" : "+ Pago recibido"}</button></div>
    </div>
    {nuevo && <Nuevo clientes={clientes} alTerminar={() => setNuevo(false)} />}
    {!cobros.length && <p className="text-zinc-600">Aún no hay cobros anotados. Aparecen solos con cada pago; «Revisar cobros ahora» los busca en este momento.</p>}
    <ul className="divide-y divide-black/10">{lista.map((c) => <Fila key={c.id} c={c} llaves={llaves} sandbox={sandbox} />)}</ul>
  </section>;
}

function Fila({ c, llaves, sandbox }: { c: Cobro; llaves: boolean; sandbox: boolean }) {
  const a = useAccion();
  const [devuelto, setDevuelto] = useState<string | null>(null);
  const [texto, tono] = ESTADO[c.estado] ?? [c.estado, "neutral"];
  const abierto = c.estado === "pendiente" || c.estado === "revisar";
  const falta = Math.round((c.devuelto - c.acreditado) * 100) / 100;
  const facturar = (retener: boolean) => confirm(`${sandbox ? "PRUEBA (sandbox)" : "FACTURA REAL"}\n${c.cliente} · ${dinero(c.monto - c.devuelto, c.moneda)}${retener ? "\nCon retención de ISR 1.25 %" : ""}\n\n¿Timbrar?`) && a.correr({ accion: "cobro_facturar", id: c.id, retener }, sandbox ? "Timbrada de prueba: el cobro no cambia." : "Facturado.");
  return <li className="space-y-1.5 py-2">
    <div className="flex items-start justify-between gap-2">
      <span className="min-w-0"><span className="text-zinc-300">{c.concepto}</span> <span className="text-zinc-600">{c.negocio ?? c.cliente ?? ""} · {PROVEEDOR[c.proveedor]} · {new Date(c.pagado_at).toLocaleDateString("es-MX", { timeZone: "America/Mexico_City" })}{abierto && !c.cliente ? " · sin datos fiscales" : ""}</span></span>
      <span className="flex shrink-0 items-center gap-2"><span className="text-zinc-200">{dinero(c.monto, c.moneda)}</span><Badge tone={tono}>{texto}</Badge></span>
    </div>
    {c.motivo && c.estado !== "facturado" && <p className={c.estado === "revisar" ? "text-amber-700" : "text-zinc-600"}>{MOTIVOS_COBRO[c.motivo] ?? mensaje(c.motivo)}</p>}
    {["facturado", "en_global"].includes(c.estado) && falta > 0 && <p className="text-amber-700">Se devolvieron {dinero(falta, c.moneda)} después de facturar: {c.estado === "facturado" ? "cancela la factura (si fue completo) o haz una nota de crédito, abajo en Facturas." : "está en la factura global; consulta a tu contador si conviene cancelarla y repetirla o hacer una nota global."}</p>}
    {["facturado", "en_global"].includes(c.estado) && c.motivo === "devolucion_sin_monto" && <p className="text-amber-700">{MOTIVOS_COBRO.devolucion_sin_monto}</p>}
    <div className="flex flex-wrap gap-2">
      {abierto && c.cliente && llaves && c.motivo !== "devolucion_sin_monto" && (c.motivo === "retencion"
        ? <><button onClick={() => facturar(true)} disabled={a.ocupado} className={secundario}>Facturar con retención</button><button onClick={() => facturar(false)} disabled={a.ocupado} className={secundario}>Facturar sin retención</button></>
        : <button onClick={() => facturar(false)} disabled={a.ocupado} className={secundario}>Facturar</button>)}
      {abierto && <button onClick={() => confirm("¿Dejar este cobro fuera de la facturación? Úsalo solo si ya lo facturaste por otro lado.") && a.correr({ accion: "cobro_mover", id: c.id, a: "excluido" }, "Quitado.")} disabled={a.ocupado} className={secundario}>Ya lo facturé aparte</button>}
      {c.estado === "revisar" && c.motivo === "posible_ya_facturado" && <button onClick={() => a.correr({ accion: "cobro_mover", id: c.id, a: "pendiente" }, "Listo: sigue su camino normal.")} disabled={a.ocupado} className={secundario}>Es otra venta</button>}
      {c.estado === "revisar" && c.motivo === "devolucion_parcial" && !c.cliente && <button onClick={() => a.correr({ accion: "cobro_mover", id: c.id, a: "pendiente" }, "Confirmado: entra a la global por lo que quedó.")} disabled={a.ocupado} className={secundario}>El monto es correcto</button>}
      {c.estado === "excluido" && c.motivo === "quitado_a_mano" && <button onClick={() => a.correr({ accion: "cobro_mover", id: c.id, a: "pendiente" }, "De vuelta.")} disabled={a.ocupado} className={secundario}>Regresarlo</button>}
      {(c.proveedor === "manual" || c.motivo === "devolucion_sin_monto") && c.estado !== "excluido" && c.estado !== "procesando" && <button onClick={() => setDevuelto(devuelto === null ? "" : null)} className={secundario}>Anotar devolución…</button>}
    </div>
    {devuelto !== null && <div className="flex flex-wrap items-end gap-2"><label>Total devuelto<input value={devuelto} onChange={(e) => setDevuelto(e.target.value)} inputMode="decimal" className={campo} /></label>
      <button onClick={async () => { const r = await a.correr({ accion: "cobro_devolucion", id: c.id, monto: devuelto }, "Anotada."); if (r.ok) setDevuelto(null); }} disabled={a.ocupado || !(Number(devuelto) > 0)} className={boton}>Guardar</button></div>}
    <Msg m={a.msg} />
  </li>;
}

function Nuevo({ clientes, alTerminar }: { clientes: Array<{ id: string; nombre: string; rfc: string }>; alTerminar: () => void }) {
  const [f, setF] = useState({ clienteId: "", concepto: "", monto: "", formaPago: "03", fecha: hoy() });
  const [intento] = useState(() => crypto.randomUUID());
  const a = useAccion();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return <div className="space-y-2 rounded-lg border border-zinc-800 p-3">
    <p className="text-zinc-500">Un pago que te llegó por transferencia o efectivo. Con cliente se factura a su nombre; sin cliente entra a la global del mes. No anotes aquí el pago de una factura que ya hiciste.</p>
    <div className="grid gap-2 sm:grid-cols-2">
      <label>Concepto<input value={f.concepto} onChange={set("concepto")} maxLength={500} placeholder="Página web, anticipo" className={campo} /></label>
      <label>Cliente<select value={f.clienteId} onChange={set("clienteId")} className={campo}><option value="">Sin datos fiscales</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.rfc}</option>)}</select></label>
      <label>Monto con IVA (pesos)<input value={f.monto} onChange={set("monto")} inputMode="decimal" className={campo} /></label>
      <label>Forma de pago<select value={f.formaPago} onChange={set("formaPago")} className={campo}>{FORMAS_PAGO.filter((x) => x !== "99").map((x) => <option key={x} value={x}>{x}{FORMAS[x] ? ` · ${FORMAS[x]}` : ""}</option>)}</select></label>
      <label>Fecha<input type="date" value={f.fecha} max={hoy()} onChange={set("fecha")} className={campo} /></label>
    </div>
    <Msg m={a.msg} />
    <button onClick={async () => { const r = await a.correr({ accion: "cobro_nuevo", intento, ...f, clienteId: f.clienteId || undefined }, "Anotado."); if (r.ok) alTerminar(); }} disabled={a.ocupado || !f.concepto.trim() || !(Number(f.monto) > 0)} className={boton}>Guardar pago</button>
  </div>;
}
