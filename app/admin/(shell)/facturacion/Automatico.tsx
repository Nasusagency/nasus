"use client";

import { useState } from "react";
import type { AjustesCuenta, Pendiente } from "@/lib/facturacion/motor";
import { boton, caja, campo, Msg, secundario, useAccion } from "./FacturacionClient";

const PASOS: Array<[string, string]> = [
  ["emisor", "Tus datos de emisor guardados (abajo)"],
  ["llaves", "FACTURAMA_USER y FACTURAMA_PASSWORD en Vercel"],
  ["produccion", "Cuenta de producción: sello (CSD) cargado en Facturama y FACTURAMA_ENV=produccion en Vercel"],
  ["clave", "Clave del SAT de la membresía, confirmada con tu contador"],
];
const mesPrevio = (m: string) => { const [a, b] = m.split("-").map(Number); return b === 1 ? `${a - 1}-12` : `${a}-${String(b - 1).padStart(2, "0")}`; };

/** Interruptor de la facturación automática: qué falta, qué hay por revisar y los ajustes fiscales. */
export function Automatico({ ajustes, faltan, pendientes, mesActual }: { ajustes: AjustesCuenta; faltan: string[]; pendientes: Pendiente; mesActual: string }) {
  const a = useAccion();
  const [f, setF] = useState({ clave_membresia: ajustes.clave_membresia ?? "", clave_servicios: ajustes.clave_servicios ?? "", clave_unidad: ajustes.clave_unidad, iva_tasa: String(ajustes.iva_tasa), retencion: ajustes.retencion });
  const [mes, setMes] = useState(mesPrevio(mesActual));
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value } as typeof f);
  const avisos = [
    [pendientes.revisar, "por revisar"], [pendientes.errores, "con error (48 h)"], [pendientes.atorados, "sin confirmar si se timbraron"], [pendientes.devoluciones, "devoluciones ya facturadas"],
    [pendientes.atrasados, "de meses cerrados sin factura"], [pendientes.cancelando, "cancelaciones en proceso"],
  ].filter(([n]) => n) as [number, string][];

  return <section className={caja}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-sm font-bold text-zinc-200">Facturación automática <span className={ajustes.auto && !faltan.length ? "text-emerald-700" : "text-amber-700"}>{ajustes.auto ? (faltan.length ? "· en espera" : "· encendida") : "· apagada"}</span></h2>
        <p className="mt-1 max-w-2xl text-zinc-500">Cada cobro (membresías y pagos) se anota solo. Quien dejó sus datos fiscales recibe su factura por correo; lo demás entra a la factura global el día 1. Lo que necesita criterio fiscal te espera aquí.</p>
      </div>
      <button onClick={() => (ajustes.auto || confirm("¿Encender la facturación automática? Desde ahora se timbran facturas REALES sin preguntarte.")) && a.correr({ accion: "ajustes", auto: !ajustes.auto }, ajustes.auto ? "Apagada." : "Encendida.")} disabled={a.ocupado || (!ajustes.auto && faltan.length > 0)} className={ajustes.auto ? secundario : boton}>{ajustes.auto ? "Apagar" : "Encender"}</button>
    </div>
    {faltan.length > 0 && <ul className="space-y-1">{PASOS.map(([k, t]) => { const falta = faltan.includes(k) || (k === "produccion" && faltan.includes("llaves")); return <li key={k} className={falta ? "text-amber-700" : "text-emerald-700"}>{falta ? "○" : "✓"} {t}</li>; })}</ul>}
    {avisos.length > 0 && <p className="flex flex-wrap gap-2">{avisos.map(([n, t]) => <span key={t} className="rounded-full border border-amber-600/50 px-2.5 py-1 text-amber-800">{n} {t}</span>)}</p>}
    <details>
      <summary className="cursor-pointer text-zinc-400">Ajustes fiscales</summary>
      <div className="mt-3 space-y-2">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label>Clave SAT de la membresía<input value={f.clave_membresia} onChange={set("clave_membresia")} maxLength={8} inputMode="numeric" placeholder="81112500" className={campo} /></label>
          <label>Clave SAT de otros servicios<input value={f.clave_servicios} onChange={set("clave_servicios")} maxLength={8} inputMode="numeric" placeholder="La misma" className={campo} /></label>
          <label>Unidad<input value={f.clave_unidad} onChange={set("clave_unidad")} maxLength={3} className={campo} /></label>
          <label>IVA incluido en tus precios<select value={f.iva_tasa} onChange={set("iva_tasa")} className={campo}><option value="0.16">16 %</option><option value="0.08">8 % (frontera)</option><option value="0">0 %</option></select></label>
        </div>
        <label className="block">Si una persona moral te paga y estás en RESICO<select value={f.retencion} onChange={set("retencion")} className={campo}><option value="revisar">Preguntarme cada vez si lleva retención de ISR (1.25 %)</option><option value="sin">Facturar sin retención (pagó el precio completo)</option></select></label>
        <p className="text-[10px] text-zinc-600">Estas cuatro decisiones son de tu contador: el sistema solo las aplica.</p>
        <button onClick={() => a.correr({ accion: "ajustes", ...f })} disabled={a.ocupado} className={boton}>Guardar ajustes</button>
      </div>
    </details>
    <Msg m={a.msg} />
    <div className="flex flex-wrap items-end gap-2 border-t border-zinc-900 pt-3">
      <button onClick={async () => { const r = await a.correr({ accion: "revisar" }); if (r.ok && r.resumen) a.setMsg({ ok: !r.resumen.errores.length, t: `${r.resumen.cobrosNuevos} cobros nuevos, ${r.resumen.facturadas} facturas.${r.resumen.errores.length ? ` No se pudo leer todo (${r.resumen.errores.join(", ")}).` : ""}` }); }} disabled={a.ocupado} className={secundario}>{a.ocupado ? "Trabajando…" : "Revisar cobros ahora"}</button>
      <label>Mes<input type="month" value={mes} max={mesActual} onChange={(e) => setMes(e.target.value)} className={`${campo} h-8 !w-40 py-1`} /></label>
      <a href={`/api/admin/facturacion/reporte?mes=${mes}`} className={`${secundario} inline-flex items-center`}>Excel para tu contador</a>
      <button onClick={() => confirm(`¿Timbrar la factura global de ${mes} con los cobros que siguen sin factura?`) && a.correr({ accion: "global", mes }, "Factura global timbrada.")} disabled={a.ocupado || !mes || mes >= mesActual || faltan.includes("llaves")} className={secundario}>Emitir global de ese mes</button>
      <span className="text-zinc-600">{ajustes.corrida_at ? `Última revisión: ${new Date(ajustes.corrida_at).toLocaleString("es-MX", { timeZone: "America/Mexico_City", dateStyle: "short", timeStyle: "short" })}` : "Aún no se ha revisado."}</span>
    </div>
  </section>;
}
