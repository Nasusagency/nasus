"use client";

import { useEffect, useRef, useState } from "react";
import s from "./regalo.module.css";

/*
 * Control de seguridad antes del regalo: «¿de verdad eres tú?».
 * Las respuestas no están escritas aquí: solo su huella SHA-256 (normalizada), así no se leen en el código.
 * Para generarlas: node scripts/regalo-huella.mjs "texto".
 * Un arreglo vacío acepta cualquier respuesta (solo mientras se llenan).
 */
const HUELLAS = {
  /** Día del mes del aniversario (ej. "14"). */
  dia: ["20c65794785c09eca5bc994185881d373dc5f9d071ce13ab6a997f396c39423b"],
  /** Cada palabra del nombre completo: tienen que estar todas (en cualquier orden). */
  nombre: [
    "b960b6f4999af2e2fc3c06ffb0339540c73e44dd5c9eb68c3d9d6bc194416410",
    "8d913d3d86a3c22f36b07cb99ea06bda54256aadb6fbc32f4410d1aea1a48d17",
    "517402efc50c0f741262601c7d95164fb18a9349d2a9243c94bcec8b45ad0b92",
    "9839d0e13a425fd422fb6bc1d61940d5f09629cf3b4e100337ea0aba28d16165",
  ],
  /** Cualquiera de estos nombres del equipo cuenta (ej. "chivas", "guadalajara"). */
  equipo: [
    "0630af64135971ab9b9c40ef36cce9158f6a523f87f2989907b6202b252a646d",
    "728818db8c075c4c3992788856443d6178c93d18329c3066f70122d42b9025f7",
    "b20ebd761f739e6e44f726b892983dd91320246dd26b59b413f5b6154d7bedc9",
  ],
};

const SAL = "regalo-v1|";
const LLAVE = "regalo-llave-v1";
const SEGUNDOS = 12;

export function normalizar(t: string) {
  return t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function huella(t: string) {
  const datos = new TextEncoder().encode(SAL + t);
  const h = await crypto.subtle.digest("SHA-256", datos);
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function revisa(campo: keyof typeof HUELLAS, valor: string): Promise<boolean> {
  const v = normalizar(valor);
  if (!v) return false;
  const lista = HUELLAS[campo];
  if (lista.length === 0) return true;
  if (campo === "dia") return lista.includes(await huella(String(Number(v.replace(/\D/g, "")) || v)));
  if (campo === "nombre") {
    const mias = new Set(await Promise.all(v.split(" ").map(huella)));
    return lista.every((h) => mias.has(h));
  }
  const candidatos = await Promise.all([v, ...v.split(" ")].map(huella));
  return candidatos.some((h) => lista.includes(h));
}

export function yaDesbloqueado() {
  try {
    return localStorage.getItem(LLAVE) === "1";
  } catch {
    return false;
  }
}

type Paso = "intro" | "dia" | "nombre" | "equipo" | "curp" | "mate" | "listo";
type Op = "+" | "−" | "×";
type Cuenta = { a: number; b: number; op: Op; r: number };

const PREGUNTAS: Record<"dia" | "nombre" | "equipo", { titulo: string; ayuda: string; placeholder: string; modo: "numeric" | "text" }> = {
  dia: { titulo: "¿Qué día del mes es nuestro aniversario?", ayuda: "Solo el número. Una impostora no lo sabría.", placeholder: "Día", modo: "numeric" },
  nombre: { titulo: "Nombre completo de tu novio", ayuda: "Completo. Con apellidos. Sin apodos.", placeholder: "Nombre y apellidos", modo: "text" },
  equipo: { titulo: "Equipo de fútbol mexicano favorito de tu novio", ayuda: "Piénsalo bien…", placeholder: "Equipo", modo: "text" },
};

const MAL = [
  "Mmm… eso diría una impostora.",
  "Incorrecto. Esto queda registrado. 🕵️",
  "¿Segura que eres tú?",
  "Alejandra lo sabría. Inténtalo otra vez.",
];

const MAL_CUENTA = ["Sospechoso. Otra.", "Ni modo, va otra.", "¿Abriste la calculadora? 👀 Otra."];

function azar(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1));
}
function nuevaCuenta(op: Op): Cuenta {
  if (op === "+") {
    const a = azar(28, 89);
    const b = azar(17, 79);
    return { a, b, op, r: a + b };
  }
  if (op === "−") {
    const a = azar(61, 148);
    const b = azar(18, a - 9);
    return { a, b, op, r: a - b };
  }
  const a = azar(6, 9);
  const b = azar(12, 19);
  return { a, b, op, r: a * b };
}
const OPS: Op[] = ["+", "−", "×"];

