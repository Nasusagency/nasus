"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { REGIMENES, USOS_CFDI, usoCompatible, usoSugerido } from "@/lib/facturacion/validar";
import type { FacturaResumen } from "@/lib/asistente/facturas-store";

const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const campo = "w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm";
const boton = "rounded-lg bg-[#c4a882] px-3 py-1.5 text-xs font-semibold text-[#050508] disabled:opacity-50";
const USOS_COMUNES: Record<string, string> = { G03: "Gastos en general", G01: "Adquisición de mercancías", S01: "Sin efectos fiscales", I08: "Otra maquinaria y equipo", D01: "Honorarios médicos" };

async function post(token: string, cuerpo: Record<string, unknown>) {
  const r = await fetch(`/api/asistente/${token}/facturas`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
  return (r ? await r.json().catch(() => null) : null) as { ok?: boolean; message?: string; factura?: { uuid: string; total: number; totalVenta: number; retencion: boolean; enviado: boolean | null; produccion: boolean } } | null;
}

/**
 * Pedir la factura de una venta pagada. Los datos del cliente salen de su constancia de situación fiscal.
 * `ventaId` (desde el corte) o `folio` (una venta anterior del mes).
 */
export function FormFactura({ token, ventaId, folio, tarjeta, cliente, alTerminar, alCerrar }: { token: string; ventaId?: string; folio?: number; tarjeta: boolean; cliente?: string | null; alTerminar: () => void; alCerrar: () => void }) {
  const [f, setF] = useState({ rfc: "", razon_social: "", regimen_fiscal: "616", codigo_postal: "", uso_cfdi: "S01", correo: "", tarjeta: "debito", folio: folio ? String(folio) : "" });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<NonNullable<Awaited<ReturnType<typeof post>>>["factura"] | null>(null);
  const [guardado, setGuardado] = useState(false);
  // Si ya tenemos los datos fiscales de este cliente, llegan escritos.
  useEffect(() => {
    if (!cliente) return;
    let vivo = true;
    post(token, { accion: "fiscal", cliente }).then((j) => {
      const g = (j as { fiscal?: Record<string, string | null> | null } | null)?.fiscal;
      if (!vivo || !g) return;
      setGuardado(true);
      setF((x) => ({ ...x, rfc: g.rfc ?? "", razon_social: g.razon_social ?? "", regimen_fiscal: g.regimen_fiscal ?? "616", codigo_postal: g.codigo_postal ?? "", uso_cfdi: g.uso_cfdi ?? "S01", correo: g.correo ?? "", tarjeta: g.tarjeta ?? "debito" }));
    });
    return () => { vivo = false; };
  }, [token, cliente]);
  const cambia = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true); setError(null);
    const j = await post(token, {
      accion: "facturar", ventaId, folio: ventaId ? undefined : Number(f.folio), tarjeta: f.tarjeta,
      receptor: { rfc: f.rfc, razon_social: f.razon_social, regimen_fiscal: f.regimen_fiscal, codigo_postal: f.codigo_postal, uso_cfdi: f.uso_cfdi, correo: f.correo },
    });
    setOcupado(false);
    if (!j?.ok || !j.factura) { setError(j?.message ?? "No se pudo facturar. Revisa tu conexión."); return; }
    setListo(j.factura);
    alTerminar();
  }

  if (listo) return <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm" role="status">
    <p className="font-semibold text-emerald-300">Factura timbrada{listo.produccion ? "" : " (de prueba)"}</p>
    <p className="break-all font-mono text-xs text-zinc-400">Folio fiscal: {listo.uuid}</p>
    <p>Total: <span className="font-mono">{pesos(listo.total)}</span>{listo.retencion && <span className="text-xs text-zinc-400"> · con retención de ISR (1.25 %) porque el cliente es persona moral y tú estás en RESICO</span>}</p>
    {Math.abs(listo.total - listo.totalVenta) >= 0.01 && !listo.retencion && <p className="text-xs text-zinc-500">Difiere de la venta ({pesos(listo.totalVenta)}) por redondeo del IVA.</p>}
    {listo.enviado === true && <p className="text-xs text-zinc-400">Facturama la mandó al correo del cliente.</p>}
    {listo.enviado === false && <p className="text-xs text-amber-300">No se pudo mandar por correo: descárgala desde el corte y mándala tú.</p>}
    <button type="button" onClick={alCerrar} className="text-xs underline">Cerrar</button>
  </div>;

  return <form onSubmit={enviar} className="space-y-2 rounded-xl border border-white/10 p-4 text-sm">
    <p className="font-semibold">🧾 Facturar {ventaId ? "esta venta" : "una venta del mes"}</p>
    {guardado && <p className="text-xs text-emerald-300">✓ Datos de {cliente} ya escritos: solo toca «Timbrar factura».</p>}
    <p className="text-xs text-zinc-400">Copia los datos de la constancia de situación fiscal del cliente. El nombre va tal cual, sin «S.A. de C.V.».</p>
    {!ventaId && <label className="block text-xs text-zinc-400">Folio de la venta (el número del ticket)<input required inputMode="numeric" value={f.folio} onChange={cambia("folio")} className={campo} placeholder="42" /></label>}
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="block text-xs text-zinc-400">RFC<input required maxLength={13} value={f.rfc} onChange={(e) => setF((x) => ({ ...x, rfc: e.target.value.toUpperCase() }))} className={`${campo} font-mono uppercase`} autoComplete="off" /></label>
      <label className="block text-xs text-zinc-400">Código postal fiscal<input required inputMode="numeric" maxLength={5} value={f.codigo_postal} onChange={cambia("codigo_postal")} className={campo} /></label>
    </div>
    <label className="block text-xs text-zinc-400">Nombre o razón social<input required maxLength={250} value={f.razon_social} onChange={(e) => setF((x) => ({ ...x, razon_social: e.target.value.toUpperCase() }))} className={`${campo} uppercase`} autoComplete="off" /></label>
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="block text-xs text-zinc-400">Régimen fiscal<select value={f.regimen_fiscal} onChange={(e) => setF((x) => ({ ...x, regimen_fiscal: e.target.value, uso_cfdi: usoSugerido(e.target.value) }))} className={campo}>
        {Object.entries(REGIMENES).map(([c, r]) => <option key={c} value={c}>{c} · {r.nombre}</option>)}
      </select></label>
      <label className="block text-xs text-zinc-400">Uso del CFDI<select value={f.uso_cfdi} onChange={cambia("uso_cfdi")} className={campo}>
        {Object.entries(USOS_COMUNES).filter(([c]) => usoCompatible(c, f.regimen_fiscal, f.rfc)).map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}
        {USOS_CFDI.filter((c) => !USOS_COMUNES[c] && c !== "CP01" && usoCompatible(c, f.regimen_fiscal, f.rfc)).map((c) => <option key={c} value={c}>{c}</option>)}
      </select></label>
    </div>
    {tarjeta && <label className="block text-xs text-zinc-400">¿Tarjeta de crédito o de débito?<select value={f.tarjeta} onChange={cambia("tarjeta")} className={campo}><option value="debito">Débito</option><option value="credito">Crédito</option></select></label>}
    <label className="block text-xs text-zinc-400">Correo del cliente (opcional: Facturama le manda la factura; no lo guardamos)<input type="email" maxLength={200} value={f.correo} onChange={cambia("correo")} className={campo} autoComplete="off" /></label>
    {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
    <div className="flex gap-3 pt-1">
      <button type="submit" disabled={ocupado} className={boton}>{ocupado ? "Timbrando…" : "Timbrar factura"}</button>
      <button type="button" onClick={alCerrar} className="text-xs text-zinc-400">Cancelar</button>
    </div>
  </form>;
}

