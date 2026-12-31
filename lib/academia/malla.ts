/**
 * Academia · la llamada, del lado del navegador. Cada celular se conecta directo con cada uno de los demás (hasta cuatro) y por ahí
 * van la voz y el video: no pasan por nuestro servidor ni se graban. Aquí no hay React; `cambio` avisa cuando hay algo que pintar.
 */
import { LISTA_PUESTOS, type Puesto } from "./puestos";
import type { Senal } from "./linea-store";

export type Recado = { para: Puesto; s2: string; tipo: "ofrece" | "acepta"; n: number; sdp: string };
export type Conexion = "conectando" | "si" | "no";
/** Lo que se ve y se oye de cada quien. */
export type Par = { p: Puesto; estado: Conexion; voz: MediaStream | null; video: MediaStream | null; mic: boolean; cam: boolean; habla: boolean };
type Hilo = Par & { s: string; pc: RTCPeerConnection; canal: RTCDataChannel; n: number; desde: number; mal: number | null; intentos: number; sono: number };

const SEG = 1_000;
/** Lo que se espera a que conecten antes de volver a intentarlo, y cuántas veces. */
const ESPERA = 14 * SEG, CORTE = 6 * SEG, INTENTOS = 4;
/** Con más gente, cada celular manda más copias de su video: se baja la calidad para que no se trabe. */
const KBPS = (otros: number) => (otros <= 1 ? 600 : otros === 2 ? 350 : 220);

/** Los datos de red se mandan completos: se espera a juntarlos todos, o este rato. */
function juntar(pc: RTCPeerConnection, ms = 2_500): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((ok) => {
    const fin = () => { pc.removeEventListener("icegatheringstatechange", mira); clearTimeout(t); ok(); }, mira = () => { if (pc.iceGatheringState === "complete") fin(); };
    const t = setTimeout(fin, ms); pc.addEventListener("icegatheringstatechange", mira);
  });
}

export class Malla {
  private hilos = new Map<Puesto, Hilo>();
  private gente: { p: Puesto; s: string }[] = [];
  private oidos = new Set<string>();
  /** Cada ofrecimiento lleva su número: si alguien se va y regresa, no se confunde con uno viejo. */
  private serie = 0;
  private pistas: { audio: MediaStreamTrack | null; video: MediaStreamTrack | null } = { audio: null, video: null };
  private yo = { mic: false, cam: false };
  private reloj: ReturnType<typeof setInterval>;
  private oreja: ReturnType<typeof setInterval>;
  private viva = true;
  constructor(private o: { yo: Puesto; ice: RTCIceServer[]; mandar: (x: Recado) => Promise<boolean>; cambio: () => void }) { this.reloj = setInterval(() => this.vigila(), SEG); this.oreja = setInterval(() => this.oido(), 230); }

  get pares(): Par[] { return [...this.hilos.values()]; }
  /** Ya no falta nadie por conectar: se puede preguntar menos seguido. */
  get quieta() { return this.gente.every((g) => { const h = this.hilos.get(g.p); return !!h && h.estado !== "conectando"; }); }

