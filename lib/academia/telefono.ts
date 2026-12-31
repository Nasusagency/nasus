/**
 * Academia · el teléfono de cada quien, del lado del navegador: pregunta si alguien le marca, entra y sale de las llamadas, prende y
 * apaga micrófono y cámara, y regresa sola a la llamada si se recargó la página. No sabe de React: `foto` es lo que se pinta.
 */
import type { Puesto } from "./futbol";
import type { Motivo } from "./linea";
import type { RespuestaLinea } from "./linea-store";
import { Malla, pedirMedios, pedirUna, type Falla, type Lado, type Par, type Recado } from "./malla";

export type Foto = {
  v: RespuestaLinea | null; llego: number;
  /** En una llamada desde este celular. */
  activa: boolean; pares: Par[];
  mic: boolean; cam: MediaStream | null; lado: Lado;
  grande: boolean; ocupado: boolean;
  /** El navegador no dejó sonar a los demás hasta que se toque algo. */
  mudo: boolean;
};
const VACIA: Foto = { v: null, llego: 0, activa: false, pares: [], mic: false, cam: null, lado: "user", grande: false, ocupado: false, mudo: false };
const FALLA: Record<Exclude<Falla, "">, string> = {
  navegador: "Este navegador no deja usar micrófono ni cámara. Abre la página en Chrome o Safari.",
  permiso: "No hay permiso para usarlo. Dale permiso en los ajustes del navegador y vuelve a tocar el botón.",
  falta: "Este aparato no tiene micrófono o cámara que se pueda usar. De todos modos oyes y ves a los demás.",
  ocupada: "No se pudo prender. Revisa que no lo esté usando otra aplicación.",
};
const QUEDO: Record<Motivo, (n: string) => string> = { no: (n) => `${n} no puede ahorita.`, sola: (n) => `${n} no contestó. Le va a aparecer que le marcaste.`, ocupado: (n) => `${n} está en otra llamada.` };
const ABC = "abcdefghijklmnopqrstuvwxyz0123456789", sesion = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => ABC[n % 36]).join("");
/** Si el servidor no supo de este celular en este rato, se durmió la pantalla o se fue la señal: vale la pena regresar. */
const DORMIDO = 15_000;

export class Telefono {
  private nombre: (p: Puesto) => string = (p) => p;
  private avisa: (x: string) => void = () => {};
  private f = VACIA;
  private oyen = new Set<() => void>();
  private yo: Puesto | null = null;
  private malla: Malla | null = null;
  private audio: MediaStreamTrack | null = null;
  private video: MediaStreamTrack | null = null;
  private s = "";
  private id = "";
  private visto = 0;
  private ultimo = 0;
  private dicho = 0;
  /** Lo que contesta una acción manda: una consulta que salió antes ya no cuenta. */
  private turno = 0;
  /** Cambia al colgar: si todavía estaba entrando, ya no entra. */
  private intento = 0;
  private leyendo = false;
  private ronda = 0;
  private reloj: ReturnType<typeof setTimeout> | undefined;
  private url: string;
  private marca: string;
  constructor(codigo: string) { this.url = `/api/academia/semana/${codigo}/llamada`; this.marca = `nasus_llamada_${codigo}`; }

  /** Lo pone la pantalla: cómo se llama cada quien y dónde se avisa. */
  presenta(nombre: (p: Puesto) => string, avisa: (x: string) => void) { this.nombre = nombre; this.avisa = avisa; }
  oye = (f: () => void) => { this.oyen.add(f); return () => { this.oyen.delete(f); }; };
  foto = () => this.f;
  private pinta(x: Partial<Foto>) { this.f = { ...this.f, ...x }; for (const f of this.oyen) f(); }

  empieza(yo: Puesto) { if (this.yo === yo) return; this.yo = yo; this.s = sesion(); document.addEventListener("visibilitychange", this.despierta); void this.vuelta(); }
  para() { document.removeEventListener("visibilitychange", this.despierta); if (this.malla) this.colgar(); this.yo = null; this.ronda++; clearTimeout(this.reloj); }

