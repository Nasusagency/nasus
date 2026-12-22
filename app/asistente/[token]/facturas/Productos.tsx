"use client";

import { useState } from "react";
import type { ProductoImpuesto } from "@/lib/asistente/facturas-auto";
import { useAccion } from "./accion";

const campo = "rounded-lg border border-white/10 bg-[#0d0d14] px-2 py-2 text-sm";

/** IVA (y clave del SAT, opcional) de los productos que no llevan el de la cuenta. */
export default function Productos({ token, puede, productos, ivaCuenta }: { token: string; puede: boolean; productos: ProductoImpuesto[]; ivaCuenta: number }) {
  const { hacer, ocupado, error } = useAccion(token);
  const [id, setId] = useState("");
  const [iva, setIva] = useState("0");
  const [clave, setClave] = useState("");
  const propios = productos.filter((p) => p.iva !== null || p.clave_sat);
  const pct = (n: number) => `${Math.round(n * 100)} %`;
  return <div className="space-y-3">
    {propios.length > 0 && <ul className="flex flex-wrap gap-2">{propios.map((p) => <li key={p.id} className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs">
      {p.nombre} · IVA {pct(p.iva ?? ivaCuenta)}{p.clave_sat ? ` · ${p.clave_sat}` : ""}
      {puede && <button type="button" disabled={ocupado !== null} aria-label={`Quitar el IVA propio de ${p.nombre}`} onClick={() => hacer(p.id, { accion: "producto", id: p.id, iva: null, clave: null })} className="text-zinc-500 hover:text-red-400">✕</button>}
    </li>)}</ul>}
    {puede && productos.length > 0 && <form className="flex flex-wrap items-end gap-2" onSubmit={async (e) => { e.preventDefault(); if (await hacer("producto", { accion: "producto", id, iva, clave })) { setId(""); setClave(""); } }}>
      <label className="min-w-0 flex-1 text-xs text-zinc-400">Producto<select required value={id} onChange={(e) => setId(e.target.value)} className={`${campo} mt-1 block w-full`}><option value="">Elige…</option>{productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
      <label className="text-xs text-zinc-400">IVA<select value={iva} onChange={(e) => setIva(e.target.value)} className={`${campo} mt-1 block`}><option value="0">0 %</option><option value="0.08">8 %</option><option value="0.16">16 %</option></select></label>
      <label className="text-xs text-zinc-400">Clave SAT (opcional)<input value={clave} inputMode="numeric" maxLength={8} onChange={(e) => setClave(e.target.value.replace(/\D/g, ""))} placeholder="01010101" className={`${campo} mt-1 block w-28 font-mono`} /></label>
      <button type="submit" disabled={ocupado !== null || !id} className="mi-press rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold disabled:opacity-50">Guardar</button>
    </form>}
    {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
  </div>;
}
