/**
 * La multitud del simulador: personas de pixeles en un canvas, sin librerías. Cada una espera, decide y camina a su grupo;
 * al terminar, la multitud es la gráfica. Mientras espera, la gente se cambia de lugar, saluda, hace la ola, se acomoda
 * en una figura o desfila. Solo dibuja cuando algo se mueve y se ve en pantalla.
 */
export interface Figura { hombre: boolean; edad: number; ingresoHogar: number }
/** Grupo 0 = izquierda, 1 = centro, 2 = derecha; -1 = todavía no decide. */
interface Alguien { x: number; y: number; tx: number; ty: number; salto: number; vs: number; fase: number; grupo: number; lugar: number; vel: number; piel: string; pelo: string; ropa: string; largo: boolean;
  /** Su lugar en la fila (se intercambia con otros), cuándo brinca, hasta cuándo saluda y si es parte de la figura. */
  sitio: number; brinca: number; saluda: number; figura: boolean }

/** Figuras que arma la gente, de arriba hacia abajo. Una persona por cada `#`. */
const FORMAS = {
  globo: [".#########.", "##.......##", "#..#.#.#..#", "##.......##", ".#########.", "...##......", "..##......."],
  peso: [".....#.....", "..#######..", ".##..#..##.", ".##..#.....", "..#######..", ".....#..##.", ".##..#..##.", "..#######..", ".....#....."],
  flecha: [".....#.....", "....###....", "...#####...", "..#######..", ".#########.", "....###....", "....###....", "....###...."],
  palomita: ["..........#", ".........##", "........##.", "#......##..", "##....##...", ".##..##....", "..####.....", "...##......"],
} as const;
export type Forma = keyof typeof FORMAS;

const PIEL = ["#f1c9a5", "#e0ac7e", "#c98d5e", "#a9703f", "#8a5a34"];
const PELO = ["#1d1713", "#2f2019", "#4a2f1f", "#141414"];
const ROPA = ["#3d4456", "#4b4658", "#3b4f52", "#54493d", "#46505f", "#4f3f4a"];
const COLORES = { una: ["#00f2ff", "#c4a882", "#4a4a5a"], dos: ["#00f2ff", "#4a4a5a", "#c4a882"] } as const;
const ANCHO_FIG = 8, ALTO_FIG = 14;

const CELDAS = Object.fromEntries(Object.entries(FORMAS).map(([k, filas]) => [k, filas.flatMap((f, y) => [...f].flatMap((c, x) => (c === "#" ? [[x, y] as const] : [])))])) as Record<Forma, Array<readonly [number, number]>>;