  marcar = (a: Puesto[], cam: boolean) => this.entrar({ a: "marcar", con: a }, cam);
  contestar = (cam: boolean) => { const e = this.f.v?.entra; return e ? this.entrar({ a: "contestar", id: e.id }, cam) : Promise.resolve(false); };
  /** La llamada está en otro celular de la misma persona: se pasa a este. */
  traer = () => { const x = this.f.v?.llamada; return x ? this.entrar({ a: "contestar", id: x.id }, false) : Promise.resolve(false); };
  verse = (junta: string, cam: boolean) => this.entrar({ a: "verse", junta }, cam);
  noContesto = () => { const e = this.f.v?.entra; if (e) void this.hacer({ a: "no", id: e.id }); };
  enterado = () => void this.hacer({ a: "vistas" });
  colgar = () => { this.intento++; const habia = !!this.malla; this.suelta(); if (habia) void this.hacer({ a: "colgar" }); };
  agrandar = (grande: boolean) => this.pinta({ grande });
  callado = (mudo: boolean) => { if (mudo !== this.f.mudo) this.pinta({ mudo }); };
  otraVez = () => { this.malla?.otraVez(); void this.vuelta(); };

  microfono = async () => {
    if (this.audio) { this.audio.enabled = !this.f.mic; this.pinta({ mic: !this.f.mic }); this.dice(); return; }
    const { pista, falla } = await pedirUna("audio");
    if (!pista || !this.malla) { pista?.stop(); if (falla) this.avisa(FALLA[falla]); return; }
    this.pon("audio", pista);
  };
  camara = async () => {
    if (this.video) { this.pon("video", null); return; }
    const { pista, falla } = await pedirUna("video", this.f.lado);
    if (!pista || !this.malla) { pista?.stop(); if (falla) this.avisa(FALLA[falla]); return; }
    this.pon("video", pista);
  };
  voltear = async () => {
    const antes = this.f.lado, lado: Lado = antes === "user" ? "environment" : "user";
    // Muchos celulares no abren la otra cámara mientras la primera sigue prendida.
    this.video?.stop(); let r = await pedirUna("video", lado), ya = lado; if (!r.pista) { r = await pedirUna("video", antes); ya = antes; }
    if (!this.malla) { r.pista?.stop(); return; }
    this.pinta({ lado: ya }); this.pon("video", r.pista);
  };

  private pon(clase: "audio" | "video", t: MediaStreamTrack | null) {
    const antes = this[clase]; if (antes && antes !== t) { antes.onended = null; antes.stop(); }
    this[clase] = t; this.malla?.pista(clase, t);
    // Se desconectó o lo tomó otra aplicación: que los demás no se queden viendo una imagen congelada.
    if (t) t.onended = () => { if (this[clase] === t) this.pon(clase, null); };
    this.pinta(clase === "audio" ? { mic: !!t } : { cam: t ? new MediaStream([t]) : null }); this.dice();
  }
  private dice() { this.malla?.decir({ mic: this.f.mic, cam: !!this.video }); }
  private suelta() {
    this.malla?.cerrar(); this.malla = null; this.id = "";
    for (const t of [this.audio, this.video]) if (t) { t.onended = null; t.stop(); }
    this.audio = this.video = null; this.guarda(null);
    this.pinta({ activa: false, pares: [], mic: false, cam: null, lado: "user", grande: false, ocupado: false, mudo: false, v: this.f.v && { ...this.f.v, llamada: null } });
  }
  /** En esta pestaña: si se recarga la página a media llamada, regresa sola. */
  private guarda(x: { id: string; cam: boolean } | null) { try { if (x) sessionStorage.setItem(this.marca, JSON.stringify(x)); else sessionStorage.removeItem(this.marca); } catch { /* sin permiso para guardar: no pasa nada */ } }
  private guardada(): { id: string; cam: boolean } | null { try { return JSON.parse(sessionStorage.getItem(this.marca) ?? "null") as { id: string; cam: boolean } | null; } catch { return null; } }

