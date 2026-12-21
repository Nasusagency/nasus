"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { REGIMENES, USOS_CFDI, usoCompatible, usoSugerido } from "@/lib/facturacion/validar";

export type DatosFiscales = { rfc: string; razon_social: string; regimen_fiscal: string; codigo_postal: string; uso_cfdi: string; correo: string | null };
const USOS: Record<string, string> = { G03: "Gastos en general", G01: "Adquisición de mercancías", I04: "Equipo de cómputo", S01: "Sin efectos fiscales" };

/** Datos fiscales de un cliente de Nasus: lo usa el dueño en su tablero y quien pagó con un enlace. */
export default function DatosFactura({ url, inicial, tono, listo }: { url: string; inicial: DatosFiscales | null; tono: "oscuro" | "claro"; /** Texto al guardar. */ listo: string }) {
  const router = useRouter();
  const [f, setF] = useState({ rfc: inicial?.rfc ?? "", razon_social: inicial?.razon_social ?? "", regimen_fiscal: inicial?.regimen_fiscal ?? "", codigo_postal: inicial?.codigo_postal ?? "", uso_cfdi: inicial?.uso_cfdi ?? "G03", correo: inicial?.correo ?? "" });
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const campo = `mt-1 w-full rounded-lg border px-3 py-2.5 text-base sm:text-sm ${tono === "claro" ? "border-zinc-300 bg-white text-zinc-900" : "border-white/15 bg-black/30"}`;
  const etiqueta = `block text-xs ${tono === "claro" ? "text-zinc-600" : "text-zinc-400"}`;
  const cambia = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function mandar(cuerpo: Record<string, unknown>, texto: string) {
    setOcupado(true); setMsg(null);
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setOcupado(false);
    setMsg(r?.ok ? { ok: true, t: texto } : { ok: false, t: j.message ?? "No se pudo guardar. Revisa tu conexión." });
    if (r?.ok) router.refresh();
  }

  const usos = USOS_CFDI.filter((u) => u !== "CP01" && u !== "G02" && (!f.regimen_fiscal || usoCompatible(u, f.regimen_fiscal, f.rfc)));
  return <form onSubmit={(e) => { e.preventDefault(); mandar(f, listo); }} className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={etiqueta}>RFC<input required maxLength={13} value={f.rfc} onChange={(e) => setF((x) => ({ ...x, rfc: e.target.value.toUpperCase().replace(/\s/g, "") }))} autoComplete="off" className={`${campo} font-mono`} /></label>
      <label className={etiqueta}>Código postal fiscal<input required inputMode="numeric" pattern="\d{5}" maxLength={5} value={f.codigo_postal} onChange={cambia("codigo_postal")} autoComplete="off" className={campo} /></label>
    </div>
    <label className={etiqueta}>Nombre o razón social, como en tu constancia y sin «S.A. de C.V.»<input required maxLength={250} value={f.razon_social} onChange={(e) => setF((x) => ({ ...x, razon_social: e.target.value.toUpperCase() }))} autoComplete="off" className={campo} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={etiqueta}>Régimen fiscal<select required value={f.regimen_fiscal} onChange={(e) => setF((x) => ({ ...x, regimen_fiscal: e.target.value, uso_cfdi: usoSugerido(e.target.value) }))} className={campo}>
        <option value="">Elige…</option>{Object.entries(REGIMENES).map(([c, r]) => <option key={c} value={c}>{c} · {r.nombre}</option>)}</select></label>
      <label className={etiqueta}>Uso de la factura<select value={f.uso_cfdi} onChange={cambia("uso_cfdi")} className={campo}>{usos.map((u) => <option key={u} value={u}>{u}{USOS[u] ? ` · ${USOS[u]}` : ""}</option>)}</select></label>
    </div>
    <label className={etiqueta}>Correo donde quieres recibirla<input required type="email" maxLength={200} value={f.correo} onChange={cambia("correo")} autoComplete="email" className={campo} /></label>
    {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? (tono === "claro" ? "text-emerald-700" : "text-emerald-300") : (tono === "claro" ? "text-red-700" : "text-red-400")}`}>{msg.t}</p>}
    <div className="flex flex-wrap items-center gap-4">
      <button type="submit" disabled={ocupado} className={`rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${tono === "claro" ? "bg-[#050508] text-[#f6f3ec]" : "bg-[#c4a882] text-black"}`}>{ocupado ? "Guardando…" : "Guardar mis datos"}</button>
      {inicial && <button type="button" disabled={ocupado} onClick={() => window.confirm("¿Quitar tus datos fiscales? Tus próximos pagos ya no se facturarán a tu nombre.") && mandar({ accion: "quitar" }, "Quitamos tus datos.")} className="text-xs text-zinc-500 underline">Quitar mis datos</button>}
    </div>
  </form>;
}
