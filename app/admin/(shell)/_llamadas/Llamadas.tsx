"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../_ui/Button";

/**
 * Llamadas por WhatsApp desde el 1602 en el navegador (WebRTC). El servidor solo pasa los
 * SDP a Meta; el audio va directo entre este navegador y Meta. Meta transcribe (avisa en voz
 * alta al inicio) y la transcripción llega sola a «Llamadas y reuniones» del lead.
 */

type Estado = "marcando" | "timbrando" | "conectada" | "terminada" | "rechazada" | "perdida" | "fallida";
interface Vista { id: string; direccion: "saliente" | "entrante"; estado: Estado; contact_id: string | null; sdp: string | null }

const ABIERTOS: Estado[] = ["marcando", "timbrando", "conectada"];
const TEXTO_ESTADO: Record<Estado, string> = {
  marcando: "Marcando…", timbrando: "Timbrando…", conectada: "En llamada", terminada: "Llamada terminada",
  rechazada: "No contestó (rechazada)", perdida: "No contestó", fallida: "La llamada falló",
};

async function json<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { message?: string } }> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  return { ok: res.ok, data: await res.json().catch(() => ({})) as T & { message?: string } };
}

/** Micrófono + RTCPeerConnection + salida de audio. */
async function abrirConexion() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
  stream.getTracks().forEach(t => pc.addTrack(t, stream));
  const audio = new Audio();
  audio.autoplay = true;
  pc.ontrack = e => { audio.srcObject = e.streams[0] ?? new MediaStream([e.track]); audio.play().catch(() => {}); };
  return { pc, stream, audio };
}

/** Meta no recibe candidatos sueltos: se espera a juntar todos (o 3 s) y se manda el SDP completo. */
function esperarIce(pc: RTCPeerConnection, ms = 3000): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise(resolve => {
    const fin = () => { pc.removeEventListener("icegatheringstatechange", revisar); clearTimeout(t); resolve(); };
    const revisar = () => { if (pc.iceGatheringState === "complete") fin(); };
    const t = setTimeout(fin, ms);
    pc.addEventListener("icegatheringstatechange", revisar);
  });
}

function esperarConexion(pc: RTCPeerConnection, ms = 8000): Promise<void> {
  if (pc.connectionState === "connected") return Promise.resolve();
  return new Promise(resolve => {
    const fin = () => { pc.removeEventListener("connectionstatechange", revisar); clearTimeout(t); resolve(); };
    const revisar = () => { if (pc.connectionState === "connected" || pc.connectionState === "failed") fin(); };
    const t = setTimeout(fin, ms);
    pc.addEventListener("connectionstatechange", revisar);
  });
}

function reloj(seg: number): string {
  return `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}`;
}

/** Estado compartido de una llamada en curso (saliente o entrante). */
function useLlamada() {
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
    r?.stream.getTracks().forEach(t => t.stop());
    r?.pc.close();
    if (r) r.audio.srcObject = null;
  }, []);

  // Sigue el estado en el servidor (webhooks de Meta) y aplica la respuesta SDP de una saliente.
  useEffect(() => {
    if (!id || !estado || !ABIERTOS.includes(estado)) return;
    let vivo = true;
    const t = setInterval(async () => {
      const r = await json<Vista>(`/api/admin/llamadas/${id}`);
      if (!vivo || !r.ok) return;
      const pc = rtc.current?.pc;
      if (r.data.direccion === "saliente" && r.data.sdp && pc && !pc.remoteDescription) {
        await pc.setRemoteDescription({ type: "answer", sdp: r.data.sdp }).catch(() => setError("No se pudo conectar el audio."));
      }
      setEstado(r.data.estado);
      if (!ABIERTOS.includes(r.data.estado)) limpiar();
    }, 1000);
    return () => { vivo = false; clearInterval(t); };
  }, [id, estado, limpiar]);

  useEffect(() => {
    if (estado !== "conectada") return;
    inicio.current ??= Date.now();
    const t = setInterval(() => setSeg(Math.round((Date.now() - (inicio.current ?? Date.now())) / 1000)), 1000);
    return () => clearInterval(t);
  }, [estado]);

  useEffect(() => () => limpiar(), [limpiar]);

  const colgar = useCallback(async () => {
    if (id) {
      const r = await json<Vista>(`/api/admin/llamadas/${id}`, { method: "POST", body: JSON.stringify({ accion: "terminar" }) });
      setEstado(r.ok ? r.data.estado : "terminada");
    }
    limpiar();
  }, [id, limpiar]);

  const alternarMudo = useCallback(() => {
    const nuevo = !mudo;
    rtc.current?.stream.getAudioTracks().forEach(t => { t.enabled = !nuevo; });
    setMudo(nuevo);
  }, [mudo]);

  /** Abre micrófono y conexión, y la deja como la de esta llamada. */
  const conectar = useCallback(async () => {
    const c = await abrirConexion();
    rtc.current = c;
    return c;
  }, []);

  const reiniciar = useCallback(() => { setId(null); setEstado(null); setError(null); setSeg(0); setMudo(false); inicio.current = null; }, []);

  return { id, setId, estado, setEstado, error, setError, seg, mudo, conectar, limpiar, colgar, alternarMudo, reiniciar };
}