  /** Quién está en la llamada ahorita, según el servidor. De cada dos, ofrece siempre el mismo: así nunca chocan. */
  alinear(gente: { p: Puesto; s: string }[]) {
    if (!this.viva) return;
    let hubo = false; this.gente = gente;
    for (const [p, h] of this.hilos) if (!gente.some((g) => g.p === p && g.s === h.s)) { this.quitar(p); hubo = true; }
    for (const g of gente) if (!this.hilos.has(g.p) && this.ofrezco(g.p)) { void this.ofrecer(g.p, g.s, 0); hubo = true; }
    if (hubo) { this.calidad(); this.o.cambio(); }
  }
  async recibir(x: Senal) {
    const clave = `${x.de}.${x.s}.${x.tipo}.${x.n}`; if (!this.viva || this.oidos.has(clave)) return;
    this.oidos.add(clave);
    const h = this.hilos.get(x.de);
    try {
      if (x.tipo === "acepta") { if (h?.s === x.s && h.n === x.n && h.pc.signalingState === "have-local-offer") await h.pc.setRemoteDescription({ type: "answer", sdp: x.sdp }); return; }
      if (this.ofrezco(x.de)) return;
      const nuevo = this.crear(x.de, x.s, x.n, 0), { pc } = nuevo;
      await pc.setRemoteDescription({ type: "offer", sdp: x.sdp });
      for (const t of pc.getTransceivers()) { t.direction = "sendrecv"; await t.sender.replaceTrack(this.pistas[t.receiver.track.kind as "audio" | "video"]); }
      await pc.setLocalDescription(await pc.createAnswer()); await juntar(pc);
      if (this.hilos.get(x.de) === nuevo) await this.o.mandar({ para: x.de, s2: x.s, tipo: "acepta", n: x.n, sdp: pc.localDescription!.sdp });
      this.calidad();
    } catch { /* No se entendieron: quien ofrece lo vuelve a intentar. */ }
  }
  /** Cambia lo que se manda sin volver a conectar: apagar la cámara la apaga de verdad. */
  pista(clase: "audio" | "video", t: MediaStreamTrack | null) {
    this.pistas[clase] = t;
    for (const h of this.hilos.values()) for (const x of h.pc.getTransceivers()) if (x.receiver.track.kind === clase) void x.sender.replaceTrack(t).catch(() => {});
  }
  /** Les dice a los demás si el micrófono y la cámara están prendidos. */
  decir(x: { mic: boolean; cam: boolean }) { this.yo = x; for (const h of this.hilos.values()) this.contar(h); }
  /** Vuelve a intentar con quien no se pudo. */
  otraVez() { for (const h of [...this.hilos.values()]) if (h.estado === "no") { if (this.ofrezco(h.p)) void this.ofrecer(h.p, h.s, 0); else { h.estado = "conectando"; h.desde = Date.now(); } } this.o.cambio(); }
  cerrar() { this.viva = false; clearInterval(this.reloj); clearInterval(this.oreja); for (const p of [...this.hilos.keys()]) this.quitar(p); }

  private ofrezco(p: Puesto) { return LISTA_PUESTOS.indexOf(this.o.yo) < LISTA_PUESTOS.indexOf(p); }
  private quitar(p: Puesto) { const h = this.hilos.get(p); if (!h) return; this.hilos.delete(p); h.pc.ontrack = h.pc.onconnectionstatechange = h.canal.onmessage = h.canal.onopen = null; h.pc.close(); }
  private crear(p: Puesto, s: string, n: number, intentos: number): Hilo {
    const antes = this.hilos.get(p); this.quitar(p);
    const pc = new RTCPeerConnection({ iceServers: this.o.ice, bundlePolicy: "max-bundle" }), canal = pc.createDataChannel("e", { negotiated: true, id: 0 });
    const h: Hilo = { p, s, pc, canal, n, intentos, desde: Date.now(), mal: null, estado: "conectando", voz: null, video: null, mic: antes?.mic ?? true, cam: antes?.cam ?? false, habla: false, sono: 0 };
    this.hilos.set(p, h);
    pc.ontrack = (e) => { const m = new MediaStream([e.track]); if (e.track.kind === "audio") h.voz = m; else h.video = m; this.o.cambio(); };
    pc.onconnectionstatechange = () => { const c = pc.connectionState; if (c === "connected") { h.estado = "si"; h.mal = null; h.intentos = 0; } else if (c === "disconnected" || c === "failed") h.mal ??= c === "failed" ? 0 : Date.now(); this.o.cambio(); };
    canal.onopen = () => this.contar(h);
    canal.onmessage = (e) => { try { const x = JSON.parse(String(e.data)) as { mic?: unknown; cam?: unknown }; h.mic = x.mic === true; h.cam = x.cam === true; this.o.cambio(); } catch { /* no era nuestro */ } };
    return h;
  }
  private contar(h: Hilo) { if (h.canal.readyState === "open") h.canal.send(JSON.stringify(this.yo)); }
  private async ofrecer(p: Puesto, s: string, intentos: number) {
    const n = ++this.serie, h = this.crear(p, s, n, intentos), { pc } = h;
    try {
      for (const k of ["audio", "video"] as const) await pc.addTransceiver(k, { direction: "sendrecv" }).sender.replaceTrack(this.pistas[k]);
      await pc.setLocalDescription(await pc.createOffer()); await juntar(pc);
      if (this.hilos.get(p) === h && !(await this.o.mandar({ para: p, s2: s, tipo: "ofrece", n, sdp: pc.localDescription!.sdp }))) h.desde = Date.now() - ESPERA + 2 * SEG;
      this.calidad();
    } catch { h.desde = Date.now() - ESPERA + 2 * SEG; }
  }
  /** Quién está hablando. Se queda marcado un momento, para que no parpadee entre palabra y palabra. */
  private oido() {
    let hubo = false; const ahora = Date.now();
    for (const h of this.hilos.values()) {
      let nivel = 0;
      try { for (const r of h.pc.getReceivers()) if (r.track.kind === "audio") nivel = Math.max(nivel, ...r.getSynchronizationSources().map((x) => x.audioLevel ?? 0)); } catch { /* este navegador no lo dice */ }
      if (nivel > 0.02) h.sono = ahora;
      const habla = h.estado === "si" && h.mic && ahora - h.sono < 900; if (habla !== h.habla) { h.habla = habla; hubo = true; }
    }
    if (hubo) this.o.cambio();
  }
  /** A quién hay que volver a llamar porque se cayó o no conectó. */
  private vigila() {
    let hubo = false; const ahora = Date.now();
    for (const h of [...this.hilos.values()]) {
      const cayo = h.mal !== null && ahora - h.mal > CORTE, tarda = h.estado === "conectando" && ahora - h.desde > ESPERA;
      if (h.estado === "no" || (!cayo && !tarda)) continue;
      hubo = true;
      if (this.ofrezco(h.p)) { if (h.intentos >= INTENTOS) { h.estado = "no"; h.mal = null; } else void this.ofrecer(h.p, h.s, h.intentos + 1); }
      // Quien contesta espera a que le vuelvan a ofrecer; si pasa mucho, se da por perdido.
      else if (cayo) { h.estado = "conectando"; h.mal = null; h.desde = ahora; } else if (ahora - h.desde > ESPERA * (INTENTOS + 1)) h.estado = "no";
    }
    if (hubo) this.o.cambio();
  }
  private calidad() {
    const max = KBPS(this.hilos.size) * 1_000;
    for (const h of this.hilos.values()) for (const x of h.pc.getSenders()) if (x.track?.kind === "video") { const q = x.getParameters(); if (!q.encodings?.length || q.encodings[0].maxBitrate === max) continue; q.encodings[0].maxBitrate = max; void x.setParameters(q).catch(() => {}); }
  }
}

