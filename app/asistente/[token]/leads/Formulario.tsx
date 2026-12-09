"use client";

import { useState } from "react";

/** Enlace directo y código para pegar. Crear o cambiar la clave solo dueño o encargado (la API lo revisa). */
export default function Formulario({ token, base, clave: inicial, codigo: codigoInicial, puedeCambiar, negocio }: { token: string; base: string; clave: string | null; codigo: string | null; puedeCambiar: boolean; negocio: string }) {
  const [clave, setClave] = useState(inicial);
  const [codigo, setCodigo] = useState(codigoInicial);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function generar(rotar: boolean) {
    if (rotar && !confirm("El enlace y el código anteriores dejarán de funcionar. ¿Continuar?")) return;
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${token}/leads`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "formulario", rotar }) }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) as { clave?: string } | null : null;
    setOcupado(false);
    if (!j?.clave) { setError("No se pudo crear. Intenta de nuevo."); return; }
    setClave(j.clave);
    // El código se arma en el servidor la próxima vez; aquí basta recargar para verlo con la clave nueva.
    setCodigo(null);
    location.reload();
  }
  async function copiar(que: string, t: string) {
    try { await navigator.clipboard.writeText(t); setCopiado(que); setTimeout(() => setCopiado(null), 2000); } catch { setError("No se pudo copiar; selecciónalo y cópialo a mano."); }
  }

  if (!clave) return <div className="rounded-xl border border-white/10 p-4 text-sm">
    <p className="text-zinc-300">Crea tu formulario: te damos un enlace para tus redes y un código para pegar en tu página. Cada contacto de {negocio} llega aquí y te avisamos por WhatsApp.</p>
    {puedeCambiar ? <button type="button" disabled={ocupado} onClick={() => generar(false)} className="mt-3 rounded-lg bg-[#c4a882] px-4 py-2 font-semibold text-[#050508] disabled:opacity-50">Crear mi formulario</button>
      : <p className="mt-3 text-xs text-zinc-500">Pídele al dueño o a un encargado que lo cree.</p>}
    {error && <p className="mt-2 text-red-400" role="alert">{error}</p>}
  </div>;

  const enlace = `${base}/f/${clave}`;
  return <div className="space-y-4 rounded-xl border border-white/10 p-4 text-sm">
    <div>
      <p className="font-semibold">Enlace directo (para Instagram, Facebook, TikTok o WhatsApp)</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <code className="break-all rounded bg-white/5 px-2 py-1 text-xs">{enlace}</code>
        <button type="button" onClick={() => copiar("enlace", enlace)} className="rounded border border-white/15 px-2 py-1 text-xs">{copiado === "enlace" ? "¡Copiado!" : "Copiar"}</button>
        <a href={enlace} target="_blank" rel="noreferrer" className="text-xs text-[#c4a882] underline">Ver</a>
      </div>
    </div>
    {codigo && <details>
      <summary className="cursor-pointer font-semibold">Código para tu página web</summary>
      <p className="mt-2 text-xs text-zinc-400">Pégalo en un bloque de «HTML» o «código insertado» (Wix, WordPress, Shopify, Tiendanube…). Funciona sin programar.</p>
      <pre className="mt-2 max-h-56 overflow-auto rounded bg-white/5 p-2 text-[11px] leading-snug">{codigo}</pre>
      <button type="button" onClick={() => copiar("codigo", codigo)} className="mt-2 rounded border border-white/15 px-2 py-1 text-xs">{copiado === "codigo" ? "¡Copiado!" : "Copiar código"}</button>
    </details>}
    {puedeCambiar && <button type="button" disabled={ocupado} onClick={() => generar(true)} className="text-xs text-zinc-500 underline">Cambiar enlace (si se llena de spam)</button>}
    {error && <p className="text-red-400" role="alert">{error}</p>}
  </div>;
}
