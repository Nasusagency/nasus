/**
 * La multitud del simulador: personas de pixeles en un canvas, sin librerías. Cada una espera, decide y camina a su grupo;
 * al terminar, la multitud es la gráfica. Solo dibuja cuando algo se mueve y se ve en pantalla.
 */
export interface Figura { hombre: boolean; edad: number; ingresoHogar: number }
/** Grupo 0 = izquierda, 1 = centro, 2 = derecha; -1 = todavía no decide. */
interface Alguien { x: number; y: number; tx: number; ty: number; salto: number; vs: number; fase: number; grupo: number; lugar: number; vel: number; piel: string; pelo: string; ropa: string; largo: boolean }

const PIEL = ["#f1c9a5", "#e0ac7e", "#c98d5e", "#a9703f", "#8a5a34"];
const PELO = ["#1d1713", "#2f2019", "#4a2f1f", "#141414"];
const ROPA = ["#3d4456", "#4b4658", "#3b4f52", "#54493d", "#46505f", "#4f3f4a"];
const COLORES = { una: ["#00f2ff", "#c4a882", "#4a4a5a"], dos: ["#00f2ff", "#4a4a5a", "#c4a882"] } as const;
const ANCHO_FIG = 8, ALTO_FIG = 14;

export class Escenario {
  private ctx: CanvasRenderingContext2D;
  private gente: Alguien[] = [];
  private w = 0; private h = 0; private s = 3; private dpr = 1;
  private cuenta = [0, 0, 0];
  private cuadro = 0; private antes = 0; private visible = true;
  private raton: { x: number; y: number } | null = null;
  private elegida = -1;
  private io: IntersectionObserver; private ro: ResizeObserver;
  private quieto: boolean;
  /** Mientras deciden, quienes esperan se hacen para atrás y dejan el frente a los grupos. */
  private atras = false;
  /** Con dos versiones, el gris es «ninguna» (en medio) y el dorado es la B. */
  private dos = false;
  private chispas: Array<{ x: number; y: number; vx: number; vy: number; v: number; c: string }> = [];

