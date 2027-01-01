"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import s from "./regalo.module.css";
import Pintura from "./Pintura";
import Candado, { yaDesbloqueado } from "./Candado";

/* ───────────────────────── Lo que se personaliza ───────────────────────── */

const PARA = "Alejandra"; // cómo le dices
const DE = "Tu novio"; // cómo firmas
const SPA = "Concordia Spa";
const DIRECCION = "C. Escorpión 3800, La Calma, 45070 Zapopan, Jal.";
const MAPA = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${SPA}, ${DIRECCION}`)}`;
/** WhatsApp al que llega su elección (solo dígitos, con 52). Vacío = sin botón. */
const WHATSAPP = "";
/** La carta se abre al llegar Año Nuevo (hora del centro de México). */
const ABRE_CARTA = new Date("2027-01-01T00:00:00-06:00").getTime();
/** Cada elemento es un párrafo. El texto real viene de REGALO_CARTA (el repositorio es público). Se escribe letra por letra al abrirse. */
const CARTA_PENDIENTE: string[] = [
  "Aquí va tu carta.",
  "Todavía la estoy escribiendo, así que tendrás que esperar a que empiece el año para leerla.",
];

type Tipo = "masaje" | "facial" | "mini";
type Tratamiento = { id: string; nombre: string; detalle: string; duracion: string; glifo: string; tipo: Tipo };
/** Menú real de Concordia Spa: masajes de 60 min, faciales de 60 min y extras de 30 min. Sin precios a la vista. */
const TRATAMIENTOS: Tratamiento[] = [
  { id: "descontracturante", tipo: "masaje", nombre: "Descontracturante", detalle: "Cuerpo completo, para soltar todos los nudos.", duracion: "60 min", glifo: "❋" },
  { id: "pies-piernas", tipo: "masaje", nombre: "Pies y piernas cansadas", detalle: "Para las piernas que cargan con todo el día.", duracion: "60 min", glifo: "❦" },
  { id: "reflexologia", tipo: "masaje", nombre: "Reflexología podal", detalle: "Los pies como mapa de todo el cuerpo.", duracion: "60 min", glifo: "✺" },
  { id: "quiromasaje", tipo: "masaje", nombre: "Quiromasaje deportivo", detalle: "Más intenso, para músculos que lo piden.", duracion: "60 min", glifo: "✧" },
  { id: "prenatal", tipo: "masaje", nombre: "Prenatal", detalle: "Para futuras mamás, de lado y con almohadas.", duracion: "60 min", glifo: "◍" },
  { id: "drenaje", tipo: "masaje", nombre: "Drenaje linfático", detalle: "Suave y ligero, cuerpo completo.", duracion: "90 min", glifo: "◌" },
  { id: "limpieza", tipo: "facial", nombre: "Limpieza profunda", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "hidratacion", tipo: "facial", nombre: "Hidratación", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "vitamina", tipo: "facial", nombre: "Inducción de vitamina", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "oxigenante", tipo: "facial", nombre: "Oxigenante", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "fotorejuvenecimiento", tipo: "facial", nombre: "Fotorejuvenecimiento", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "ojeras", tipo: "facial", nombre: "Ojeras y bolsas", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "lifting", tipo: "facial", nombre: "Lifting", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "manchas", tipo: "facial", nombre: "Aclaramiento y manchas", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "acne", tipo: "facial", nombre: "Acné", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "cicatrices", tipo: "facial", nombre: "Secuela de acné y cicatrices", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "microdermo", tipo: "facial", nombre: "Microdermoabrasión", detalle: "", duracion: "60 min", glifo: "✿" },
  { id: "espalda", tipo: "mini", nombre: "Masaje de espalda", detalle: "Descontracturante, solo espalda.", duracion: "30 min", glifo: "❋" },
  { id: "pies", tipo: "mini", nombre: "Reflexología podal", detalle: "Media hora de pies consentidos.", duracion: "30 min", glifo: "✺" },
];
const MODOS = [
  { id: "masaje", nombre: "Un masaje" },
  { id: "facial", nombre: "Un facial" },
  { id: "combo", nombre: "Combina" },
] as const;
type Modo = (typeof MODOS)[number]["id"];
const porId = (id: string) => TRATAMIENTOS.find((t) => t.id === id);
function eleccionLista(modo: Modo, sel: string[]) {
  if (modo !== "combo") return sel.length === 1;
  return sel.length === 2 && sel.some((id) => porId(id)?.tipo === "facial");
}
function alternar(modo: Modo, sel: string[], id: string): string[] {
  if (modo !== "combo") return [id];
  if (sel.includes(id)) return sel.filter((x) => x !== id);
  const tipo = porId(id)?.tipo;
  let nueva = tipo === "mini" ? sel.filter((x) => porId(x)?.tipo !== "mini") : sel;
  if (nueva.length >= 2) nueva = nueva.slice(1);
  return [...nueva, id];
}
function nombres(ids: string[]) {
  return ids.map((id) => {
    const t = porId(id);
    return t ? `${t.tipo === "facial" ? "Facial · " : ""}${t.nombre} (${t.duracion})` : id;
  });
}