  private async entrar(b: Record<string, unknown>, conCamara: boolean): Promise<boolean> {
    const yo = this.yo; if (!yo || this.f.ocupado) return false;
    const n = ++this.intento, nueva = !this.malla; let falla: Falla = "";
    this.pinta({ ocupado: true });
    if (nueva) {
      // El permiso se pide luego luego, dentro del toque: en iPhone, si no, ni pregunta.
      const m = await pedirMedios(conCamara); falla = m.falla;
      if (n !== this.intento) { m.audio?.stop(); m.video?.stop(); return false; }
      this.s = sesion(); this.visto = 0; this.audio = m.audio; this.video = m.video;
    }
    const r = await this.manda(b);
    // Colgó mientras entraba.
    if (n !== this.intento) { if (r && "enLinea" in r) void this.hacer({ a: "colgar" }); return false; }
    this.pinta({ ocupado: false });
    if (!r || !("enLinea" in r) || !r.llamada?.aqui) { if (nueva) this.suelta(); if (r && "enLinea" in r) { if (r.quedo) this.dicho = r.quedo.hora; this.recibe(r); } this.avisa(r?.error ?? "No se pudo llamar. Revisa tu internet."); return false; }
    if (nueva) {
      this.malla = new Malla({ yo, ice: r.ice ?? [], mandar: (x) => this.recado(x), cambio: () => this.pares() });
      this.pinta({ activa: true, grande: b.a !== "verse" && !matchMedia("(min-width: 1024px)").matches });
      this.pon("audio", this.audio); this.pon("video", this.video);
    }
    this.ultimo = Date.now(); this.recibe(r); void this.vuelta();
    if (falla) this.avisa(this.audio ? "Entraste con pura voz: la cámara no se pudo prender." : FALLA[falla]);
    return true;
  }
  private pares() { this.pinta({ pares: (this.malla?.pares ?? []).map(({ p, estado, voz, video, mic, cam, habla }) => ({ p, estado, voz, video, mic, cam, habla })) }); }

  private async manda(b: Record<string, unknown>): Promise<RespuestaLinea | { error: string } | null> {
    this.turno++;
    try { const r = await fetch(this.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...b, s: this.s }), signal: AbortSignal.timeout(12_000), keepalive: b.a === "colgar" || b.a === "fuera" }); return await r.json() as RespuestaLinea | { error: string }; }
    catch { return null; }
  }
  private async hacer(b: Record<string, unknown>) { const r = await this.manda(b); if (r && "enLinea" in r) this.recibe(r); }
  private async recado(x: Recado): Promise<boolean> {
    try { return (await fetch(this.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ a: "senal", s: this.s, ...x }), signal: AbortSignal.timeout(12_000) })).ok; } catch { return false; }
  }

  /** Al irse a otra cosa o apagar la pantalla, el servidor se entera luego luego: desde ahí se le busca por fuera. */
  private despierta = () => { if (document.visibilityState === "visible") void this.vuelta(); else void this.manda({ a: "fuera" }); };
  private async vuelta() {
    clearTimeout(this.reloj); const n = ++this.ronda; await this.mira();
    if (n === this.ronda && this.yo) this.reloj = setTimeout(() => void this.vuelta(), this.cada());
  }
  private cada() { const v = this.f.v; return this.malla ? (this.malla.quieta && !v?.llamada?.timbra.length ? 4_000 : 1_200) : v?.entra ? 2_000 : document.visibilityState === "visible" ? 4_000 : 15_000; }
  private async mira() {
    if (this.leyendo || !this.yo) return;
    this.leyendo = true; const n = this.turno;
    try { const r = await fetch(`${this.url}?s=${this.s}&v=${this.visto}${document.visibilityState === "visible" ? "" : "&o=1"}`, { cache: "no-store", signal: AbortSignal.timeout(8_000) }); if (r.ok) { const v = await r.json() as RespuestaLinea; if (n === this.turno) this.recibe(v); } }
    catch { /* sin señal: se vuelve a preguntar */ } finally { this.leyendo = false; }
  }
  private recibe(v: RespuestaLinea) {
    const m = this.malla, antes = this.ultimo;
    this.pinta({ v, llego: Date.now() });
    if (v.quedo && v.quedo.hora !== this.dicho) { this.dicho = v.quedo.hora; if (m) this.avisa(QUEDO[v.quedo.como](this.nombre(v.quedo.a))); }
    if (!m) {
      const g = this.f.ocupado ? null : this.guardada(); if (!g) return;
      if (v.llamada && !v.llamada.aqui && v.llamada.id === g.id) void this.entrar({ a: "contestar", id: g.id }, g.cam === true); else this.guarda(null);
      return;
    }
    if (v.llamada?.aqui) {
      this.ultimo = Date.now(); this.id = v.llamada.id; this.guarda({ id: this.id, cam: !!this.video });
      m.alinear(v.llamada.gente);
      for (const x of v.senales) { this.visto = Math.max(this.visto, x.id); void m.recibir(x); }
    } else if (v.llamada) { this.suelta(); this.avisa("La llamada sigue en tu otro dispositivo."); }
    else if (Date.now() - antes > DORMIDO) { const { id } = this, cam = !!this.video; this.suelta(); void this.entrar({ a: "contestar", id }, cam); }
    else { this.suelta(); if (!v.quedo) this.avisa("Terminó la llamada."); }
  }
}
