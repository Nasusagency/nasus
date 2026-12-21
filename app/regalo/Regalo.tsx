"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import s from "./regalo.module.css";

/* ───────────────────────── Lo que se personaliza ───────────────────────── */

const PARA = "mi amor"; // cómo le dices
const DE = "Tu novio"; // cómo firmas
const SPA = "Concordia Spa";
/** WhatsApp al que llega su elección (solo dígitos, con 52). Vacío = sin botón. */
const WHATSAPP = "";
/** La carta se abre al llegar Año Nuevo (hora del centro de México). */
const ABRE_CARTA = new Date("2027-01-01T00:00:00-06:00").getTime();
/** Cada elemento es un párrafo. Se escribe letra por letra al abrirse. */
const CARTA: string[] = [
  "Aquí va tu carta.",
  "Todavía la estoy escribiendo, así que tendrás que esperar a que empiece el año para leerla.",
];

type Tratamiento = { id: string; nombre: string; detalle: string; duracion?: string; glifo: string };
const TRATAMIENTOS: Tratamiento[] = [
  { id: "masaje", nombre: "Masaje relajante", detalle: "Aceites tibios, música suave y una hora entera solo para ti.", duracion: "60 min", glifo: "❋" },
  { id: "facial", nombre: "Facial", detalle: "Limpieza profunda, mascarilla y tu piel feliz.", duracion: "60 min", glifo: "✿" },
  { id: "piedras", nombre: "Piedras calientes", detalle: "Calor que se queda en la espalda y te deja flotando.", duracion: "75 min", glifo: "◐" },
  { id: "sorpresa", nombre: "Sorpréndeme", detalle: "Que lo elija yo y lo descubras ese día.", glifo: "✦" },
];

const HORARIOS = ["Mañana", "Mediodía", "Tarde"] as const;
const MAX_FECHAS = 3;
const GUARDADO = "regalo-spa-v1";

/* ──────────────────────────────── Utilidades ──────────────────────────────── */

type Eleccion = { tratamiento: string; fechas: string[]; horario: string; nota: string; at: number };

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

function Carta() {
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
          <Escritura parrafos={CARTA} />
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

function TarjetaTratamiento({ t, elegido, onElegir }: { t: Tratamiento; elegido: boolean; onElegir: () => void }) {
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
      className={`${s.trat} ${elegido ? s.tratOn : ""}`}
    >
      <span className={s.tratBrillo} aria-hidden />
      <span className={s.tratGlifo} aria-hidden>
        {t.glifo}
      </span>
      <span className={s.tratNombre}>{t.nombre}</span>
      <span className={s.tratDetalle}>{t.detalle}</span>
      {t.duracion && <span className={s.tratDur}>{t.duracion}</span>}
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
  const t = TRATAMIENTOS.find((x) => x.id === e.tratamiento);
  const texto = [
    `Elegí mi regalo de ${SPA} ✦`,
    `Tratamiento: ${t?.nombre ?? e.tratamiento}`,
    `Días: ${e.fechas.map(bonita).join(" · ")}`,
    `Horario: ${e.horario}`,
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
      <h2 className={s.titulo}>¡Es una cita!</h2>
      <p className={s.sub}>Ya quedó guardado. Yo me encargo de apartar el lugar.</p>
      <div className={s.boleto}>
        <span className={s.boletoSpa}>{SPA}</span>
        <span className={s.boletoTrat}>{t?.nombre}</span>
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
        <span className={s.boletoPara}>Válido para {PARA}</span>
      </div>
      <div className={s.citaAcciones}>
        {WHATSAPP && (
          <a className={s.boton} href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer">
            Avisarle por WhatsApp
          </a>
        )}
        <button type="button" className={s.botonSuave} onClick={onCambiar}>
          Cambiar mi elección
        </button>
      </div>
    </div>
  );
}

/* ──────────────────────────────── Página ──────────────────────────────── */

export default function Regalo() {
  const [abierto, setAbierto] = useState(false);
  const [tratamiento, setTratamiento] = useState<string>("");
  const [fechas, setFechas] = useState<string[]>([]);
  const [horario, setHorario] = useState<string>(HORARIOS[0]);
  const [nota, setNota] = useState("");
  const [cita, setCita] = useState<Eleccion | null>(null);
  const [refT, visT] = useVisible<HTMLElement>();
  const [refF, visF] = useVisible<HTMLElement>();

  useEffect(() => {
    const t = setTimeout(() => {
      const previa = leer();
      if (previa) {
        setCita(previa);
        setAbierto(true);
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const sellar = useCallback(() => {
    const e: Eleccion = { tratamiento, fechas: [...fechas].sort(), horario, nota: nota.trim().slice(0, 300), at: Date.now() };
    guardar(e);
    setCita(e);
    requestAnimationFrame(() => document.getElementById("cita")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }, [tratamiento, fechas, horario, nota]);

  const cambiar = () => {
    if (cita) {
      setTratamiento(cita.tratamiento);
      setFechas(cita.fechas);
      setHorario(cita.horario);
      setNota(cita.nota);
    }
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
      {!abierto && <Sobre onAbrir={() => setAbierto(true)} />}

      {abierto && (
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

          <Carta />

          {cita ? (
            <section id="cita" className={`${s.seccion} ${s.entra}`}>
              <Cita e={cita} onCambiar={cambiar} />
            </section>
          ) : (
            <>
              <section id="elige" ref={refT} className={`${s.seccion} ${visT ? s.entra : ""}`}>
                <p className={s.kicker}>II · Tu tratamiento</p>
                <h2 className={s.titulo}>¿Qué se te antoja?</h2>
                <div className={s.tratGrid}>
                  {TRATAMIENTOS.map((t) => (
                    <TarjetaTratamiento key={t.id} t={t} elegido={tratamiento === t.id} onElegir={() => setTratamiento(t.id)} />
                  ))}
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
                <Sellar listo={!!tratamiento && fechas.length > 0} onSellar={sellar} />
              </section>
            </>
          )}

          <footer className={s.pie}>hecho con mucho cariño ✦</footer>
        </div>
      )}
    </main>
  );
}
