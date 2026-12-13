"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { abrirConexion, esperarConexion, esperarIce, reloj } from "@/lib/whatsapp/webrtc";

/**
 * Llamadas por WhatsApp con el número del negocio, en el navegador (WebRTC). El servidor solo pasa los SDP a Meta;
 * el audio va directo entre este navegador y Meta. Botón «Llamar» en la bandeja y aviso de entrantes en todo el tablero.
 */

type Estado = "marcando" | "timbrando" | "conectada" | "terminada" | "rechazada" | "perdida" | "fallida";
interface Vista { id: string; direccion: "saliente" | "entrante"; estado: Estado; sdp: string | null; message?: string }

const ABIERTOS: Estado[] = ["marcando", "timbrando", "conectada"];
const TEXTO: Record<Estado, string> = {
  marcando: "Marcando…", timbrando: "Timbrando…", conectada: "En llamada", terminada: "Llamada terminada",
  rechazada: "No contestó", perdida: "No contestó", fallida: "La llamada falló",
};
const boton = "rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-40";

async function api<T>(token: string, init?: { body?: unknown; query?: string }): Promise<{ ok: boolean; data: T & { message?: string } }> {
  const res = await fetch(`/api/asistente/${token}/llamadas${init?.query ?? ""}`, {
    method: init?.body ? "POST" : "GET", cache: "no-store",
    headers: init?.body ? { "content-type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  }).catch(() => null);
  return { ok: !!res?.ok, data: (await res?.json().catch(() => ({})) ?? {}) as T & { message?: string } };
}

function useLlamada(token: string) {
  const [id, setId] = useState<string | null>(null);
  const [estado, setEstado] = useState<Estado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seg, setSeg] = useState(0);
  const [mudo, setMudo] = useState(false);
  const rtc = useRef<Awaited<ReturnType<typeof abrirConexion>> | null>(null);
  const inicio = useRef<number | null>(null);

  const limpiar = useCallback(() => {
    const r = rtc.current;
    rtc.current = null;
    r?.stream.getTracks().forEach((t) => t.stop());
    r?.pc.close();
    if (r) r.audio.srcObject = null;
  }, []);

  useEffect(() => {
    if (!id || !estado || !ABIERTOS.includes(estado)) return;
    let vivo = true;
    const t = setInterval(async () => {
      const r = await api<Vista>(token, { query: `?id=${id}` });
      if (!vivo || !r.ok) return;
      const pc = rtc.current?.pc;
      if (r.data.direccion === "saliente" && r.data.sdp && pc && !pc.remoteDescription) {
        await pc.setRemoteDescription({ type: "answer", sdp: r.data.sdp }).catch(() => setError("No se pudo conectar el audio."));
      }
      setEstado(r.data.estado);
      if (!ABIERTOS.includes(r.data.estado)) limpiar();
    }, 1000);
    return () => { vivo = false; clearInterval(t); };
  }, [id, estado, limpiar, token]);

  useEffect(() => {
    if (estado !== "conectada") return;
    inicio.current ??= Date.now();
    const t = setInterval(() => setSeg(Math.round((Date.now() - (inicio.current ?? Date.now())) / 1000)), 1000);
    return () => clearInterval(t);
  }, [estado]);

  useEffect(() => () => limpiar(), [limpiar]);

  const colgar = useCallback(async () => {
    if (id) {
      const r = await api<Vista>(token, { body: { accion: "terminar", id } });
      setEstado(r.ok ? r.data.estado : "terminada");
    }
    limpiar();
  }, [id, limpiar, token]);

  const alternarMudo = useCallback(() => {
    const nuevo = !mudo;
    rtc.current?.stream.getAudioTracks().forEach((t) => { t.enabled = !nuevo; });
    setMudo(nuevo);
  }, [mudo]);

  const conectar = useCallback(async () => { const c = await abrirConexion(); rtc.current = c; return c; }, []);
  const reiniciar = useCallback(() => { setId(null); setEstado(null); setError(null); setSeg(0); setMudo(false); inicio.current = null; }, []);
  return { id, setId, estado, setEstado, error, setError, seg, mudo, conectar, limpiar, colgar, alternarMudo, reiniciar };
}

function Panel({ l, titulo, alCerrar }: { l: ReturnType<typeof useLlamada>; titulo: string; alCerrar?: () => void }) {
  if (!l.estado) return null;
  const abierta = ABIERTOS.includes(l.estado);
  return <div className="space-y-2 rounded-xl border border-[#25D366]/40 bg-[#0b1a12] p-3 text-[#f6f3ec]">
    <div className="flex items-center justify-between gap-2">
      <p className="text-sm font-semibold">📞 {titulo}</p>
      <span className="text-xs text-emerald-300">{TEXTO[l.estado]}{l.estado === "conectada" ? ` · ${reloj(l.seg)}` : ""}</span>
    </div>
    {l.error && <p className="text-xs text-red-400" role="alert">{l.error}</p>}
    {abierta
      ? <div className="flex flex-wrap gap-2">
          <button type="button" className={`${boton} bg-red-500 text-white`} onClick={l.colgar}>Colgar</button>
          {l.estado === "conectada" && <button type="button" className={`${boton} border border-white/15 text-zinc-200`} onClick={l.alternarMudo}>{l.mudo ? "Activar micrófono" : "Silenciar"}</button>}
        </div>
      : <button type="button" className="text-xs text-zinc-400 underline" onClick={() => { l.reiniciar(); alCerrar?.(); }}>Cerrar</button>}
  </div>;
}

/** «📞 Llamar» en la conversación de la bandeja. */
export function BotonLlamar({ token, contacto, nombre }: { token: string; contacto: string; nombre: string }) {
  const router = useRouter();
  const l = useLlamada(token);
  const [ocupado, setOcupado] = useState(false);
  const [falla, setFalla] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function llamar() {
    setOcupado(true); setFalla(null); setAviso(null);
    try {
      const c = await l.conectar();
      await c.pc.setLocalDescription(await c.pc.createOffer());
      await esperarIce(c.pc);
      const r = await api<Vista>(token, { body: { accion: "llamar", contacto, sdp: c.pc.localDescription?.sdp } });
      if (!r.ok) { l.limpiar(); setFalla(r.data.message || "No se pudo llamar."); return; }
      l.setId(r.data.id); l.setEstado(r.data.estado);
    } catch {
      l.limpiar(); setFalla("No pude usar el micrófono. Revisa el permiso del navegador.");
    } finally { setOcupado(false); }
  }
  async function permiso() {
    const r = await api<{ ok: boolean }>(token, { body: { accion: "permiso", contacto } });
    setAviso(r.ok ? "Listo: le llegó la solicitud. Cuando acepte, ya puedes llamarle." : r.data.message || "No se pudo enviar.");
  }

  if (l.estado) return <Panel l={l} titulo={nombre} alCerrar={() => router.refresh()} />;
  return <div className="space-y-1">
    <button type="button" onClick={llamar} disabled={ocupado} className={`${boton} bg-[#25D366] text-[#050508]`}>{ocupado ? "Conectando…" : "📞 Llamar"}</button>
    {falla && <div className="space-y-1"><p className="text-xs text-red-400">{falla}</p>
      {/permiso/i.test(falla) && <button type="button" onClick={permiso} className="text-xs text-zinc-300 underline">Pedir permiso de llamada</button>}</div>}
    {aviso && <p className="text-xs text-zinc-400">{aviso}</p>}
  </div>;
}

/** Aviso flotante de llamadas entrantes al número del negocio (en todo el tablero). */
export function LlamadasEntrantes({ token }: { token: string }) {
  const l = useLlamada(token);
  const [entrantes, setEntrantes] = useState<{ id: string; contacto: string; nombre: string | null }[]>([]);
  const [quien, setQuien] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const activa = l.estado !== null;

  useEffect(() => {
    if (activa) return;
    let vivo = true;
    const revisar = async () => {
      if (document.visibilityState !== "visible") return;
      const r = await api<{ entrantes: typeof entrantes }>(token);
      if (vivo && r.ok) setEntrantes(r.data.entrantes ?? []);
    };
    revisar();
    const t = setInterval(revisar, 4000);
    return () => { vivo = false; clearInterval(t); };
  }, [activa, token]);

  async function contestar(e: { id: string; contacto: string; nombre: string | null }) {
    setOcupado(true); setQuien(e.nombre ?? `+${e.contacto}`);
    try {
      const v = await api<Vista>(token, { query: `?id=${e.id}` });
      if (!v.ok || !v.data.sdp || !ABIERTOS.includes(v.data.estado)) { setEntrantes((x) => x.filter((y) => y.id !== e.id)); return; }
      const c = await l.conectar();
      await c.pc.setRemoteDescription({ type: "offer", sdp: v.data.sdp });
      await c.pc.setLocalDescription(await c.pc.createAnswer());
      await esperarIce(c.pc);
      const sdp = c.pc.localDescription?.sdp;
      const pre = await api<Vista>(token, { body: { accion: "preaceptar", id: e.id, sdp } });
      if (!pre.ok) { l.limpiar(); l.setId(e.id); l.setEstado("fallida"); l.setError(pre.data.message || "No se pudo contestar."); return; }
      await esperarConexion(c.pc);
      const ok = await api<Vista>(token, { body: { accion: "aceptar", id: e.id, sdp } });
      l.setId(e.id);
      l.setEstado(ok.ok ? ok.data.estado : "fallida");
      if (!ok.ok) { l.limpiar(); l.setError(ok.data.message || "No se pudo contestar."); }
    } catch {
      l.limpiar(); l.setId(e.id); l.setEstado("fallida"); l.setError("No pude usar el micrófono. Revisa el permiso del navegador.");
    } finally { setOcupado(false); setEntrantes([]); }
  }
  async function rechazar(id: string) {
    setEntrantes((x) => x.filter((y) => y.id !== id));
    await api(token, { body: { accion: "terminar", id } });
  }

  if (!activa && entrantes.length === 0) return null;
  return <div className="fixed bottom-24 right-4 z-50 w-[min(22rem,calc(100vw-2rem))] space-y-2">
    {activa ? <Panel l={l} titulo={quien || "Llamada de WhatsApp"} />
      : entrantes.map((e) => <div key={e.id} className="nt-entra space-y-2 rounded-xl border border-[#25D366]/50 bg-[#0b1a12] p-3 text-[#f6f3ec] shadow-lg">
          <p className="text-sm font-semibold">📞 Te llaman a tu WhatsApp</p>
          <p className="text-sm text-zinc-300">{e.nombre ?? `+${e.contacto}`}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => contestar(e)} disabled={ocupado} className={`${boton} bg-[#25D366] text-[#050508]`}>{ocupado ? "Conectando…" : "Contestar"}</button>
            <button type="button" onClick={() => rechazar(e.id)} disabled={ocupado} className={`${boton} text-zinc-400`}>Rechazar</button>
          </div>
        </div>)}
  </div>;
}

/** Encender o apagar las llamadas en el número del negocio (dueño o encargado). */
export function ActivarLlamadas({ token, activas }: { token: string; activas: boolean }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function cambiar(accion: "activar" | "desactivar") {
    setOcupado(true); setError(null);
    const r = await api(token, { body: { accion } });
    setOcupado(false);
    if (!r.ok) { setError(r.data.message || "No se pudo."); return; }
    router.refresh();
  }
  return <div className="space-y-1">
    {activas
      ? <button type="button" disabled={ocupado} onClick={() => cambiar("desactivar")} className="text-xs text-zinc-500 underline">Apagar llamadas</button>
      : <button type="button" disabled={ocupado} onClick={() => cambiar("activar")} className={`${boton} bg-[#c4a882] text-[#050508]`}>{ocupado ? "Activando…" : "Activar llamadas"}</button>}
    {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
  </div>;
}