/** Una factura ya hecha: descargar, cancelar (dueño o encargado) o liberar si se atoró (dueño). */
export function DetalleFactura({ token, factura, rol, alCambiar }: { token: string; factura: FacturaResumen; rol: "dueno" | "encargado" | "equipo"; alCambiar?: () => void }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accion(cuerpo: Record<string, unknown>, pregunta?: string) {
    if (pregunta && !window.confirm(pregunta)) return;
    setOcupado(true); setError(null);
    const j = await post(token, { ...cuerpo, id: factura.id });
    setOcupado(false);
    if (!j?.ok) { setError(j?.message ?? "No se pudo."); return; }
    if (alCambiar) alCambiar(); else router.refresh();
  }

  const url = (formato: string) => `/api/asistente/${token}/facturas?id=${factura.id}&formato=${formato}`;
  return <div className="w-full space-y-1 rounded-lg bg-white/5 px-3 py-2 text-xs">
    {factura.estado === "timbrada" && <>
      <p className="text-emerald-300">Facturada a {factura.rfc}{factura.total != null ? ` · ${pesos(factura.total)}` : ""}</p>
      <div className="flex flex-wrap gap-3">
        <a href={url("pdf")} className="underline">PDF</a><a href={url("xml")} className="underline">XML</a>
        {rol !== "equipo" && <>
          <button type="button" disabled={ocupado} onClick={() => accion({ accion: "cancelar", motivo: "02" }, "¿Cancelar la factura ante el SAT porque tenía errores? Luego puedes hacer otra.")} className="text-zinc-400 hover:text-red-400">Cancelar (errores)</button>
          <button type="button" disabled={ocupado} onClick={() => accion({ accion: "cancelar", motivo: "03" }, "¿Cancelar la factura ante el SAT porque la venta no se llevó a cabo?")} className="text-zinc-400 hover:text-red-400">Cancelar (no hubo venta)</button>
        </>}
      </div>
    </>}
    {factura.estado === "cancelando" && <p className="text-amber-300">Cancelación en proceso: el cliente debe aceptarla en el portal del SAT. Mientras, la factura sigue vigente. <a href={url("pdf")} className="underline">PDF</a>
      <button type="button" disabled={ocupado} onClick={() => accion({ accion: "estado" })} className="ml-2 underline">{ocupado ? "Revisando…" : "Revisar"}</button></p>}
    {factura.estado === "cancelada" && <p className="text-zinc-400">Factura a {factura.rfc} cancelada. <a href={url("pdf")} className="underline">PDF</a></p>}
    {factura.estado === "timbrando" && <p className="text-amber-300">Timbrando… Si tarda más de unos minutos, revisa en tu panel de Facturama si ya salió.
      {rol === "dueno" && <button type="button" disabled={ocupado} onClick={() => accion({ accion: "liberar" }, "¿Ya revisaste en Facturama que esta factura NO se timbró? Así podrás intentarlo de nuevo.")} className="ml-2 underline">No salió, reintentar</button>}</p>}
    {error && <p className="text-red-400" role="alert">{error}</p>}
  </div>;
}
