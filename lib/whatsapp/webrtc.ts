/**
 * WebRTC del navegador para las llamadas de WhatsApp (1602 y números de negocios). Solo navegador:
 * micrófono, conexión y salida de audio; el servidor únicamente pasa los SDP a Meta.
 */

/** Micrófono + RTCPeerConnection + salida de audio. */
export async function abrirConexion() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
  stream.getTracks().forEach(t => pc.addTrack(t, stream));
  const audio = new Audio();
  audio.autoplay = true;
  pc.ontrack = e => { audio.srcObject = e.streams[0] ?? new MediaStream([e.track]); audio.play().catch(() => {}); };
  return { pc, stream, audio };
}

/** Meta no recibe candidatos sueltos: se espera a juntar todos (o 3 s) y se manda el SDP completo. */
export function esperarIce(pc: RTCPeerConnection, ms = 3000): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise(resolve => {
    const fin = () => { pc.removeEventListener("icegatheringstatechange", revisar); clearTimeout(t); resolve(); };
    const revisar = () => { if (pc.iceGatheringState === "complete") fin(); };
    const t = setTimeout(fin, ms);
    pc.addEventListener("icegatheringstatechange", revisar);
  });
}

export function esperarConexion(pc: RTCPeerConnection, ms = 8000): Promise<void> {
  if (pc.connectionState === "connected") return Promise.resolve();
  return new Promise(resolve => {
    const fin = () => { pc.removeEventListener("connectionstatechange", revisar); clearTimeout(t); resolve(); };
    const revisar = () => { if (pc.connectionState === "connected" || pc.connectionState === "failed") fin(); };
    const t = setTimeout(fin, ms);
    pc.addEventListener("connectionstatechange", revisar);
  });
}

export function reloj(seg: number): string {
  return `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}`;
}

