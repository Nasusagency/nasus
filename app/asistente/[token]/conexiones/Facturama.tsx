"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import HazloPorMi, { type EstadoPedido } from "./HazloPorMi";

const boton = "inline-block rounded-lg bg-[#c4a882] px-3 py-1.5 text-xs font-semibold text-[#050508] disabled:opacity-50";
const campo = "w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm";
type Cuenta = { rfc: string; razon: string; regimen: string; cp: string; serie: string | null; iva: number; produccion: boolean; conError: boolean };

/**
 * Facturar desde la caja con la cuenta de Facturama DEL NEGOCIO. Su certificado de sello (CSD) y sus datos
 * fiscales se suben en el panel de Facturama; aquí solo va el usuario y la contraseña de su API (se guardan cifrados).
 */
export default function Facturama({ token, cuenta, esDueno, puedePedir, pedido, motivo }: { token: string; cuenta: Cuenta | null; esDueno: boolean; puedePedir: boolean; pedido: EstadoPedido; motivo?: string | null }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ usuario: "", clave: "", serie: cuenta?.serie ?? "", iva: String(cuenta?.iva ?? 0.16), produccion: cuenta?.produccion ?? false });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(cuerpo: Record<string, unknown>, pregunta?: string) {
    if (pregunta && !window.confirm(pregunta)) return;
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${token}/facturas`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as { ok?: boolean; message?: string } | null : null;
    setOcupado(false);
    if (!j?.ok) { setError(j?.message ?? "No se pudo. Intenta de nuevo."); return; }
    setAbierto(false); setF((x) => ({ ...x, clave: "" }));
    router.refresh();
  }

  const [txt, clase] = cuenta?.conError ? ["Revisar", "bg-amber-500/15 text-amber-300"] : cuenta ? [cuenta.produccion ? "Conectada" : "Modo prueba", cuenta.produccion ? "bg-emerald-500/15 text-emerald-300" : "bg-sky-500/15 text-sky-300"] : ["Sin conectar", "bg-white/10 text-zinc-400"];
  return <li id="facturama" className="scroll-mt-20 rounded-xl border border-white/10 p-4 text-sm">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold"><span aria-hidden className="mr-1.5">🧾</span>Facturas</p>
        <p className="text-xs text-zinc-400">Tus clientes piden su factura desde el ticket y les llega sola; la global del mes también. Tu sello (CSD) se sube en Facturama: Nasus nunca lo ve.</p>
      </div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${clase}`}>{txt}</span>
    </div>
    {cuenta && <p className="mt-2 text-xs text-zinc-400">Emisor: {cuenta.razon} · {cuenta.rfc} · régimen {cuenta.regimen} · CP {cuenta.cp} · IVA {Math.round(cuenta.iva * 100)} %{cuenta.serie ? ` · serie ${cuenta.serie}` : ""}{!cuenta.produccion ? " · las facturas son de prueba (no valen ante el SAT)" : ""}</p>}
    {cuenta && <p className="mt-2 text-xs"><a href={`/asistente/${token}/facturas`} className="text-[#c4a882] underline">Ver mis facturas y lo que se hace solo →</a></p>}
    {cuenta && !esDueno && <p className="mt-2 text-xs text-zinc-500">Solo el dueño la conecta.</p>}
    {!cuenta && !abierto && <HazloPorMi token={token} servicio="facturacion" estado={pedido} motivo={motivo} puede={puedePedir} crear="No tengo: ábranme la cuenta" tengo="Ya tengo Facturama: conéctenla" yo={() => esDueno ? setAbierto(true) : setError("Solo el dueño puede conectarla.")}>
      <p className="text-[11px] leading-relaxed text-zinc-500">Si te la abrimos: te damos tu usuario, tú subes tu sello del SAT y cambias la contraseña. Para que facture sola, Facturama cobra su plan con API; lo contratas directo con ellos y tú decides.</p>
    </HazloPorMi>}
    {cuenta && esDueno && !abierto && <div className="mt-3 flex flex-wrap items-center gap-3">
      <button type="button" onClick={() => setAbierto(true)} className={boton}>Cambiar datos</button>
      {cuenta && <button type="button" disabled={ocupado} onClick={() => enviar({ accion: "desconectar" }, "¿Desconectar Facturama? Ya no podrás facturar desde la caja; tus facturas siguen en Facturama.")} className="text-xs text-zinc-500 underline disabled:opacity-50">Desconectar</button>}
    </div>}
    {esDueno && abierto && <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); if (cuenta && !f.clave && f.produccion !== cuenta.produccion) { setError("Para cambiar entre prueba y facturas reales escribe de nuevo tu usuario y contraseña."); return; } enviar({ accion: f.clave || !cuenta ? "conectar" : "ajustes", ...f, produccion: f.produccion }); }}>
      <ol className="list-decimal space-y-0.5 pl-4 text-xs text-zinc-400">
        <li>Crea tu cuenta en facturama.mx (plan con API) y sube tu CSD (.cer, .key y su contraseña) y tus datos fiscales en su panel.</li>
        <li>Escribe aquí el usuario y la contraseña de tu cuenta de Facturama. Se guardan cifrados y solo sirven para timbrar.</li>
      </ol>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block text-xs text-zinc-400">Usuario de Facturama<input value={f.usuario} onChange={(e) => setF((x) => ({ ...x, usuario: e.target.value }))} required={!cuenta} className={campo} autoComplete="off" /></label>
        <label className="block text-xs text-zinc-400">Contraseña{cuenta && " (déjala vacía para no cambiarla)"}<input type="password" value={f.clave} onChange={(e) => setF((x) => ({ ...x, clave: e.target.value }))} required={!cuenta} className={campo} autoComplete="new-password" /></label>
        <label className="block text-xs text-zinc-400">Serie (opcional)<input value={f.serie} maxLength={10} onChange={(e) => setF((x) => ({ ...x, serie: e.target.value.toUpperCase() }))} className={`${campo} uppercase`} placeholder="A" /></label>
        <label className="block text-xs text-zinc-400">IVA de tus precios<select value={f.iva} onChange={(e) => setF((x) => ({ ...x, iva: e.target.value }))} className={campo}><option value="0.16">16 % (incluido en tus precios)</option><option value="0.08">8 % (región fronteriza)</option><option value="0">0 % (tasa cero, p. ej. alimentos básicos)</option></select></label>
      </div>
      <label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={f.produccion} onChange={(e) => setF((x) => ({ ...x, produccion: e.target.checked }))} />Facturas reales (sin marcar: modo prueba de Facturama, para practicar)</label>
      {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
      <div className="flex gap-3"><button type="submit" disabled={ocupado} className={boton}>{ocupado ? "Revisando con Facturama…" : "Guardar"}</button><button type="button" onClick={() => setAbierto(false)} className="text-xs text-zinc-400">Cancelar</button></div>
    </form>}
    {error && !abierto && <p className="mt-2 text-xs text-red-400" role="alert">{error}</p>}
  </li>;
}