export default function Candado({ para, onListo }: { para: string; onListo: () => void }) {
  const [paso, setPaso] = useState<Paso>("intro");
  const [valor, setValor] = useState("");
  const [error, setError] = useState("");
  const [sacude, setSacude] = useState(0);
  const [fallos, setFallos] = useState(0);
  const [revisando, setRevisando] = useState(false);
  const [curpBroma, setCurpBroma] = useState(false);
  const [ronda, setRonda] = useState(0);
  const [cuenta, setCuenta] = useState<Cuenta>(() => ({ a: 0, b: 0, op: "+", r: 0 }));
  const [restante, setRestante] = useState(SEGUNDOS);
  const fin = useRef(0);
  const entrada = useRef<HTMLInputElement>(null);

  const ir = (p: Paso) => {
    setPaso(p);
    setValor("");
    setError("");
    setFallos(0);
  };

  useEffect(() => {
    if (paso !== "intro" && paso !== "listo") requestAnimationFrame(() => entrada.current?.focus());
  }, [paso, ronda, curpBroma]);

  const falla = (msj: string) => {
    setError(msj);
    setSacude((n) => n + 1);
    setFallos((n) => n + 1);
  };

  const arrancaCuenta = (r: number) => {
    setRonda(r);
    setCuenta(nuevaCuenta(OPS[r]));
    setValor("");
    fin.current = Date.now() + SEGUNDOS * 1000;
    setRestante(SEGUNDOS);
  };

  // Reloj de la cuenta: con Date.now, así salir a buscar la calculadora también gasta tiempo.
  useEffect(() => {
    if (paso !== "mate") return;
    const t = setInterval(() => {
      const q = Math.max(0, (fin.current - Date.now()) / 1000);
      setRestante(q);
      if (q <= 0) {
        setError("⏰ Se acabó el tiempo. Va otra.");
        setSacude((n) => n + 1);
        setCuenta(nuevaCuenta(OPS[ronda]));
        setValor("");
        fin.current = Date.now() + SEGUNDOS * 1000;
      }
    }, 100);
    return () => clearInterval(t);
  }, [paso, ronda]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (revisando) return;
    if (paso === "dia" || paso === "nombre" || paso === "equipo") {
      if (!valor.trim()) return;
      setRevisando(true);
      const ok = await revisa(paso, valor);
      setRevisando(false);
      if (!ok) return falla(MAL[fallos % MAL.length]);
      ir(paso === "dia" ? "nombre" : paso === "nombre" ? "equipo" : "curp");
      return;
    }
    if (paso === "mate") {
      if (!valor.trim()) return;
      if (Number(valor) !== cuenta.r) {
        falla(MAL_CUENTA[fallos % MAL_CUENTA.length]);
        setCuenta(nuevaCuenta(OPS[ronda]));
        setValor("");
        fin.current = Date.now() + SEGUNDOS * 1000;
        return;
      }
      setError("");
      if (ronda < OPS.length - 1) arrancaCuenta(ronda + 1);
      else {
        setPaso("listo");
        try {
          localStorage.setItem(LLAVE, "1");
        } catch {
          /* sin almacenamiento: tendrá que volver a demostrarlo */
        }
        setTimeout(onListo, 2200);
      }
    }
  };

  // La CURP nunca se guarda ni se envía: a la segunda letra se interrumpe y se borra.
  const escribeCurp = (v: string) => {
    if (v.length >= 2) {
      setValor("");
      setCurpBroma(true);
      return;
    }
    setValor(v);
  };

  const numPaso = paso === "dia" ? 1 : paso === "nombre" ? 2 : paso === "equipo" ? 3 : paso === "curp" ? 4 : paso === "mate" ? 5 : 0;

  return (
    <div className={s.control}>
      <div className={s.candadoCaja} key={paso + ronda}>
        {numPaso > 0 && (
          <div className={s.candadoPasos} aria-label={`Prueba ${numPaso} de 5`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <i key={n} className={n < numPaso ? s.pasoHecho : n === numPaso ? s.pasoAhora : ""} />
            ))}
          </div>
        )}

        {paso === "intro" && (
          <>
            <span className={s.candadoIcono} aria-hidden>
              🔒
            </span>
            <p className={s.kicker}>Control de seguridad</p>
            <h1 className={s.candadoTitulo}>Alto ahí.</h1>
            <p className={s.candadoTexto}>
              Este regalo es solo para <strong>{para}</strong>. Antes de abrirlo hay que comprobar que eres tú y no una impostora.
            </p>
            <button type="button" className={s.boton} onClick={() => ir("dia")}>
              Demostrar que soy yo
            </button>
          </>
        )}

        {(paso === "dia" || paso === "nombre" || paso === "equipo") && (
          <form onSubmit={enviar} className={s.candadoForm}>
            <h2 className={s.candadoTitulo}>{PREGUNTAS[paso].titulo}</h2>
            <p className={s.candadoTexto}>{PREGUNTAS[paso].ayuda}</p>
            <input
              ref={entrada}
              key={sacude}
              className={`${s.candadoInput} ${error ? s.candadoInputMal : ""}`}
              value={valor}
              onChange={(e) => setValor(e.target.value.slice(0, 80))}
              placeholder={PREGUNTAS[paso].placeholder}
              inputMode={PREGUNTAS[paso].modo}
              autoComplete="off"
              autoCapitalize={paso === "nombre" ? "words" : "off"}
              spellCheck={false}
            />
            <p className={s.candadoError} aria-live="polite">
              {error}
            </p>
            <button type="submit" className={s.boton} disabled={revisando}>
              Comprobar
            </button>
          </form>
        )}

        {paso === "curp" && !curpBroma && (
          <form onSubmit={(e) => e.preventDefault()} className={s.candadoForm}>
            <h2 className={s.candadoTitulo}>Por último, por seguridad: tu CURP</h2>
            <p className={s.candadoTexto}>Los 18 caracteres. Es un trámite oficial.</p>
            <input
              ref={entrada}
              className={s.candadoInput}
              value={valor}
              onChange={(e) => escribeCurp(e.target.value)}
              placeholder="CURP"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
          </form>
        )}

        {paso === "curp" && curpBroma && (
          <>
            <span className={`${s.candadoIcono} ${s.candadoRisa}`} aria-hidden>
              😂
            </span>
            <h2 className={s.candadoTitulo}>¡Es broma!</h2>
            <p className={s.candadoTexto}>
              Nunca le des tu CURP a nadie. Ni a tu novio. <em>Sobre todo</em> a tu novio.
            </p>
            <p className={s.candadoTexto}>Última prueba: tres cuentas, {SEGUNDOS} segundos cada una. Sin calculadora.</p>
            <button type="button" className={s.boton} onClick={() => {
                ir("mate");
                arrancaCuenta(0);
              }}>
              Estoy lista
            </button>
          </>
        )}

        {paso === "mate" && (
          <form onSubmit={enviar} className={s.candadoForm}>
            <p className={s.kicker}>
              Cuenta {ronda + 1} de {OPS.length}
            </p>
            <div className={s.reloj}>
              <i style={{ transform: `scaleX(${restante / SEGUNDOS})` }} className={restante < 4 ? s.relojPrisa : ""} />
            </div>
            <p className={s.cuenta} aria-live="polite">
              {cuenta.a} {cuenta.op} {cuenta.b} =
            </p>
            <input
              ref={entrada}
              key={sacude}
              className={`${s.candadoInput} ${s.candadoNumero} ${error ? s.candadoInputMal : ""}`}
              value={valor}
              onChange={(e) => setValor(e.target.value.replace(/[^\d-]/g, "").slice(0, 5))}
              placeholder="?"
              inputMode="numeric"
              autoComplete="off"
            />
            <p className={s.candadoError} aria-live="polite">
              {error}
            </p>
            <button type="submit" className={s.boton}>
              Listo
            </button>
          </form>
        )}

        {paso === "listo" && (
          <>
            <span className={`${s.candadoIcono} ${s.candadoAbre}`} aria-hidden>
              🔓
            </span>
            <p className={s.kicker}>Identidad confirmada</p>
            <h2 className={s.candadoTitulo}>Sí eres tú. ✦</h2>
            <p className={s.candadoTexto}>Tu regalo te espera…</p>
          </>
        )}
      </div>
    </div>
  );
}