function PanelLlamada({ l, titulo, alCerrar }: { l: ReturnType<typeof useLlamada>; titulo: string; alCerrar?: () => void }) {
  if (!l.estado) return null;
  const abierta = ABIERTOS.includes(l.estado);
  return <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <p className="text-sm font-medium text-emerald-900">📞 {titulo}</p>
      <span className="text-xs text-emerald-800">{TEXTO_ESTADO[l.estado]}{l.estado === "conectada" ? ` · ${reloj(l.seg)}` : ""}</span>
    </div>
    {l.error && <p className="text-xs text-red-700">{l.error}</p>}
    {abierta
      ? <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="destructive" onClick={l.colgar}>Colgar</Button>
          {l.estado === "conectada" && <Button size="sm" variant="secondary" onClick={l.alternarMudo}>{l.mudo ? "Activar micrófono" : "Silenciar"}</Button>}
        </div>
      : <div className="flex flex-wrap items-center gap-2">
          {l.estado === "terminada" && <p className="text-xs text-emerald-800">La transcripción llega en ~1 min a «Llamadas y reuniones» y Haiku actualiza el lead.</p>}
          <Button size="sm" variant="ghost" onClick={() => { l.reiniciar(); alCerrar?.(); }}>Cerrar</Button>
        </div>}
  </div>;
}

/** Botón «Llamar por WhatsApp» de la ficha del lead (sale del 1602). */
export function BotonLlamadaWhatsapp({ contactId }: { contactId: string }) {
  const l = useLlamada();
  const [transcribir, setTranscribir] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [falla, setFalla] = useState<string | null>(null);
  const [permiso, setPermiso] = useState<string | null>(null);

  async function llamar() {
    setOcupado(true); setFalla(null); setPermiso(null);
    try {
      const c = await l.conectar();
      await c.pc.setLocalDescription(await c.pc.createOffer());
      await esperarIce(c.pc);
      const r = await json<{ id: string; estado: Estado }>("/api/admin/llamadas", {
        method: "POST", body: JSON.stringify({ contactId, sdp: c.pc.localDescription?.sdp, transcribir }),
      });
      if (!r.ok) { l.limpiar(); setFalla(r.data.message || "No se pudo llamar."); return; }
      l.setId(r.data.id); l.setEstado(r.data.estado);
    } catch {
      l.limpiar();
      setFalla("No pude usar el micrófono. Revisa el permiso del navegador.");
    } finally { setOcupado(false); }
  }

  async function pedirPermiso() {
    const r = await json<{ ok: boolean }>(`/api/admin/leads/${contactId}/permiso-llamada`, { method: "POST" });
    setPermiso(r.ok ? "Listo: le llegó la solicitud. Cuando acepte, ya puedes llamarle." : r.data.message || "No se pudo enviar.");
  }

  if (l.estado) return <PanelLlamada l={l} titulo="Llamada por WhatsApp" />;
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" onClick={llamar} disabled={ocupado}>{ocupado ? "Conectando…" : "🟢 Llamar por WhatsApp"}</Button>
      <label className="flex items-center gap-1 text-xs text-zinc-600">
        <input type="checkbox" checked={transcribir} onChange={e => setTranscribir(e.target.checked)} /> Transcribir
      </label>
    </div>
    {transcribir && <p className="text-[11px] text-zinc-500">Meta avisa al inicio: «El audio de esta llamada se transcribirá…».</p>}
    {falla && <div className="space-y-1">
      <p className="text-xs text-red-700">{falla}</p>
      {/permiso/i.test(falla) && <Button size="sm" variant="secondary" onClick={pedirPermiso}>Pedir permiso de llamada</Button>}
    </div>}
    {permiso && <p className="text-xs text-zinc-600">{permiso}</p>}
  </div>;
}