  constructor(private lienzo: HTMLCanvasElement) {
    this.ctx = lienzo.getContext("2d")!;
    this.quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.despertar(); });
    this.io.observe(lienzo);
    this.ro = new ResizeObserver(() => this.medir());
    this.ro.observe(lienzo);
    document.addEventListener("visibilitychange", this.despertar);
  }

  destruir() { cancelAnimationFrame(this.cuadro); this.io.disconnect(); this.ro.disconnect(); document.removeEventListener("visibilitychange", this.despertar); }

  poner(figuras: Figura[], entrando: boolean, dos = false) {
    this.dos = dos;
    this.cuenta = [0, 0, 0]; this.elegida = -1; this.chispas = []; this.atras = !entrando;
    const viejos = this.gente;
    this.gente = figuras.map((f, i) => {
      const r = (k: number) => { const v = Math.sin((i + 1) * 127.1 * k + f.edad * 3.7) * 43758.5453; return v - Math.floor(v); };
      const v = viejos[i];
      return {
        x: v?.x ?? -1, y: v?.y ?? 0, tx: 0, ty: 0, salto: 0, vs: 0, fase: r(5) * 6.28, grupo: -1, lugar: 0, vel: 0.75 + r(6) * 0.5,
        piel: PIEL[Math.floor(r(1) * PIEL.length)], pelo: f.edad >= 60 ? "#b9b9c4" : PELO[Math.floor(r(2) * PELO.length)], ropa: ROPA[Math.floor(r(3) * ROPA.length)], largo: !f.hombre && r(4) > 0.25,
      };
    });
    this.medir();
    if (!viejos.length || this.quieto) for (const a of this.gente) { a.x = entrando && !this.quieto ? a.tx + (a.tx < this.w / 2 ? -this.w * 0.6 : this.w * 0.6) : a.tx; a.y = a.ty; }
    this.despertar();
  }

  private color(grupo: number) { return COLORES[this.dos ? "dos" : "una"][grupo]; }
  private apagado(grupo: number) { return grupo === (this.dos ? 1 : 2); }

  /** Alguien decidió: brinca y camina a su grupo. */
  decidir(i: number, grupo: number) {
    const a = this.gente[i];
    if (!a || a.grupo >= 0) return;
    a.grupo = grupo; a.lugar = this.cuenta[grupo]++; a.vs = this.quieto ? 0 : -1.6;
    if (!this.quieto && !this.apagado(grupo)) for (let k = 0; k < 5; k++) this.chispas.push({ x: a.x, y: a.y - this.s * 12, vx: (Math.random() - 0.5) * 1.6, vy: -Math.random() * 1.8, v: 1, c: this.color(grupo) });
    this.acomodar(a);
    if (this.quieto) { a.x = a.tx; a.y = a.ty; }
    this.despertar();
  }

  mover(x: number, y: number) { this.raton = { x, y }; this.despertar(); }
  salir() { this.raton = null; }
  /** La persona más cercana al dedo o al mouse. */
  en(x: number, y: number): number {
    let mejor = -1, d = (this.s * 11) ** 2;
    this.gente.forEach((a, i) => { const q = (a.x - x) ** 2 + (a.y - this.s * 7 - y) ** 2; if (q < d) { d = q; mejor = i; } });
    return mejor;
  }
  elegir(i: number) { this.elegida = i; const a = this.gente[i]; if (a && !this.quieto) a.vs = -1.8; this.despertar(); }
  /** Dónde poner el globo de texto (arriba de su cabeza, ya en su lugar final). */
  cabeza(i: number): { x: number; y: number } | null { const a = this.gente[i]; return a ? { x: a.tx, y: a.ty - this.s * (ALTO_FIG + 2) } : null; }

  private medir() {
    const r = this.lienzo.getBoundingClientRect();
    if (!r.width || !this.gente.length) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = r.width; this.h = r.height;
    this.lienzo.width = Math.round(r.width * this.dpr); this.lienzo.height = Math.round(r.height * this.dpr);
    // El tamaño más grande con el que caben todos sin encimarse de más.
    this.s = 1.5;
    for (let s = 5; s >= 1.5; s -= 0.5) { const cols = Math.floor((this.w - 16) / (s * 10)); if (Math.ceil(this.gente.length / cols) * s * 8 + s * ALTO_FIG <= this.h * 0.94) { this.s = s; break; } }
    for (const a of this.gente) { const nuevo = a.x === -1; this.acomodar(a); if (nuevo || this.quieto) { a.x = a.tx; a.y = a.ty; } }
    this.despertar();
  }

  private acomodar(a: Alguien) {
    const s = this.s, n = this.gente.length, i = this.gente.indexOf(a);
    if (a.grupo < 0) {
      const paso = s * 10, cols = Math.max(1, Math.floor((this.w - 16) / paso)), filas = Math.ceil(n / cols);
      const fila = Math.floor(i / cols), col = i % cols, enFila = fila === filas - 1 ? n - fila * cols : cols;
      const alto = Math.min(s * 11, (this.h - s * ALTO_FIG - 8) / Math.max(1, filas - 1));
      a.tx = this.w / 2 + (col - (enFila - 1) / 2) * paso + (fila % 2 ? paso * 0.25 : -paso * 0.25) + Math.sin(i * 12.9) * s;
      const libre = Math.max(0, this.h - 10 - (filas - 1) * alto - s * ALTO_FIG);
      a.ty = this.h - 6 - (filas - 1 - fila) * alto - (this.atras ? libre * 0.85 : 0);
      return;
    }
    const zona = this.w / 3, paso = s * 9.5, cols = Math.max(2, Math.floor((zona - 6) / paso - 0.5));
    const filasMax = Math.ceil(n / cols), alto = Math.min(s * 9, (this.h - s * ALTO_FIG - 10) / Math.max(1, filasMax - 1));
    const fila = Math.floor(a.lugar / cols);
    // Filas intercaladas: se ve el color de todos y no solo el de enfrente.
    a.tx = zona * (a.grupo + 0.5) + ((a.lugar % cols) - (cols - 1) / 2 + (fila % 2 ? 0.25 : -0.25)) * paso;
    a.ty = this.h - 6 - fila * alto;
  }

  private despertar = () => { if (!this.cuadro && this.visible && !document.hidden) { this.antes = performance.now(); this.cuadro = requestAnimationFrame(this.pintar); } };

  private pintar = (t: number) => {
    this.cuadro = 0;
    const dt = Math.min(2.5, (t - this.antes) / 16.7); this.antes = t;
    const { ctx, s } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    for (const a of this.gente) {
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
      if (d > 0.5) { const v = Math.min(d, Math.max(0.6, d * 0.07) * a.vel * dt); a.x += (dx / d) * v; a.y += (dy / d) * v; } else { a.x = a.tx; a.y = a.ty; }
      if (a.vs || a.salto) { a.salto += a.vs * dt * s * 0.4; a.vs += 0.16 * dt; if (a.salto >= 0) { a.salto = 0; a.vs = 0; } }
      if (this.raton && !this.quieto && !a.vs && !a.salto && Math.hypot(a.x - this.raton.x, a.y - s * 7 - this.raton.y) < s * 13) a.vs = -0.9;
    }
    // De atrás hacia adelante.
    const orden = this.gente.map((a, i) => [a, i] as const).sort((p, q) => p[0].y - q[0].y);
    for (const [a, i] of orden) this.persona(a, i === this.elegida, t);
    this.chispas = this.chispas.filter((c) => { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 0.07 * dt; c.v -= 0.025 * dt; if (c.v <= 0) return false; ctx.globalAlpha = c.v; ctx.fillStyle = c.c; ctx.fillRect(c.x, c.y, s, s); ctx.globalAlpha = 1; return true; });
    if (!this.quieto && this.visible && !document.hidden) this.cuadro = requestAnimationFrame(this.pintar);
  };

  private persona(a: Alguien, elegida: boolean, t: number) {
    const { ctx, s } = this;
    const anda = Math.hypot(a.tx - a.x, a.ty - a.y) > 1.5;
    const respira = this.quieto || anda ? 0 : Math.sin(t / 520 + a.fase) > 0.55 ? 1 : 0;
    const x0 = a.x - (ANCHO_FIG / 2) * s, y0 = a.y - ALTO_FIG * s + a.salto;
    const p = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x0 + x * s, y0 + y * s, w * s, h * s); };
    const apagada = this.apagado(a.grupo);
    const cuerpo = a.grupo < 0 ? a.ropa : this.color(a.grupo);
    ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.fillRect(a.x - 3 * s, a.y - s * 0.4, 6 * s, s * 0.9);
    ctx.globalAlpha = apagada ? 0.62 : 1;
    // piernas (dos poses al caminar)
    const pierna = anda && !this.quieto && Math.floor(t / 110 + a.fase) % 2 === 0;
    p(2, 11, 1.6, pierna ? 2 : 3, "#20202b"); p(4.4, 11, 1.6, pierna ? 3 : anda ? 2 : 3, "#20202b");
    p(1, 6 + respira * 0.5, 6, 5.4, cuerpo);
    p(0.2, 6.4 + respira * 0.5, 1, 3.4, a.piel); p(6.8, 6.4 + respira * 0.5, 1, 3.4, a.piel);
    p(2, 1 + respira * 0.5, 4, 4.6, a.piel);
    p(1.6, 0 + respira * 0.5, 4.8, 1.8, a.pelo);
    if (a.largo) { p(1.2, 1 + respira * 0.5, 1, 5, a.pelo); p(5.8, 1 + respira * 0.5, 1, 5, a.pelo); }
    p(2.9, 2.8 + respira * 0.5, 0.7, 0.8, "#15151c"); p(4.5, 2.8 + respira * 0.5, 0.7, 0.8, "#15151c");
    ctx.globalAlpha = 1;
    if (elegida) { ctx.fillStyle = "#f6f3ec"; ctx.fillRect(a.x - s, y0 - s * 3.2, s * 2, s); ctx.fillRect(a.x - s * 0.5, y0 - s * 2.2, s, s); }
  }
}