const HORARIOS = ["Mañana", "Mediodía", "Tarde"] as const;
const MAX_FECHAS = 3;
const GUARDADO = "regalo-spa-v2";

/* ──────────────────────────────── Utilidades ──────────────────────────────── */

type Eleccion = { modo: Modo; tratamientos: string[]; fechas: string[]; horario: string; nota: string; at: number };

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["L", "M", "M", "J", "V", "S", "D"];

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function bonita(isoFecha: string) {
  const [y, m, d] = isoFecha.split("-").map(Number);
  const f = new Date(y, m - 1, d);
  const dia = f.toLocaleDateString("es-MX", { weekday: "long" });
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${d} de ${MESES[m - 1]}`;
}
function leer(): Eleccion | null {
  try {
    const v = localStorage.getItem(GUARDADO);
    return v ? (JSON.parse(v) as Eleccion) : null;
  } catch {
    return null;
  }
}
function guardar(e: Eleccion | null) {
  try {
    if (e) localStorage.setItem(GUARDADO, JSON.stringify(e));
    else localStorage.removeItem(GUARDADO);
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}

function useVisible<T extends HTMLElement>() {
  const [el, setEl] = useState<T | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, [el]);
  return [setEl, visible] as const;
}

/* ──────────────────────────────── Piezas ──────────────────────────────── */

function Petalos({ n = 14 }: { n?: number }) {
  const petalos = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => ({
        left: (i * 37) % 100,
        delay: -((i * 2.3) % 18),
        dur: 14 + ((i * 5) % 10),
        size: 8 + ((i * 7) % 10),
        sway: 20 + ((i * 11) % 40),
      })),
    [n],
  );
  return (
    <div className={s.petalos} aria-hidden>
      {petalos.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            width: p.size,
            height: p.size * 0.8,
            ["--sway" as string]: `${p.sway}px`,
          }}
        />
      ))}
    </div>
  );
}

function Sobre({ onAbrir }: { onAbrir: () => void }) {
  const [abriendo, setAbriendo] = useState(false);
  const abrir = () => {
    if (abriendo) return;
    setAbriendo(true);
    setTimeout(onAbrir, 1900);
  };
  return (
    <div className={`${s.intro} ${abriendo ? s.introSale : ""}`}>
      <div className={s.vapor} aria-hidden>
        <i />
        <i />
        <i />
      </div>
      <p className={s.introArriba}>Feliz Navidad</p>
      <button type="button" onClick={abrir} className={`${s.sobre} ${abriendo ? s.sobreAbre : ""}`} aria-label="Abrir el regalo">
        <span className={s.sobreFondo} />
        <span className={s.tarjeta}>
          <span className={s.tarjetaPara}>Para {PARA}</span>
          <span className={s.tarjetaLinea} />
          <span className={s.tarjetaTxt}>un día solo para ti</span>
        </span>
        <span className={s.sobreFrente} />
        <span className={s.solapa} />
        <span className={s.sello}>
          <span className={s.selloMitad} />
          <span className={`${s.selloMitad} ${s.selloMitadB}`} />
          <span className={s.selloLetra}>✦</span>
        </span>
      </button>
      <p className={`${s.introAbajo} ${abriendo ? s.oculto : ""}`}>toca el sello</p>
    </div>
  );
}

function Digito({ v, etiqueta }: { v: number; etiqueta: string }) {
  const txt = String(v).padStart(2, "0");
  return (
    <div className={s.digito}>
      <span key={txt} className={s.digitoNum}>
        {txt}
      </span>
      <span className={s.digitoEt}>{etiqueta}</span>
    </div>
  );
}

function Escritura({ parrafos }: { parrafos: string[] }) {
  const total = parrafos.join("\n\n");
  const [n, setN] = useState(0);
  useEffect(() => {
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let i = 0;
    let t: ReturnType<typeof setTimeout>;
    if (reducido) {
      t = setTimeout(() => setN(total.length), 0);
      return () => clearTimeout(t);
    }
    const paso = () => {
      i++;
      setN(i);
      if (i < total.length) {
        const c = total[i - 1];
        t = setTimeout(paso, c === "." || c === "\n" ? 320 : c === "," ? 160 : 34);
      }
    };
    t = setTimeout(paso, 600);
    return () => clearTimeout(t);
  }, [total]);
  const visible = total.slice(0, n);
  return (
    <div className={s.cartaTexto}>
      {visible.split("\n\n").map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {n < total.length && <span className={s.pluma} aria-hidden />}
      {n >= total.length && <p className={s.firma}>— {DE}</p>}
    </div>
  );
}

function Carta({ texto }: { texto: string[] }) {
  const [ahora, setAhora] = useState<number | null>(null);
  const [forzar, setForzar] = useState(false);
  const [ref, visible] = useVisible<HTMLElement>();
  useEffect(() => {
    const tic = () => setAhora(Date.now());
    const t0 = setTimeout(() => {
      setForzar(new URLSearchParams(location.search).get("carta") === "ya");
      tic();
    }, 0);
    const t = setInterval(tic, 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, []);
  const falta = ahora === null ? null : Math.max(0, ABRE_CARTA - ahora);
  const abierta = forzar || falta === 0;
  const d = falta ?? 0;
  const dias = Math.floor(d / 86_400_000);
  const horas = Math.floor((d % 86_400_000) / 3_600_000);
  const mins = Math.floor((d % 3_600_000) / 60_000);
  const segs = Math.floor((d % 60_000) / 1000);

  return (
    <section ref={ref} className={`${s.seccion} ${visible ? s.entra : ""}`}>
      <p className={s.kicker}>I · Una carta</p>
      {abierta ? (
        <div className={s.papel}>
          <Escritura parrafos={texto.length ? texto : CARTA_PENDIENTE} />
        </div>
      ) : (
        <div className={s.cartaCerrada}>
          <div className={s.candado} aria-hidden>
            <span className={s.candadoSello}>✦</span>
          </div>
          <h2 className={s.titulo}>Se abre con el Año Nuevo</h2>
          <p className={s.sub}>Algunas cosas se dicen mejor con el año empezando.</p>
          <div className={s.contador} aria-live="off">
            {falta === null ? (
              <span className={s.sub}>…</span>
            ) : (
              <>
                <Digito v={dias} etiqueta="días" />
                <span className={s.dosPuntos}>:</span>
                <Digito v={horas} etiqueta="horas" />
                <span className={s.dosPuntos}>:</span>
                <Digito v={mins} etiqueta="min" />
                <span className={s.dosPuntos}>:</span>
                <Digito v={segs} etiqueta="seg" />
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function TarjetaTratamiento({ t, elegido, onElegir, chica }: { t: Tratamiento; elegido: boolean; onElegir: () => void; chica?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const mover = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${-y * 8}deg`);
    el.style.setProperty("--ry", `${x * 10}deg`);
    el.style.setProperty("--gx", `${(x + 0.5) * 100}%`);
    el.style.setProperty("--gy", `${(y + 0.5) * 100}%`);
  };
  const salir = () => {
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  };
  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={elegido}
      onClick={onElegir}
      onPointerMove={mover}
      onPointerLeave={salir}
      className={`${s.trat} ${chica ? s.tratChica : ""} ${elegido ? s.tratOn : ""}`}
    >
      <span className={s.tratBrillo} aria-hidden />
      <span className={s.tratGlifo} aria-hidden>
        {t.glifo}
      </span>
      <span className={s.tratNombre}>{t.nombre}</span>
      {t.detalle && <span className={s.tratDetalle}>{t.detalle}</span>}
      <span className={s.tratDur}>{t.duracion}</span>
      <span className={s.tratCheck} aria-hidden>
        <svg viewBox="0 0 24 24">
          <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} />
        </svg>
      </span>
    </button>
  );
}

