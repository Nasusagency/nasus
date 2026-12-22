"use client";

import { useEffect, useState } from "react";
import type { Corte as CorteDatos } from "@/lib/asistente/caja";
import { FORMAS_CORTE, folioTexto, NOMBRE_FORMA } from "@/lib/asistente/caja";
import type { FacturaResumen } from "@/lib/asistente/facturas-store";
import { DetalleFactura, FormFactura } from "./Factura";

const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const hora = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeStyle: "short", timeZone: "America/Mexico_City" }).format(new Date(iso));
const ETIQUETA = { contado: "Pagó", fiado: "Fiado", abono: "Abono", pago: "Pago de deuda", anticipo: "Anticipo de pedido" } as const;
const FORMAS = FORMAS_CORTE;
/** Mercado Pago y «sin especificar» solo salen si hubo algo. */
const siempre = (f: string) => f === "efectivo" || f === "transferencia" || f === "tarjeta";

function textoCorte(negocio: string, c: CorteDatos): string {
  const fecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "full", timeZone: "America/Mexico_City" }).format(new Date());
  return [`🧾 Corte de caja · ${negocio}`, fecha, "",
    ...FORMAS.filter((f) => c.entro[f] > 0 || siempre(f)).map((f) => `${NOMBRE_FORMA[f]}: ${pesos(c.entro[f])}`),
    `Total que entró: ${pesos(c.entroTotal)}`, "", `Vendido: ${pesos(c.vendido)} (${c.tickets.filter((t) => t.lineas > 0).length} ventas)`,
    `Quedó a deber: ${pesos(c.fiado)}`].join("\n");
}

type Facturas = Record<string, FacturaResumen> | null;
async function leerCorte(token: string): Promise<{ corte: CorteDatos; facturas: Facturas } | null> {
  const r = await fetch(`/api/asistente/${token}/caja`, { cache: "no-store" }).catch(() => null);
  const j = r ? (await r.json().catch(() => null)) as { ok?: boolean; corte?: CorteDatos; facturas?: Facturas } | null : null;
  return j?.ok && j.corte ? { corte: j.corte, facturas: j.facturas ?? null } : null;
}

