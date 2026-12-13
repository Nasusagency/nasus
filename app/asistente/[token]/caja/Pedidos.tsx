"use client";

import { useEffect, useState } from "react";
import type { ClienteCaja, FormaPago } from "@/lib/asistente/caja";
import { FORMAS_PAGO, NOMBRE_FORMA } from "@/lib/asistente/caja";
import type { EstadoPedido, Pedido } from "@/lib/asistente/pedidos";
import { NOMBRE_ESTADO, ordenarPedidos, restaPedido, resumenLineas } from "@/lib/asistente/pedidos";

const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const fecha = (f: string) => new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${f}T12:00:00Z`));
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const COLOR: Record<EstadoPedido, string> = { apartado: "text-amber-300 border-amber-300/40", listo: "text-emerald-300 border-emerald-300/40", entregado: "text-zinc-400 border-white/10", cancelado: "text-zinc-500 border-white/10" };

async function leerPedidos(token: string): Promise<Pedido[] | null> {
  const r = await fetch(`/api/asistente/${token}/caja?vista=pedidos`, { cache: "no-store" }).catch(() => null);
  const j = r ? (await r.json().catch(() => null)) as { ok?: boolean; pedidos?: Pedido[] } | null : null;
  return j?.ok && j.pedidos ? j.pedidos : null;
}

/** Pedidos apartados: listos para entregar, avisar al cliente y cobrar al entregar. */
export default function Pedidos({ token, negocio, clientes, soloLectura }: { token: string; negocio: string; clientes: ClienteCaja[]; soloLectura: boolean }) {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [entregando, setEntregando] = useState<{ id: string; pagoResto: boolean; formaPago: FormaPago } | null>(null);

  useEffect(() => {
    let vivo = true;
    leerPedidos(token).then((p) => {
      if (!vivo) return;
      if (p) { setPedidos(p); setError(null); } else setError("No se pudieron cargar los pedidos. Revisa tu conexión.");
    });
    return () => { vivo = false; };
  }, [token, version]);

  async function cambiar(id: string, estado: EstadoPedido, extra: { pagoResto?: boolean; formaPago?: FormaPago } = {}) {
    if (estado === "cancelado" && !window.confirm("¿Cancelar este pedido? Si dejó anticipo, se quita (se da por devuelto).")) return;
    setOcupado(id); setError(null);
    const r = await fetch(`/api/asistente/${token}/caja`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "pedido_estado", id, estado, ...extra }) }).catch(() => null);
    const j = r ? (await r.json().catch(() => null)) as { ok?: boolean; message?: string } | null : null;
    setOcupado(null);
    if (!j?.ok) { setError(j?.message ?? "No se pudo cambiar. Revisa tu conexión."); return; }
    setEntregando(null);
    setVersion((v) => v + 1);
  }

  const telefono = (cliente: string) => { const c = clientes.find((x) => norm(x.nombre) === norm(cliente)); return c?.telefono && /^52\d{10}$/.test(c.telefono) ? c.telefono : null; };
  const avisoListo = (p: Pedido) => `Hola ${p.cliente}, tu pedido en ${negocio} ya está listo: ${resumenLineas(p.lineas)}.${p.total > 0 ? ` Resta por pagar ${pesos(restaPedido(p))}.` : ""}`;

  if (!pedidos) return <p className="text-sm text-zinc-400" role={error ? "alert" : undefined}>{error ?? "Cargando pedidos…"}</p>;
  const abiertos = ordenarPedidos(pedidos.filter((p) => p.estado === "apartado" || p.estado === "listo"));
  const cerrados = pedidos.filter((p) => p.estado === "entregado" || p.estado === "cancelado");
  const d = hoy();
  const boton = (activo: boolean) => `rounded-full border px-3 py-1 text-xs ${activo ? "border-[#c4a882] bg-[#c4a882]/10 text-[#f6f3ec]" : "border-white/10 text-zinc-400"}`;

  return <div className="space-y-4">
    {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
    {abiertos.length === 0 ? <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-zinc-400">No hay pedidos abiertos. En «Cobrar» elige productos, escribe el cliente y toca «📦 Apartar». También por WhatsApp: «apártale a Doña Mary 3 pasteles para el sábado, dejó $200».</p> :
      <ul className="space-y-3">
        {abiertos.map((p) => {
          const tarde = p.entrega_para && p.entrega_para < d;
          const tel = telefono(p.cliente);
          return <li key={p.id} className="space-y-2 rounded-2xl border border-white/10 bg-white/[.02] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#f6f3ec]">{p.cliente}</span>
              <span className={`rounded-full border px-2 py-0.5 text-xs ${COLOR[p.estado]}`}>{NOMBRE_ESTADO[p.estado]}</span>
              {p.entrega_para && <span className={`text-xs ${tarde ? "text-red-400" : p.entrega_para === d ? "text-amber-300" : "text-zinc-400"}`}>{p.entrega_para === d ? "Para hoy" : `Para ${fecha(p.entrega_para)}`}{tarde ? " · atrasado" : ""}</span>}
              {p.origen === "whatsapp" && <span className="text-xs text-zinc-500">· por WhatsApp</span>}
            </div>
            <p className="text-sm text-zinc-300">{resumenLineas(p.lineas)}</p>
            {p.nota && <p className="text-xs text-zinc-500">{p.nota}</p>}
            {p.total > 0 && <p className="font-mono text-sm">{pesos(p.total)}{p.anticipo > 0 && <span className="text-zinc-400"> · dejó {pesos(p.anticipo)} · resta {pesos(restaPedido(p))}</span>}</p>}
            {!soloLectura && <div className="flex flex-wrap gap-2 text-xs">
              {p.estado === "apartado" && <button type="button" disabled={ocupado === p.id} onClick={() => cambiar(p.id, "listo")} className="rounded border border-white/10 px-2 py-1">Marcar listo</button>}
              <button type="button" disabled={ocupado === p.id} onClick={() => setEntregando({ id: p.id, pagoResto: true, formaPago: "efectivo" })} className="rounded bg-[#c4a882] px-2 py-1 font-semibold text-[#050508]">Entregar</button>
              <a href={`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(avisoListo(p))}`} target="_blank" rel="noopener noreferrer" className="rounded border border-white/10 px-2 py-1">Avisar por WhatsApp</a>
              <button type="button" disabled={ocupado === p.id} onClick={() => cambiar(p.id, "cancelado")} className="px-2 py-1 text-zinc-500 hover:text-red-400">Cancelar</button>
            </div>}
            {entregando?.id === p.id && <div className="space-y-2 rounded-lg border border-[#c4a882]/40 p-3 text-sm">
              {p.total > 0 && restaPedido(p) > 0 ? <>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={boton(entregando.pagoResto)} onClick={() => setEntregando({ ...entregando, pagoResto: true })}>Pagó {pesos(restaPedido(p))}</button>
                  <button type="button" className={boton(!entregando.pagoResto)} onClick={() => setEntregando({ ...entregando, pagoResto: false })}>Queda a deber</button>
                </div>
                {entregando.pagoResto && <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-zinc-500">Con:</span>
                  {FORMAS_PAGO.map((f) => <button key={f} type="button" className={boton(entregando.formaPago === f)} onClick={() => setEntregando({ ...entregando, formaPago: f })}>{NOMBRE_FORMA[f]}</button>)}</div>}
              </> : <p className="text-xs text-zinc-400">{p.total > 0 ? "Ya está pagado con el anticipo." : "Sin precio: se registra sin monto."}</p>}
              <div className="flex gap-2">
                <button type="button" disabled={ocupado === p.id} onClick={() => cambiar(p.id, "entregado", { pagoResto: entregando.pagoResto, formaPago: entregando.formaPago })} className="rounded-lg bg-[#c4a882] px-3 py-1.5 font-semibold text-[#050508] disabled:opacity-50">{ocupado === p.id ? "Registrando…" : "Confirmar entrega"}</button>
                <button type="button" onClick={() => setEntregando(null)} className="text-xs text-zinc-500">Volver</button>
              </div>
            </div>}
          </li>;
        })}
      </ul>}

    {cerrados.length > 0 && <section>
      <h3 className="mb-2 text-xs uppercase tracking-wide text-zinc-500">Cerrados (últimos 2 días)</h3>
      <ul className="divide-y divide-white/5 rounded-2xl border border-white/10 text-sm">
        {cerrados.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-x-3 px-4 py-2">
          <span className="min-w-0 flex-1 truncate">{p.cliente} <span className="text-zinc-500">· {resumenLineas(p.lineas)}</span></span>
          <span className={`text-xs ${p.estado === "entregado" ? "text-zinc-400" : "text-zinc-500 line-through"}`}>{NOMBRE_ESTADO[p.estado]}</span>
          {p.total > 0 && <span className="font-mono text-xs">{pesos(p.total)}</span>}
        </li>)}
      </ul>
    </section>}
  </div>;
}