function Calendario({ fechas, onCambiar }: { fechas: string[]; onCambiar: (f: string[]) => void }) {
  const hoy = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const [mes, setMes] = useState(() => new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const limite = new Date(hoy.getFullYear(), hoy.getMonth() + 3, 1);
  const primero = (mes.getDay() + 6) % 7;
  const diasMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celdas: (Date | null)[] = [
    ...Array.from({ length: primero }, () => null),
    ...Array.from({ length: diasMes }, (_, i) => new Date(mes.getFullYear(), mes.getMonth(), i + 1)),
  ];
  const tocar = (d: Date) => {
    const k = iso(d);
    if (fechas.includes(k)) onCambiar(fechas.filter((f) => f !== k));
    else if (fechas.length < MAX_FECHAS) onCambiar([...fechas, k]);
    else onCambiar([...fechas.slice(1), k]);
  };
  const puedeAtras = mes > new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const puedeAdelante = new Date(mes.getFullYear(), mes.getMonth() + 1, 1) < limite;

  return (
    <div className={s.cal}>
      <div className={s.calCab}>
        <button type="button" disabled={!puedeAtras} onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))} aria-label="Mes anterior">
          ‹
        </button>
        <span key={iso(mes)} className={s.calMes}>
          {MESES[mes.getMonth()]} {mes.getFullYear()}
        </span>
        <button type="button" disabled={!puedeAdelante} onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))} aria-label="Mes siguiente">
          ›
        </button>
      </div>
      <div className={s.calGrid}>
        {DIAS.map((d, i) => (
          <span key={i} className={s.calDia}>
            {d}
          </span>
        ))}
        {celdas.map((d, i) => {
          if (!d) return <span key={i} />;
          const k = iso(d);
          const orden = fechas.indexOf(k);
          const pasado = d <= hoy;
          return (
            <button
              key={k}
              type="button"
              disabled={pasado}
              onClick={() => tocar(d)}
              aria-pressed={orden >= 0}
              aria-label={bonita(k)}
              className={`${s.calCelda} ${orden >= 0 ? s.calOn : ""}`}
            >
              {d.getDate()}
              {orden >= 0 && <span className={s.calOrden}>{orden + 1}</span>}
            </button>
          );
        })}
      </div>
      <p className={s.calAyuda}>Elige hasta {MAX_FECHAS} días que te acomoden. Yo reviso cuál está libre.</p>
    </div>
  );
}

