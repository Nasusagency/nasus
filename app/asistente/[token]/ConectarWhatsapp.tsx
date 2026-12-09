"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Registro integrado de Meta (Embedded Signup v4): el dueño elige o crea su cuenta de WhatsApp Business y su número.
 * Meta devuelve un código (5 min) por el callback y los ids por postMessage; el servidor hace el resto.
 */
type FB = { init: (o: Record<string, unknown>) => void; login: (cb: (r: { authResponse?: { code?: string } | null }) => void, o: Record<string, unknown>) => void };
declare global { interface Window { FB?: FB; fbAsyncInit?: () => void } }

export default function ConectarWhatsapp({ token, appId, configId }: { token: string; appId: string; configId: string }) {
  const [estado, setEstado] = useState<"listo" | "abierto" | "guardando" | "hecho" | "error">("listo");
  const [error, setError] = useState<string | null>(null);
  const ids = useRef<{ waba_id?: string; phone_number_id?: string }>({});
  const code = useRef<string | null>(null);

  useEffect(() => {
    window.fbAsyncInit = () => window.FB?.init({ appId, autoLogAppEvents: true, xfbml: false, version: "v23.0" });
    if (!document.getElementById("facebook-jssdk")) {
      const s = document.createElement("script");
      s.id = "facebook-jssdk"; s.async = true; s.defer = true; s.crossOrigin = "anonymous";
      s.src = "https://connect.facebook.net/es_LA/sdk.js";
      document.body.appendChild(s);
    } else window.fbAsyncInit();
    const onMsg = (e: MessageEvent) => {
      if (!/(^|\.)facebook\.com$/.test(new URL(e.origin).hostname)) return;
      try {
        const d = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (d?.type !== "WA_EMBEDDED_SIGNUP") return;
        if (d.event === "FINISH") { ids.current = { waba_id: String(d.data?.waba_id ?? ""), phone_number_id: String(d.data?.phone_number_id ?? "") }; enviar(); }
        else if (d.event === "CANCEL") setEstado("listo");
        else if (d.event === "ERROR") { setEstado("error"); setError("Meta no pudo terminar el registro. Inténtalo de nuevo."); }
      } catch { /* mensajes de otros widgets de Facebook */ }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId]);

  async function enviar() {
    if (!code.current || !ids.current.waba_id || !ids.current.phone_number_id) return;
    setEstado("guardando");
    const r = await fetch(`/api/asistente/${token}/whatsapp`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "conectar", code: code.current, ...ids.current }) }).catch(() => null);
    const j = await r?.json().catch(() => null) as { error?: string | null } | null;
    code.current = null;
    if (r?.ok) { setEstado("hecho"); window.location.reload(); }
    else { setEstado("error"); setError(j?.error === "numero_en_uso" ? "Ese número ya está conectado en otro negocio." : "No pudimos conectar tu número. Inténtalo de nuevo o escríbenos."); }
  }

  function abrir() {
    if (!window.FB) { setError("Cargando… intenta en un segundo."); return; }
    setError(null); setEstado("abierto");
    window.FB.login((r) => {
      if (r.authResponse?.code) { code.current = r.authResponse.code; enviar(); }
      else setEstado("listo");
    }, { config_id: configId, response_type: "code", override_default_response_type: true, extras: { setup: {} } });
  }

  return <div>
    <button onClick={abrir} disabled={estado === "abierto" || estado === "guardando"} className="rounded-lg bg-[#25D366] px-4 py-2 text-sm font-semibold text-[#050508] disabled:opacity-50">
      {estado === "guardando" ? "Conectando…" : "Conectar mi WhatsApp"}
    </button>
    {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
  </div>;
}
