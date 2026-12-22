"use client";

import { useState } from "react";
import { REGIMENES, USOS_CFDI, usoCompatible, usoSugerido } from "@/lib/facturacion/validar";
import type { Fiscal } from "@/lib/asistente/factura-enlace";
import { useAccion } from "./accion";

const campo = "w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm";
const VACIO = { cliente: "", rfc: "", razon_social: "", regimen_fiscal: "601", codigo_postal: "", uso_cfdi: "G03", correo: "", tarjeta: "debito", siempre: true };

/** Datos fiscales de los clientes del negocio y a quién se le factura siempre. */
export default function Clientes({ token, puede, clientes }: { token: string; puede: boolean; clientes: Fiscal[] }) {
  const { hacer, ocupado, error, setError } = useAccion(token);
  const [f, setF] = useState<typeof VACIO | null>(null);
  const pon = (k: keyof typeof VACIO, v: string | boolean) => setF((x) => x && { ...x, [k]: v });

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!f) return;
    const { cliente, tarjeta, siempre, ...receptor } = f;
    if (await hacer("guardar", { accion: "fiscal_guardar", cliente, tarjeta, siempre, receptor })) setF(null);
  }

  return <div className="space-y-3">
    {clientes.length > 0 && <ul className="divide-y divide-white/5 rounded-2xl border border-white/10">{clientes.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{c.cliente}</p><p className="truncate text-xs text-zinc-500"><span className="font-mono">{c.rfc}</span> · {c.razon_social}{c.origen === "cliente" ? " · los escribió el cliente: revísalos" : ""}</p></div>
      {puede && <>
        <label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={c.siempre} disabled={ocupado !== null} onChange={(e) => hacer(c.id, { accion: "fiscal_siempre", id: c.id, siempre: e.target.checked })} />Siempre</label>
        <button type="button" onClick={() => { setError(null); setF({ cliente: c.cliente, rfc: c.rfc, razon_social: c.razon_social, regimen_fiscal: c.regimen_fiscal, codigo_postal: c.codigo_postal, uso_cfdi: c.uso_cfdi, correo: c.correo ?? "", tarjeta: c.tarjeta, siempre: c.siempre }); }} className="text-xs text-zinc-400 underline">Editar</button>
        <button type="button" disabled={ocupado !== null} onClick={() => window.confirm(`¿Quitar los datos fiscales de ${c.cliente}?`) && hacer(c.id, { accion: "fiscal_borrar", id: c.id })} className="text-xs text-zinc-500 hover:text-red-400">Quitar</button>
      </>}
    </li>)}</ul>}
    {puede && !f && <button type="button" onClick={() => setF(VACIO)} className="mi-press rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold">+ Agregar cliente</button>}
    {f && <form onSubmit={guardar} className="space-y-2 rounded-2xl border border-white/10 p-4">
      <label className="block text-xs text-zinc-400">Nombre con el que le cobras<input required maxLength={120} value={f.cliente} onChange={(e) => pon("cliente", e.target.value)} className={campo} placeholder="Don Juan" /></label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block text-xs text-zinc-400">RFC<input required maxLength={13} value={f.rfc} onChange={(e) => pon("rfc", e.target.value.toUpperCase())} className={`${campo} font-mono uppercase`} autoComplete="off" /></label>
        <label className="block text-xs text-zinc-400">Código postal fiscal<input required inputMode="numeric" maxLength={5} value={f.codigo_postal} onChange={(e) => pon("codigo_postal", e.target.value)} className={campo} /></label>
        <label className="block text-xs text-zinc-400 sm:col-span-2">Nombre o razón social (como en su constancia, sin «S.A. de C.V.»)<input required maxLength={250} value={f.razon_social} onChange={(e) => pon("razon_social", e.target.value.toUpperCase())} className={`${campo} uppercase`} autoComplete="off" /></label>
        <label className="block text-xs text-zinc-400">Régimen<select value={f.regimen_fiscal} onChange={(e) => setF((x) => x && { ...x, regimen_fiscal: e.target.value, uso_cfdi: usoSugerido(e.target.value) })} className={campo}>{Object.entries(REGIMENES).map(([c, r]) => <option key={c} value={c}>{c} · {r.nombre}</option>)}</select></label>
        <label className="block text-xs text-zinc-400">Uso del CFDI<select value={f.uso_cfdi} onChange={(e) => pon("uso_cfdi", e.target.value)} className={campo}>{USOS_CFDI.filter((c) => c !== "CP01" && usoCompatible(c, f.regimen_fiscal, f.rfc)).map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label className="block text-xs text-zinc-400">Correo<input type="email" maxLength={200} value={f.correo} onChange={(e) => pon("correo", e.target.value)} className={campo} autoComplete="off" /></label>
        <label className="block text-xs text-zinc-400">Si paga con tarjeta, es de<select value={f.tarjeta} onChange={(e) => pon("tarjeta", e.target.value)} className={campo}><option value="debito">Débito</option><option value="credito">Crédito</option></select></label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.siempre} onChange={(e) => pon("siempre", e.target.checked)} />Facturarle siempre, sin que la pida</label>
      <div className="flex gap-3 pt-1"><button type="submit" disabled={ocupado !== null} className="mi-press rounded-lg bg-[#c4a882] px-4 py-2 text-sm font-bold text-[#050508] disabled:opacity-50">{ocupado ? "Guardando…" : "Guardar"}</button><button type="button" onClick={() => setF(null)} className="text-sm text-zinc-400">Cancelar</button></div>
    </form>}
    {!clientes.length && !f && <p className="text-xs text-zinc-500">Guarda a quien siempre te pide factura y no vuelvas a copiar su constancia.</p>}
    {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
  </div>;
}