function Sellar({ listo, onSellar }: { listo: boolean; onSellar: () => void }) {
  const [presionando, setPresionando] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const empezar = () => {
    if (!listo) return;
    setPresionando(true);
    t.current = setTimeout(() => {
      setPresionando(false);
      onSellar();
    }, 1200);
  };
  const soltar = () => {
    setPresionando(false);
    if (t.current) clearTimeout(t.current);
  };
  return (
    <div className={s.sellarCaja}>
      <button
        type="button"
        disabled={!listo}
        onPointerDown={empezar}
        onPointerUp={soltar}
        onPointerLeave={soltar}
        onPointerCancel={soltar}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSellar();
          }
        }}
        className={`${s.sellar} ${presionando ? s.sellarPresiona : ""}`}
      >
        <svg className={s.sellarAnillo} viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="46" pathLength={1} />
        </svg>
        <span className={s.sellarCera}>✦</span>
      </button>
      <p className={s.sub}>{listo ? "Mantén presionado el sello para confirmar" : "Elige tu tratamiento y al menos un día"}</p>
    </div>
  );
}

function Confeti() {
  const piezas = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        const r = 90 + ((i * 37) % 80);
        return { x: Math.cos(a) * r, y: Math.sin(a) * r - 40, rot: (i * 47) % 360, d: (i % 5) * 0.03 };
      }),
    [],
  );
  return (
    <div className={s.confeti} aria-hidden>
      {piezas.map((p, i) => (
        <span
          key={i}
          style={{ ["--x" as string]: `${p.x}px`, ["--y" as string]: `${p.y}px`, ["--r" as string]: `${p.rot}deg`, animationDelay: `${p.d}s` }}
        />
      ))}
    </div>
  );
}

