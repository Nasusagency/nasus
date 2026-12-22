"use client";

import { useState } from "react";
import { REGIMENES, USOS_CFDI, usoCompatible, usoSugerido } from "@/lib/facturacion/validar";

const campo = "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-[15px] text-zinc-900 outline-none focus:border-[#0d0d14]";
const etiqueta = "block text-sm font-medium";
const USOS: Record<string, string> = { G03: "Gastos en general", G01: "Adquisición de mercancías", S01: "Sin efectos fiscales", I08: "Otra maquinaria y equipo", D01: "Honorarios médicos" };
type Lista = { uuid: string; total: number; enviado: boolean; prueba: boolean; descarga: string | null };

export default function Formulario({ codigo, negocio, tarjeta, conCliente }: { codigo: string; negocio: string; tarjeta: boolean; conCliente: boolean }) {
  const [f, setF] = useState({ rfc: "", razon_social: "", regimen_fiscal: "616", codigo_postal: "", uso_cfdi: "S01", correo: "", tarjeta: "debito", recordar: false });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lista, setLista] = useState<Lista | null>(null);
  const cambia = (k: "codigo_postal" | "uso_cfdi" | "correo" | "tarjeta") => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true); setError(null);
    const { tarjeta: tipo, recordar, ...receptor } = f;
    const r = await fetch(`/api/f/v/${codigo}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ receptor, tarjeta: tipo, recordar }) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as (Lista & { ok?: boolean; message?: string }) | null : null;
    setOcupado(false);
    if (!j?.ok) { setError(j?.message ?? "No se pudo. Revisa tu conexión e intenta de nuevo."); return; }
    setLista(j);
  }

  if (lista) return <div className="mt-6 space-y-3 rounded-2xl border border-emerald-600/40 bg-white p-5" role="status">
    <p className="text-lg font-bold text-emerald-700">✓ Tu factura está lista</p>
    <p className="text-sm">{lista.enviado ? <>Te la mandamos a <b>{f.correo}</b> en PDF y XML.</> : "No se pudo mandar por correo: descárgala aquí ahora."}</p>
    {lista.descarga && <div className="flex gap-2">
      {(["pdf", "xml"] as const).map((x) => <a key={x} href={`/api/f/v/${codigo}?d=${encodeURIComponent(lista.descarga ?? "")}&formato=${x}`} className="flex-1 rounded-lg bg-[#0d0d14] py-3 text-center text-sm font-semibold text-white">Descargar {x.toUpperCase()}</a>)}
    </div>}
    <p className="break-all text-xs text-zinc-500">Folio fiscal: {lista.uuid}</p>
  </div>;

  return <form onSubmit={enviar} className="mt-6 space-y-4">
    <p className="text-sm text-zinc-700">Copia los datos de tu constancia de situación fiscal, tal cual aparecen.</p>
    <div className="grid grid-cols-[1fr_7.5rem] gap-3">
      <label className={etiqueta}>RFC<input required maxLength={13} autoComplete="off" autoCapitalize="characters" value={f.rfc} onChange={(e) => setF((x) => ({ ...x, rfc: e.target.value.toUpperCase() }))} className={`${campo} font-mono uppercase`} /></label>
      <label className={etiqueta}>Código postal<input required inputMode="numeric" maxLength={5} value={f.codigo_postal} onChange={cambia("codigo_postal")} className={campo} /></label>
    </div>
    <label className={etiqueta}>Nombre o razón social<input required maxLength={250} autoComplete="off" value={f.razon_social} onChange={(e) => setF((x) => ({ ...x, razon_social: e.target.value.toUpperCase() }))} className={`${campo} uppercase`} /><span className="text-xs font-normal text-zinc-500">Si es empresa, sin «S.A. de C.V.».</span></label>
    <label className={etiqueta}>Régimen fiscal<select value={f.regimen_fiscal} onChange={(e) => setF((x) => ({ ...x, regimen_fiscal: e.target.value, uso_cfdi: usoSugerido(e.target.value) }))} className={campo}>
      {Object.entries(REGIMENES).map(([c, r]) => <option key={c} value={c}>{r.nombre} ({c})</option>)}</select></label>
    <label className={etiqueta}>Uso de la factura<select value={f.uso_cfdi} onChange={cambia("uso_cfdi")} className={campo}>
      {Object.entries(USOS).filter(([c]) => usoCompatible(c, f.regimen_fiscal, f.rfc)).map(([c, n]) => <option key={c} value={c}>{n} ({c})</option>)}
      {USOS_CFDI.filter((c) => !USOS[c] && c !== "CP01" && usoCompatible(c, f.regimen_fiscal, f.rfc)).map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
    {tarjeta && <label className={etiqueta}>¿Con qué tarjeta pagaste?<select value={f.tarjeta} onChange={cambia("tarjeta")} className={campo}><option value="debito">Débito</option><option value="credito">Crédito</option></select></label>}
    <label className={etiqueta}>Tu correo<input required type="email" maxLength={200} autoComplete="email" value={f.correo} onChange={cambia("correo")} className={campo} /></label>
    {conCliente && <label className="flex items-start gap-2 text-sm text-zinc-700"><input type="checkbox" checked={f.recordar} onChange={(e) => setF((x) => ({ ...x, recordar: e.target.checked }))} className="mt-1" />Que {negocio} guarde estos datos para mis próximas compras</label>}
    {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
    <button type="submit" disabled={ocupado} className="mi-press w-full rounded-xl bg-[#0d0d14] py-3.5 text-sm font-bold text-[#f6f3ec] shadow-[4px_4px_0_#00f2ff] disabled:opacity-60">{ocupado ? "Haciendo tu factura…" : "Obtener mi factura"}</button>
  </form>;
}