// ── Micrófono y cámara ──────────────────────────────────────────────────────
export type Falla = "navegador" | "permiso" | "falta" | "ocupada" | "";
export type Lado = "user" | "environment";
const CLARA: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
const camara = (lado: Lado): MediaTrackConstraints => ({ facingMode: lado, width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 18, max: 24 } });
const porque = (e: unknown): Falla => { const n = e instanceof DOMException ? e.name : ""; return n === "NotAllowedError" || n === "SecurityError" ? "permiso" : n === "NotFoundError" || n === "OverconstrainedError" ? "falta" : "ocupada"; };
export const sirve = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof RTCPeerConnection !== "undefined";
/** Pide el micrófono y, si quiso, la cámara. Si la cámara no se puede, entra con pura voz; si nada se puede, entra a escuchar. */
export async function pedirMedios(conCamara: boolean): Promise<{ audio: MediaStreamTrack | null; video: MediaStreamTrack | null; falla: Falla }> {
  if (!sirve()) return { audio: null, video: null, falla: "navegador" };
  const pide = (c: MediaStreamConstraints) => navigator.mediaDevices.getUserMedia(c);
  try { const m = await pide({ audio: CLARA, video: conCamara ? camara("user") : false }); return { audio: m.getAudioTracks()[0] ?? null, video: m.getVideoTracks()[0] ?? null, falla: "" }; }
  catch (e) {
    let audio: MediaStreamTrack | null = null, falla = porque(e);
    if (conCamara) try { audio = (await pide({ audio: CLARA })).getAudioTracks()[0] ?? null; } catch (e2) { falla = porque(e2); }
    return { audio, video: null, falla };
  }
}
export async function pedirUna(clase: "audio" | "video", lado: Lado = "user"): Promise<{ pista: MediaStreamTrack | null; falla: Falla }> {
  if (!sirve()) return { pista: null, falla: "navegador" };
  try { const m = await navigator.mediaDevices.getUserMedia(clase === "audio" ? { audio: CLARA } : { video: camara(lado) }); return { pista: m.getTracks()[0] ?? null, falla: "" }; } catch (e) { return { pista: null, falla: porque(e) }; }
}
