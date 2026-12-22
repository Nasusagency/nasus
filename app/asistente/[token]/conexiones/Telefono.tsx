"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import HazloPorMi, { type EstadoPedido } from "./HazloPorMi";

const boton = "mi-press rounded-lg bg-[#c4a882] px-3 py-2 text-xs font-semibold text-[#050508] disabled:opacity-50";
const campo = "w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm";

/** Llamadas por teléfono con la cuenta de Twilio DEL NEGOCIO (el Auth Token se guarda cifrado y nunca se vuelve a mostrar). */
export default function Telefono({ token, cuenta, esDueno, puedePedir, pedido, motivo }: { token: string; cuenta: { numero: string; desvio: string | null; conError: boolean } | null; esDueno: boolean; puedePedir: boolean; pedido: EstadoPedido; motivo?: string | null }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ sid: "", token: "", numero: "" });
  const [numeros, setNumeros] = useState<string[]>([]);
  const [celular, setCelular] = useState(cuenta?.desvio?.replace(/^\+52/, "") ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(cuerpo: Record<string, unknown>) {
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${token}/telefono`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as { ok?: boolean; message?: string; numeros?: string[] } | null : null;
    setOcupado(false);
    if (j?.numeros) { setNumeros(j.numeros); setF((x) => ({ ...x, numero: j.numeros?.[0] ?? "" })); }
    if (!j?.ok) { setError(j?.message ?? "No se pudo. Intenta de nuevo."); return; }
    setAbierto(false); setF({ sid: "", token: "", numero: "" }); setNumeros([]);
    router.refresh();
  }
  const [txt, clase] = cuenta?.conError ? ["Revisar", "bg-amber-500/15 text-amber-300"] : cuenta ? ["Conectado", "bg-emerald-500/15 text-emerald-300"] : ["Sin conectar", "bg-white/10 text-zinc-400"];
  return <li id="telefono" className="scroll-mt-20 rounded-xl border border-white/10 p-4 text-sm">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0"><p className="font-semibold"><span aria-hidden className="mr-1.5">☎️</span>Llamadas por teléfono</p>
        <p className="text-xs text-zinc-400">Un número para tu negocio: llamas a tus clientes sin mostrar tu celular y cada llamada queda en tu tablero.</p></div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${clase}`}>{txt}</span>
    </div>
    {cuenta && <p className="mt-2 text-xs text-zinc-300">Tu número: <b className="font-mono">{cuenta.numero}</b> · <Link href={`/asistente/${token}/telefono`} className="text-[#c4a882] underline">Ir a Llamadas</Link></p>}
    {!cuenta && !abierto && <HazloPorMi token={token} servicio="telefono" estado={pedido} motivo={motivo} puede={puedePedir} crear="No tengo: ábranme la cuenta" tengo="Ya tengo Twilio: conéctenla" yo={() => esDueno ? setAbierto(true) : setError("Solo el dueño puede conectarla.")}>
      <p className="text-[11px] text-zinc-500">El número y los minutos los cobra Twilio directo a tu tarjeta; Nasus no les suma nada.</p>
    </HazloPorMi>}
    {cuenta && esDueno && !abierto && <div className="mt-3 space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-zinc-400">Si llaman a tu número, que suene en<input type="tel" inputMode="tel" value={celular} onChange={(e) => setCelular(e.target.value)} placeholder="33 1234 5678" className={`${campo} mt-1 font-mono sm:w-44`} /></label>
        <button type="button" disabled={ocupado || !celular.trim()} onClick={() => (cuenta.desvio || window.confirm("Las llamadas a tu número de Twilio sonarán en ese celular. Si hoy ese número contesta otra cosa (un menú, otro sistema), se reemplaza. ¿Continuar?")) && enviar({ accion: "desvio", celular })} className={boton}>{cuenta.desvio ? "Cambiar" : "Recibir llamadas"}</button>
        {cuenta.desvio && <button type="button" disabled={ocupado} onClick={() => { setCelular(""); enviar({ accion: "desvio", celular: null }); }} className="pb-2 text-xs text-zinc-500 underline">Dejar de recibir</button>}
      </div>
      <div className="flex gap-3 text-xs text-zinc-500"><button type="button" onClick={() => setAbierto(true)} className="underline">Cambiar cuenta</button><button type="button" disabled={ocupado} onClick={() => window.confirm("¿Desconectar Twilio? Tu número sigue siendo tuyo en Twilio.") && enviar({ accion: "desconectar" })} className="underline">Desconectar</button></div>
    </div>}
    {abierto && <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); enviar({ accion: "conectar", ...f }); }}>
      <ol className="list-decimal space-y-0.5 pl-4 text-xs text-zinc-400">
        <li>Entra a <a href="https://console.twilio.com" target="_blank" rel="noopener noreferrer" className="underline">console.twilio.com</a>, carga saldo y compra un número con voz.</li>
        <li>En la página de inicio de tu consola copia «Account SID» y «Auth Token».</li>
      </ol>
      <label className="block text-xs text-zinc-400">Account SID<input required value={f.sid} onChange={(e) => setF((x) => ({ ...x, sid: e.target.value }))} placeholder="AC…" autoComplete="off" className={`${campo} font-mono`} /></label>
      <label className="block text-xs text-zinc-400">Auth Token<input required type="password" value={f.token} onChange={(e) => setF((x) => ({ ...x, token: e.target.value }))} autoComplete="new-password" className={campo} /></label>
      {numeros.length > 0 && <label className="block text-xs text-zinc-400">¿Con cuál número?<select value={f.numero} onChange={(e) => setF((x) => ({ ...x, numero: e.target.value }))} className={campo}>{numeros.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>}
      <div className="flex gap-3"><button type="submit" disabled={ocupado} className={boton}>{ocupado ? "Revisando con Twilio…" : "Conectar"}</button><button type="button" onClick={() => { setAbierto(false); setError(null); }} className="text-xs text-zinc-400">Cancelar</button></div>
    </form>}
    {error && <p className="mt-2 text-xs text-red-400" role="alert">{error}</p>}
  </li>;
}