/** Corte de caja de hoy: lo que entró por forma de pago, lo vendido, lo fiado y cada venta (con cancelar). */
export default function Corte({ token, negocio, soloLectura, rol }: { token: string; negocio: string; soloLectura: boolean; rol: "dueno" | "encargado" | "equipo" }) {
  const [corte, setCorte] = useState<CorteDatos | null>(null);
  const [facturas, setFacturas] = useState<Facturas>(null);
  const [facturando, setFacturando] = useState<string | null>(null); // ventaId, o «folio» para una venta anterior
  const [error, setError] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState<string | null>(null);

  const [copiado, setCopiado] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const cargar = () => setVersion((v) => v + 1);
  useEffect(() => {
    let vivo = true;
    leerCorte(token).then((c) => {
      if (!vivo) return;
      if (c) { setCorte(c.corte); setFacturas(c.facturas); setError(null); } else setError("No se pudo cargar el corte. Revisa tu conexión.");
    });
    return () => { vivo = false; };
  }, [token, version]);

  async function cancelar(ventaId: string) {
    if (!window.confirm("¿Cancelar esta venta? El inventario y la deuda regresan como estaban.")) return;
    setCancelando(ventaId); setError(null);
    const r = await fetch(`/api/asistente/${token}/caja`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "anular", ventaId }) }).catch(() => null);
    const j = r ? (await r.json().catch(() => null)) as { ok?: boolean; message?: string } | null : null;
    setCancelando(null);
    if (!j?.ok) { setError(j?.message ?? "No se pudo cancelar."); return; }
    cargar();
  }

  /** Para mandárselo al cliente: él escribe sus datos y la factura le llega a su correo. */
  async function copiarEnlace(ventaId: string) {
    setError(null);
    const r = await fetch(`/api/asistente/${token}/facturas`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "enlace", ventaId }) }).catch(() => null);
    const j = r ? (await r.json().catch(() => null)) as { enlace?: string } | null : null;
    if (!j?.enlace) { setError("El enlace para clientes está apagado: enciéndelo en «Facturas»."); return; }
    try { await navigator.clipboard.writeText(j.enlace); setCopiado(ventaId); setTimeout(() => setCopiado(null), 2500); } catch { window.prompt("Copia el enlace:", j.enlace); }
  }

  if (!corte) return <p className="text-sm text-zinc-400" role={error ? "alert" : undefined}>{error ?? "Cargando corte…"}</p>;
  const ventas = corte.tickets.filter((t) => t.lineas > 0).length;

  return <div className="space-y-4">
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl border border-[#c4a882]/40 bg-[#c4a882]/5 p-4 sm:col-span-2">
        <p className="text-xs uppercase tracking-wide text-zinc-400">Entró hoy</p>
        <p className="font-mono text-3xl text-[#f6f3ec]">{pesos(corte.entroTotal)}</p>
        <ul className="mt-2 space-y-0.5 text-sm">
          {FORMAS.filter((f) => siempre(f) || corte.entro[f] > 0).map((f) => <li key={f} className="flex justify-between"><span className="text-zinc-400">{NOMBRE_FORMA[f]}</span><span className="font-mono">{pesos(corte.entro[f])}</span></li>)}
        </ul>
      </div>
      <div className="rounded-2xl border border-white/10 p-4"><p className="text-xs uppercase tracking-wide text-zinc-400">Vendido</p><p className="font-mono text-2xl">{pesos(corte.vendido)}</p><p className="text-xs text-zinc-500">{ventas} {ventas === 1 ? "venta" : "ventas"}</p></div>
      <div className="rounded-2xl border border-white/10 p-4"><p className="text-xs uppercase tracking-wide text-zinc-400">Quedó a deber</p><p className="font-mono text-2xl text-amber-300">{pesos(corte.fiado)}</p></div>
    </section>

    {(corte.fuera.ventas > 0 || corte.fuera.pagos > 0) && <p className="text-xs text-zinc-500">Fuera de la caja (WhatsApp o chat) hoy también registraste {pesos(corte.fuera.ventas)} en ventas y {pesos(corte.fuera.pagos)} en pagos. No entran en este corte.</p>}

    <div className="flex flex-wrap gap-2 text-xs">
      <button type="button" onClick={() => navigator.clipboard?.writeText(textoCorte(negocio, corte))} className="rounded border border-white/10 px-3 py-1.5">Copiar corte</button>
      <a href={`https://wa.me/?text=${encodeURIComponent(textoCorte(negocio, corte))}`} target="_blank" rel="noopener noreferrer" className="rounded border border-white/10 px-3 py-1.5">Mandar por WhatsApp</a>
      <button type="button" onClick={cargar} className="rounded border border-white/10 px-3 py-1.5">Actualizar</button>
      {facturas && !soloLectura && <button type="button" onClick={() => setFacturando("folio")} className="rounded border border-white/10 px-3 py-1.5">🧾 Facturar venta anterior</button>}
    </div>
    {facturando === "folio" && <FormFactura token={token} tarjeta alTerminar={cargar} alCerrar={() => setFacturando(null)} />}
    {error && <p className="text-sm text-red-400" role="alert">{error}</p>}

    {corte.tickets.length === 0 ? <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-zinc-400">Hoy todavía no se ha cobrado nada en la caja.</p> :
      <ul className="divide-y divide-white/5 rounded-2xl border border-white/10">
        {corte.tickets.map((t) => <li key={t.ventaId} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
          <span className="font-mono text-xs text-zinc-500">{hora(t.hora)}{t.folio ? ` · ${folioTexto(t.folio)}` : ""}</span>
          <span className="min-w-0 flex-1 truncate">{t.cliente ?? "Mostrador"}{t.lineas > 0 && <span className="text-zinc-500"> · {t.lineas} {t.lineas === 1 ? "producto" : "productos"}</span>}</span>
          <span className="text-xs text-zinc-400">{ETIQUETA[t.forma]}{t.formaPago ? ` · ${NOMBRE_FORMA[t.formaPago].toLowerCase()}` : ""}</span>
          {t.anticipoPrevio > 0 && <span className="text-xs text-zinc-500">ya había dejado {pesos(t.anticipoPrevio)}</span>}
          <span className="font-mono">{pesos(t.lineas === 0 ? t.cobrado : t.total)}</span>
          {facturas && !soloLectura && t.forma === "contado" && t.lineas > 0 && !["timbrada", "timbrando", "cancelando"].includes(facturas[t.ventaId]?.estado ?? "") && facturando !== t.ventaId &&
            <button type="button" onClick={() => setFacturando(t.ventaId)} className="text-xs text-[#c4a882] hover:underline">Facturar</button>}
          {facturas && !soloLectura && t.forma === "contado" && t.lineas > 0 && !["timbrada", "timbrando", "cancelando"].includes(facturas[t.ventaId]?.estado ?? "") &&
            <button type="button" onClick={() => copiarEnlace(t.ventaId)} className="text-xs text-zinc-400 hover:underline">{copiado === t.ventaId ? "✓ Enlace copiado" : "Enlace para su factura"}</button>}
          {!soloLectura && t.forma !== "anticipo" && <button type="button" disabled={cancelando === t.ventaId} onClick={() => cancelar(t.ventaId)} className="text-xs text-zinc-500 hover:text-red-400 disabled:opacity-50">Cancelar</button>}
          {facturas?.[t.ventaId] && facturas[t.ventaId].estado !== "error" && <DetalleFactura token={token} factura={facturas[t.ventaId]} rol={rol} alCambiar={cargar} />}
          {facturando === t.ventaId && <div className="w-full"><FormFactura token={token} ventaId={t.ventaId} cliente={t.cliente} tarjeta={t.formaPago === "tarjeta"} alTerminar={cargar} alCerrar={() => setFacturando(null)} /></div>}
        </li>)}
      </ul>}
  </div>;
}