/** Aviso flotante de llamadas entrantes al 1602, en todo el panel. */
export function LlamadasEntrantes() {
  const l = useLlamada();
  const [entrantes, setEntrantes] = useState<{ id: string; contact_id: string | null; quien: string }[]>([]);
  const [quien, setQuien] = useState("");
  const [contacto, setContacto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const activa = l.estado !== null;

  useEffect(() => {
    if (activa) return;
    let vivo = true;
    const revisar = async () => {
      if (document.visibilityState !== "visible") return;
      const r = await json<{ entrantes: typeof entrantes }>("/api/admin/llamadas");
      if (vivo && r.ok) setEntrantes(r.data.entrantes ?? []);
    };
    revisar();
    const t = setInterval(revisar, 4000);
    return () => { vivo = false; clearInterval(t); };
  }, [activa]);

  async function contestar(e: { id: string; contact_id: string | null; quien: string }) {
    setOcupado(true); setQuien(e.quien); setContacto(e.contact_id);
    try {
      const v = await json<Vista>(`/api/admin/llamadas/${e.id}`);
      if (!v.ok || !v.data.sdp || !ABIERTOS.includes(v.data.estado)) { setEntrantes(x => x.filter(y => y.id !== e.id)); return; }
      const c = await l.conectar();
      await c.pc.setRemoteDescription({ type: "offer", sdp: v.data.sdp });
      await c.pc.setLocalDescription(await c.pc.createAnswer());
      await esperarIce(c.pc);
      const sdp = c.pc.localDescription?.sdp;
      const pre = await json<Vista>(`/api/admin/llamadas/${e.id}`, { method: "POST", body: JSON.stringify({ accion: "preaceptar", sdp }) });
      if (!pre.ok) { l.limpiar(); l.setId(e.id); l.setEstado("fallida"); l.setError(pre.data.message || "No se pudo contestar."); return; }
      await esperarConexion(c.pc);
      const ok = await json<Vista>(`/api/admin/llamadas/${e.id}`, { method: "POST", body: JSON.stringify({ accion: "aceptar", sdp, transcribir: true }) });
      l.setId(e.id);
      l.setEstado(ok.ok ? ok.data.estado : "fallida");
      if (!ok.ok) { l.limpiar(); l.setError(ok.data.message || "No se pudo contestar."); }
    } catch {
      l.limpiar(); l.setId(e.id); l.setEstado("fallida"); l.setError("No pude usar el micrófono. Revisa el permiso del navegador.");
    } finally { setOcupado(false); setEntrantes([]); }
  }

  async function rechazar(id: string) {
    setEntrantes(x => x.filter(y => y.id !== id));
    await json(`/api/admin/llamadas/${id}`, { method: "POST", body: JSON.stringify({ accion: "terminar" }) });
  }

  if (!activa && entrantes.length === 0) return null;
  return <div className="fixed bottom-4 right-4 z-50 w-[min(22rem,calc(100vw-2rem))] space-y-2">
    {activa
      ? <div className="rounded-xl bg-white shadow-lg">
          <PanelLlamada l={l} titulo={quien || "Llamada de WhatsApp"} />
          {contacto && <a href={`/admin/leads/${contacto}`} className="block px-3 pb-2 pt-1 text-xs text-[#8c6a3b] underline">Abrir ficha del lead</a>}
        </div>
      : entrantes.map(e => <div key={e.id} className="rounded-xl border border-emerald-300 bg-white p-3 shadow-lg space-y-2">
          <p className="text-sm font-medium text-zinc-900">📞 Te llaman por WhatsApp</p>
          <p className="text-sm text-zinc-700">{e.quien}</p>
          <p className="text-[11px] text-zinc-500">Al contestar, Meta avisa que se transcribe la llamada.</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => contestar(e)} disabled={ocupado}>{ocupado ? "Conectando…" : "Contestar"}</Button>
            <Button size="sm" variant="ghost" onClick={() => rechazar(e.id)} disabled={ocupado}>Rechazar</Button>
          </div>
        </div>)}
  </div>;
}