export class Escenario {
  private ctx: CanvasRenderingContext2D;
  private gente: Alguien[] = [];
  private w = 0; private h = 0; private s = 3; private sMeta = 3; private dpr = 1;
  private modo: "multitud" | "desfile" | Forma = "multitud";
  private ocio = 0; private alFrente = false;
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
    this.dos = dos; this.modo = "multitud";
    this.cuenta = [0, 0, 0]; this.elegida = -1; this.chispas = []; this.atras = !entrando;
    const viejos = this.gente;
    this.gente = figuras.map((f, i) => {
      const r = (k: number) => { const v = Math.sin((i + 1) * 127.1 * k + f.edad * 3.7) * 43758.5453; return v - Math.floor(v); };
      const v = viejos[i];
      return {
        x: v?.x ?? -1, y: v?.y ?? 0, tx: 0, ty: 0, salto: 0, vs: 0, fase: r(5) * 6.28, grupo: -1, lugar: 0, vel: 0.75 + r(6) * 0.5,
        piel: PIEL[Math.floor(r(1) * PIEL.length)], pelo: f.edad >= 60 ? "#b9b9c4" : PELO[Math.floor(r(2) * PELO.length)], ropa: ROPA[Math.floor(r(3) * ROPA.length)], largo: !f.hombre && r(4) > 0.25,
        sitio: i, brinca: 0, saluda: 0, figura: false,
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

  /** Se acomodan en una figura, desfilan o regresan a ser multitud. */
  acto(modo: "multitud" | "desfile" | Forma) {
    if (this.modo === modo) return;
    this.modo = modo;
    this.medir();
  }
  /** La ola: brincan uno tras otro de un lado al otro. */
  ola(derecha = true) {
    if (this.quieto) return;
    const t = performance.now();
    for (const a of this.gente) a.brinca = t + ((derecha ? a.x : this.w - a.x) / Math.max(1, this.w)) * 520 + Math.random() * 70;
    this.despertar();
  }
  /** Reaccionan a cada letra que escribes. */
  tecla() {
    if (this.quieto || !this.gente.length) return;
    const t = performance.now();
    for (let k = 0; k < 4; k++) { const a = this.gente[Math.floor(Math.random() * this.gente.length)]; if (!a.brinca) a.brinca = t + k * 45; }
    this.despertar();
  }
  /** Fiesta: brincan varias veces y sueltan chispas. */
  fiesta() {
    if (this.quieto) return;
    const t = performance.now();
    for (const a of this.gente) a.brinca = t + Math.random() * 700;
    for (let k = 0; k < 46; k++) this.chispas.push({ x: this.w / 2 + (Math.random() - 0.5) * this.w * 0.7, y: this.h * 0.45, vx: (Math.random() - 0.5) * 4, vy: -1 - Math.random() * 3.4, v: 1.5, c: k % 2 ? "#00f2ff" : "#c4a882" });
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

  /** Lo que ocupan de alto las filas de público delante de una figura. */
  private filasPublico(s: number, forma: readonly string[]) { return Math.ceil((this.gente.length - forma.join("").split("#").length + 1) / Math.max(1, Math.floor((this.w - 8) / (s * 9)))); }
  private publico(s: number, forma: readonly string[]) { return this.filasPublico(s, forma) * s * 6.5 + s * 6; }

  private medir() {
    const r = this.lienzo.getBoundingClientRect();
    if (!r.width || !this.gente.length) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = r.width; this.h = r.height;
    this.lienzo.width = Math.round(r.width * this.dpr); this.lienzo.height = Math.round(r.height * this.dpr);
    // El tamaño más grande con el que caben todos sin encimarse de más.
    let s = 1.5;
    const forma = this.modo !== "multitud" && this.modo !== "desfile" ? FORMAS[this.modo] : null;
    // En pantallas angostas los demás van al frente, como público; en anchas, a los lados.
    this.alFrente = !!forma && this.w < 700 && this.h > 210;
    if (forma) { for (s = 4; s > 1.1; s -= 0.1) if (forma[0].length * 9 * s <= this.w * (this.alFrente ? 0.86 : 0.62) && (forma.length * 8.5 + ALTO_FIG - 8) * s + (this.alFrente ? this.publico(s, forma) : 0) <= this.h * 0.97) break; }
    else if (this.modo === "desfile") s = Math.max(1.5, Math.min(3.2, this.h / 34));
    else for (let k = 5; k >= 1.5; k -= 0.5) { const cols = Math.floor((this.w - 16) / (k * 10)); if (Math.ceil(this.gente.length / cols) * k * 8 + k * ALTO_FIG <= this.h * 0.94) { s = k; break; } }
    this.sMeta = s;
    const nuevos = this.gente.some((a) => a.x === -1);
    if (nuevos || this.quieto) this.s = s;
    for (const a of this.gente) { const nuevo = a.x === -1; this.acomodar(a); if (nuevo || this.quieto) { a.x = a.tx; a.y = a.ty; } }
    // Cambiar el tamaño del lienzo lo borra: se vuelve a pintar en el mismo cuadro para que no parpadee.
    if (this.visible && !document.hidden) { cancelAnimationFrame(this.cuadro); this.pintar(performance.now()); }
  }

  private acomodar(a: Alguien) {
    const s = this.sMeta, n = this.gente.length, i = a.sitio;
    a.figura = false;
    if (this.modo === "desfile") {
      const filas = Math.max(1, Math.min(6, Math.floor((this.h - s * ALTO_FIG - 6) / (s * 8)) + 1));
      a.ty = this.h - 5 - (i % filas) * s * 8;
      if (this.quieto) a.tx = ((i + 0.5) / n) * this.w;
      return;
    }
    if (this.modo !== "multitud") {
      const forma = FORMAS[this.modo], celdas = CELDAS[this.modo], paso = s * 9, alto = s * 8.5, ancho = forma[0].length * paso;
      if (i < celdas.length) {
        const [col, fila] = celdas[i];
        a.figura = true;
        a.tx = this.w / 2 + (col - (forma[0].length - 1) / 2) * paso;
        a.ty = this.h - 6 - (forma.length - 1 - fila) * alto - (this.alFrente ? this.publico(s, forma) : 0);
        return;
      }
      if (this.alFrente) {
        const cols = Math.max(1, Math.floor((this.w - 8) / paso)), k = i - celdas.length, fila = Math.floor(k / cols), filas = this.filasPublico(s, forma);
        const enFila = fila === filas - 1 ? n - celdas.length - fila * cols : cols;
        a.tx = this.w / 2 + ((k % cols) - (enFila - 1) / 2) * paso + (fila % 2 ? paso * 0.25 : -paso * 0.25);
        a.ty = this.h - 5 - (filas - 1 - fila) * s * 6.5;
        return;
      }
      // Los demás hacen valla a los lados.
      const k = i - celdas.length, lado = k % 2 ? 1 : -1, libre = Math.max(paso, (this.w - ancho) / 2 - s * 4), cols = Math.max(1, Math.floor(libre / paso)), q = Math.floor(k / 2), fila = Math.floor(q / cols);
      const filas = Math.ceil((n - celdas.length) / 2 / cols), sube = Math.min(alto, (this.h - s * ALTO_FIG - 8) / Math.max(1, filas - 1));
      a.tx = this.w / 2 + lado * (this.w / 2 - s * 5 - (q % cols) * paso - (fila % 2 ? paso * 0.3 : 0));
      a.ty = this.h - 5 - fila * sube;
      return;
    }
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
    this.s = Math.abs(this.sMeta - this.s) < 0.02 ? this.sMeta : this.s + (this.sMeta - this.s) * Math.min(1, 0.12 * dt);
    const { ctx, s } = this, desfila = this.modo === "desfile" && !this.quieto;
    // Ociosos: cada tanto dos se cambian de lugar y alguien saluda.
    if (!this.quieto && !this.atras && this.modo !== "desfile" && t > this.ocio && this.gente.length > 1) {
      this.ocio = t + 380 + Math.random() * 420;
      const libres = this.gente.filter((a) => a.grupo < 0 && !a.brinca);
      const a = libres[Math.floor(Math.random() * libres.length)], b = libres[Math.floor(Math.random() * libres.length)], c = libres[Math.floor(Math.random() * libres.length)];
      if (a && b && a !== b) { [a.sitio, b.sitio] = [b.sitio, a.sitio]; this.acomodar(a); this.acomodar(b); }
      if (c) c.saluda = t + 1300;
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    // Casi sin espacio (pantalla muy chica): mejor nadie que puros pies.
    if (this.h < 40) return;
    for (const a of this.gente) {
      if (desfila) { a.x += 0.62 * a.vel * dt * (s / 2); if (a.x > this.w + s * 8) a.x = -s * 8; a.tx = a.x; }
      if (a.brinca && t >= a.brinca) { a.brinca = 0; if (!a.vs && !a.salto) { a.vs = -1.7; a.saluda = t + 420; } }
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
    const anda = (this.modo === "desfile" && !this.quieto) || Math.hypot(a.tx - a.x, a.ty - a.y) > 1.5;
    const respira = this.quieto || anda ? 0 : Math.sin(t / 520 + a.fase) > 0.55 ? 1 : 0;
    const x0 = a.x - (ANCHO_FIG / 2) * s, y0 = a.y - ALTO_FIG * s + a.salto;
    const p = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x0 + x * s, y0 + y * s, w * s, h * s); };
    const apagada = this.apagado(a.grupo);
    const cuerpo = a.figura ? (a.sitio % 5 ? "#00f2ff" : "#7df8ff") : a.grupo < 0 ? a.ropa : this.color(a.grupo);
    const arriba = a.saluda > t, agita = arriba && Math.floor(t / 130) % 2 === 0 ? 0.6 : 0;
    // Ojos hacia donde caminan o hacia el mouse.
    const mira = this.modo === "desfile" ? 0.5 : anda ? Math.sign(a.tx - a.x) * 0.5 : this.raton ? Math.max(-0.5, Math.min(0.5, (this.raton.x - a.x) / 160)) : 0;
    ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.fillRect(a.x - 3 * s, a.y - s * 0.4, 6 * s, s * 0.9);
    ctx.globalAlpha = apagada ? 0.62 : 1;
    // piernas (dos poses al caminar)
    const pierna = anda && !this.quieto && Math.floor(t / 110 + a.fase) % 2 === 0;
    p(2, 11, 1.6, pierna ? 2 : 3, "#20202b"); p(4.4, 11, 1.6, pierna ? 3 : anda ? 2 : 3, "#20202b");
    p(1, 6 + respira * 0.5, 6, 5.4, cuerpo);
    p(0.2 - agita * 0.5, arriba && !a.salto ? 6.4 : arriba ? 3.6 : 6.4 + respira * 0.5, 1, 3.4, a.piel);
    p(6.8 + agita, arriba ? 3.4 : 6.4 + respira * 0.5, 1, 3.4, a.piel);
    p(2, 1 + respira * 0.5, 4, 4.6, a.piel);
    p(1.6, 0 + respira * 0.5, 4.8, 1.8, a.pelo);
    if (a.largo) { p(1.2, 1 + respira * 0.5, 1, 5, a.pelo); p(5.8, 1 + respira * 0.5, 1, 5, a.pelo); }
    p(2.9 + mira, 2.8 + respira * 0.5, 0.7, 0.8, "#15151c"); p(4.5 + mira, 2.8 + respira * 0.5, 0.7, 0.8, "#15151c");
    ctx.globalAlpha = 1;
    if (elegida) { ctx.fillStyle = "#f6f3ec"; ctx.fillRect(a.x - s, y0 - s * 3.2, s * 2, s); ctx.fillRect(a.x - s * 0.5, y0 - s * 2.2, s, s); }
  }
}