function Cita({ e, onCambiar }: { e: Eleccion; onCambiar: () => void }) {
  const lista = nombres(e.tratamientos);
  const texto = [
    `Elegí mi regalo de ${SPA} ✦`,
    `Tratamiento: ${lista.join(" + ")}`,
    `Días: ${e.fechas.map(bonita).join(" · ")}`,
    `Horario: ${e.horario}`,
    `Dónde: ${DIRECCION}`,
    e.nota ? `Nota: ${e.nota}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <div className={s.cita}>
      <Confeti />
      <div className={s.citaSello} aria-hidden>
        ✦
      </div>
      <h2 className={s.titulo}>¡Es tuyo!</h2>
      <p className={s.sub}>Ya quedó. Yo me encargo de apartarte el lugar; tú solo llega a consentirte.</p>
      <div className={s.boleto}>
        <span className={s.boletoSpa}>{SPA}</span>
        {lista.map((n) => (
          <span key={n} className={s.boletoTrat}>
            {n}
          </span>
        ))}
        <ul>
          {e.fechas.map((f, i) => (
            <li key={f}>
              <span>{i + 1}</span>
              {bonita(f)}
            </li>
          ))}
        </ul>
        <span className={s.boletoHora}>{e.horario}</span>
        {e.nota && <p className={s.boletoNota}>“{e.nota}”</p>}
        <span className={s.boletoLugar}>📍 {DIRECCION}</span>
        <span className={s.boletoPara}>Válido para {PARA}</span>
      </div>
      <div className={s.citaAcciones}>
        {WHATSAPP && (
          <a className={s.boton} href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer">
            Avisarle por WhatsApp
          </a>
        )}
        <a className={s.boton} href={MAPA} target="_blank" rel="noopener noreferrer">
          Cómo llegar
        </a>
        <button type="button" className={s.botonSuave} onClick={onCambiar}>
          Cambiar mi elección
        </button>
      </div>
    </div>
  );
}

/* ──────────────────────────────── Página ──────────────────────────────── */

export default function Regalo({ carta = [] }: { carta?: string[] }) {
  const [abierto, setAbierto] = useState(false);
  /** null = todavía no se sabe (evita parpadeo); false = falta pasar el control de seguridad. */
  const [llave, setLlave] = useState<boolean | null>(null);
  const [modo, setModo] = useState<Modo>("masaje");
  const [sel, setSel] = useState<string[]>([]);
  const [fechas, setFechas] = useState<string[]>([]);
  const [horario, setHorario] = useState<string>(HORARIOS[0]);
  const [nota, setNota] = useState("");
  const [cita, setCita] = useState<Eleccion | null>(null);
  const yaEligio = useRef(false);
  const [tieso, setTieso] = useState(false);
  const [refT, visT] = useVisible<HTMLElement>();
  const [refF, visF] = useVisible<HTMLElement>();

  useEffect(() => {
    const t = setTimeout(() => {
      setLlave(yaDesbloqueado());
      const previa = leer();
      if (previa) {
        setCita(previa);
        setAbierto(true);
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const sellar = useCallback(() => {
    const e: Eleccion = { modo, tratamientos: sel, fechas: [...fechas].sort(), horario, nota: nota.trim().slice(0, 300), at: Date.now() };
    guardar(e);
    setCita(e);
    // Te avisa por correo lo que eligió (no se guarda en ningún servidor).
    fetch("/api/regalo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tratamientos: nombres(e.tratamientos),
        fechas: e.fechas.map(bonita),
        horario: e.horario,
        nota: e.nota,
        cambio: yaEligio.current,
      }),
      keepalive: true,
    }).catch(() => {});
    requestAnimationFrame(() => document.getElementById("cita")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }, [modo, sel, fechas, horario, nota]);

  const cambiar = () => {
    if (cita) {
      setModo(cita.modo);
      setSel(cita.tratamientos);
      setFechas(cita.fechas);
      setHorario(cita.horario);
      setNota(cita.nota);
    }
    yaEligio.current = true;
    guardar(null);
    setCita(null);
    requestAnimationFrame(() => document.getElementById("elige")?.scrollIntoView({ behavior: "smooth" }));
  };

  return (
    <main className={s.raiz}>
      <div className={s.velas} aria-hidden>
        <i />
        <i />
        <i />
      </div>
      <Petalos />
      {llave === false && <Candado para={PARA} onListo={() => setLlave(true)} />}
      {llave && !abierto && <Sobre onAbrir={() => setAbierto(true)} />}

      {llave && abierto && (
        <div className={s.contenido}>
          <header className={s.hero}>
            <p className={s.kicker}>Feliz Navidad, {PARA}</p>
            <h1 className={s.h1}>
              Un día <em>para ti</em>
            </h1>
            <p className={s.heroSub}>
              Tu regalo es un día en <strong>{SPA}</strong>. Tú eliges qué quieres y cuándo; yo me encargo de todo lo demás.
            </p>
            <span className={s.flechaAbajo} aria-hidden>
              ↓
            </span>
          </header>

          <Carta texto={carta} />

          {cita ? (
            <>
              <section id="cita" className={`${s.seccion} ${s.entra}`}>
                <Cita e={cita} onCambiar={cambiar} />
              </section>
              <section className={`${s.seccion} ${s.entra}`}>
                <p className={s.kicker}>IV · Nosotros</p>
                <Pintura de={DE} />
              </section>
            </>
          ) : (
            <>
              <section id="elige" ref={refT} className={`${s.seccion} ${visT ? s.entra : ""}`}>
                <p className={s.kicker}>II · Tu tratamiento</p>
                <h2 className={s.titulo}>¿Qué se te antoja?</h2>
                <p className={s.sub}>Todo es un regalo: elige lo que más se te antoje.</p>
                <div className={`${s.horarios} ${s.modos}`} role="radiogroup" aria-label="Qué te regalo">
                  <span className={s.horarioPastilla} style={{ transform: `translateX(${MODOS.findIndex((m) => m.id === modo) * 100}%)` }} />
                  {MODOS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={modo === m.id}
                      onClick={() => {
                        setModo(m.id);
                        setSel([]);
                      }}
                      className={modo === m.id ? s.horarioOn : ""}
                    >
                      {m.nombre}
                    </button>
                  ))}
                </div>
                <div key={modo} className={s.modoPanel}>
                  {modo === "masaje" && (
                    <div className={s.tratGrid}>
                      {TRATAMIENTOS.filter((t) => t.tipo === "masaje").map((t) => (
                        <TarjetaTratamiento
                          key={t.id}
                          t={t}
                          elegido={sel.includes(t.id)}
                          onElegir={() => (t.id === "prenatal" ? setTieso(true) : setSel(alternar(modo, sel, t.id)))}
                        />
                      ))}
                    </div>
                  )}
                  {modo !== "masaje" && (
                    <>
                      <p className={s.modoAyuda}>
                        {modo === "facial" ? "Faciales de 60 minutos" : "Elige dos: un facial y otro facial o 30 minutos de masaje"}
                      </p>
                      <div className={`${s.tratGrid} ${s.tratGridChica}`}>
                        {TRATAMIENTOS.filter((t) => t.tipo === "facial").map((t) => (
                          <TarjetaTratamiento key={t.id} chica t={t} elegido={sel.includes(t.id)} onElegir={() => setSel(alternar(modo, sel, t.id))} />
                        ))}
                      </div>
                    </>
                  )}
                  {modo === "combo" && (
                    <>
                      <p className={s.modoAyuda}>O súmale 30 minutos de masaje</p>
                      <div className={s.tratGrid}>
                        {TRATAMIENTOS.filter((t) => t.tipo === "mini").map((t) => (
                          <TarjetaTratamiento key={t.id} t={t} elegido={sel.includes(t.id)} onElegir={() => setSel(alternar(modo, sel, t.id))} />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </section>

              <section ref={refF} className={`${s.seccion} ${visF ? s.entra : ""}`}>
                <p className={s.kicker}>III · Cuándo</p>
                <h2 className={s.titulo}>Elige tus días</h2>
                <Calendario fechas={fechas} onCambiar={setFechas} />
                <div className={s.horarios} role="radiogroup" aria-label="Horario">
                  <span className={s.horarioPastilla} style={{ transform: `translateX(${HORARIOS.indexOf(horario as (typeof HORARIOS)[number]) * 100}%)` }} />
                  {HORARIOS.map((h) => (
                    <button key={h} type="button" role="radio" aria-checked={horario === h} onClick={() => setHorario(h)} className={horario === h ? s.horarioOn : ""}>
                      {h}
                    </button>
                  ))}
                </div>
                <label className={s.nota}>
                  <span>¿Algo que deba saber? (opcional)</span>
                  <textarea value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} rows={3} placeholder="Ej. prefiero aromaterapia de lavanda…" />
                </label>
                <Sellar listo={eleccionLista(modo, sel) && fechas.length > 0} onSellar={sellar} />
              </section>
            </>
          )}

          <footer className={s.pie}>hecho con mucho cariño ✦</footer>
          {tieso && (
            <div className={s.tieso} role="dialog" aria-modal="true" aria-label="¿Prenatal?" onClick={() => setTieso(false)}>
              <div className={s.tiesoCaja} onClick={(e) => e.stopPropagation()}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/regalo/tieso.jpg" alt="Gatito tieso" className={s.tiesoImg} />
                <p className={s.tiesoTxt}>¿¿Prenatal??</p>
                <p className={s.sub}>Ese no, amor.</p>
                <button type="button" className={s.boton} onClick={() => setTieso(false)}>
                  Ok, elijo otro
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
