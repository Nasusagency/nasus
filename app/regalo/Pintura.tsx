"use client";

import { useEffect, useRef, useState } from "react";
import s from "./regalo.module.css";

/** Cada significado puede tener varios puntos en la pintura (x, y en %). */
const SIGNIFICADOS = [
  {
    id: "tormenta",
    titulo: "La tormenta y las olas",
    texto: "Así empezamos: entre caos e incertidumbre, sin saber bien hacia dónde iba esto.",
    puntos: [[90, 83]],
  },
  {
    id: "luna",
    titulo: "La luna creciente y las dos estrellas",
    texto: "Nuestro inicio inesperado. Y la luna, claro, porque sé cuánto te gusta.",
    puntos: [[31, 33]],
  },
  {
    id: "escalera",
    titulo: "La escalera de piedra",
    texto: "El tiempo, los recuerdos y todo lo que hemos subido juntos, escalón por escalón, por encima de la tormenta.",
    puntos: [[46, 66]],
  },
  {
    id: "tutto",
    titulo: "«Tutto bene?»",
    texto: "La piedra más gastada de todas: la pregunta que nunca dejamos de hacernos. Ahí está el cimiento.",
    puntos: [[77, 92]],
  },
  {
    id: "girasoles",
    titulo: "Los siete girasoles",
    texto: "Uno por cada año. Floreciendo incluso en terreno difícil (y sí, también porque te encantan).",
    puntos: [[14, 83]],
  },
  {
    id: "templo",
    titulo: "El templo, las figuras y la llama",
    texto: "El esfuerzo y el compromiso de mantener viva la llama, de no dejar que esto se vuelva rutina. Con un guiño a tu mitología griega.",
    puntos: [
      [11, 26],
      [40, 54],
    ],
  },
  {
    id: "linterna",
    titulo: "La linterna encendida",
    texto: "Cuidarnos. Estar pendientes del camino del otro y alumbrárselo cuando hace falta.",
    puntos: [[40, 46.5]],
  },
  {
    id: "amanecer",
    titulo: "El amanecer",
    texto: "La calma y la constancia que construimos en estos siete años.",
    puntos: [[93, 52]],
  },
  {
    id: "lealtad",
    titulo: "Las golondrinas, el perro y el gato",
    texto: "Lealtad y sentido de hogar. Lo que somos el uno para el otro.",
    puntos: [
      [73, 40],
      [55, 77],
      [34, 81],
    ],
  },
  {
    id: "casa",
    titulo: "La casa en la costa",
    texto: "Hacia allá vamos: nuestra casa y la familia que queremos formar. El humo de la chimenea es el calor de ese hogar que ya estamos construyendo.",
    puntos: [[87, 62]],
  },
] as const;

type Paso = "luz" | "adivina" | "significado";

export default function Pintura({ de }: { de: string }) {
  const [paso, setPaso] = useState<Paso>("luz");
  const [lectura, setLectura] = useState("");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [vistos, setVistos] = useState<string[]>([]);
  const [movio, setMovio] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  // La luz empieza en la linterna de la pintura.
  useEffect(() => {
    caja.current?.style.setProperty("--lx", "40%");
    caja.current?.style.setProperty("--ly", "46%");
  }, []);

  const mover = (e: React.PointerEvent) => {
    if (paso !== "luz" || !caja.current) return;
    const r = caja.current.getBoundingClientRect();
    caja.current.style.setProperty("--lx", `${((e.clientX - r.left) / r.width) * 100}%`);
    caja.current.style.setProperty("--ly", `${((e.clientY - r.top) / r.height) * 100}%`);
    if (!movio) setMovio(true);
  };

  const contar = () => {
    const texto = lectura.trim();
    if (texto) {
      fetch("/api/regalo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tipo: "pintura", lectura: texto.slice(0, 1500) }),
        keepalive: true,
      }).catch(() => {});
    }
    setPaso("significado");
  };

  const tocar = (id: string) => {
    setAbierto(id);
    setVistos((v) => (v.includes(id) ? v : [...v, id]));
  };

  const actual = SIGNIFICADOS.find((x) => x.id === abierto);
  const todos = vistos.length === SIGNIFICADOS.length;

  return (
    <div className={s.pintura}>
      <h2 className={s.titulo}>Una cosa más…</h2>
      <p className={s.sub}>
        {paso === "luz" && "Esta pintura la hice pensando en nosotros. Está a oscuras: usa la linterna (tu dedo) para descubrirla."}
        {paso === "adivina" && "Antes de que te cuente nada: ¿qué crees que significa?"}
        {paso === "significado" && "Toca cada luz para saber qué es."}
      </p>

      <div
        ref={caja}
        className={`${s.lienzo} ${paso === "luz" ? s.lienzoOscuro : ""}`}
        onPointerMove={mover}
        onPointerDown={mover}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/regalo/pintura.jpg" alt="Pintura de dos figuras con una linterna en una escalera de piedra junto al mar" className={s.lienzoImg} draggable={false} />
        <div className={s.lienzoSombra} aria-hidden />
        {paso === "significado" &&
          SIGNIFICADOS.flatMap((sig) =>
            sig.puntos.map(([x, y], i) => (
              <button
                key={`${sig.id}-${i}`}
                type="button"
                aria-label={sig.titulo}
                onClick={() => tocar(sig.id)}
                className={`${s.punto} ${vistos.includes(sig.id) ? s.puntoVisto : ""}`}
                style={{ left: `${x}%`, top: `${y}%` }}
              />
            )),
          )}
      </div>

      {paso === "luz" && (
        <button type="button" className={`${s.boton} ${s.pinturaBoton} ${movio ? "" : s.apagado}`} onClick={() => setPaso("adivina")}>
          Ya la vi
        </button>
      )}

      {paso === "adivina" && (
        <div className={s.adivina}>
          <textarea
            value={lectura}
            onChange={(e) => setLectura(e.target.value)}
            maxLength={1500}
            rows={4}
            placeholder="Yo veo…"
            className={s.adivinaTexto}
          />
          <button type="button" className={`${s.boton} ${s.pinturaBoton}`} onClick={contar}>
            {lectura.trim() ? "Ahora dime tú" : "No sé, dime tú"}
          </button>
        </div>
      )}

      {paso === "significado" && (
        <p className={s.contadorPintura}>
          {todos ? "Las descubriste todas ✦" : `${vistos.length} de ${SIGNIFICADOS.length} descubiertas`}
        </p>
      )}

      {todos && !abierto && (
        <div className={s.cierre}>
          <p>Siete años en una pintura: de dónde venimos, lo que nos sostiene y hacia dónde vamos.</p>
          <p>Te amo.</p>
          <p className={s.firmaCierre}>— {de}</p>
        </div>
      )}

      {actual && (
        <div className={s.hoja} role="dialog" aria-modal="true" aria-label={actual.titulo} onClick={() => setAbierto(null)}>
          <div className={s.hojaCaja} onClick={(e) => e.stopPropagation()}>
            <p className={s.kicker}>
              {SIGNIFICADOS.findIndex((x) => x.id === actual.id) + 1} · {SIGNIFICADOS.length}
            </p>
            <h3 className={s.hojaTitulo}>{actual.titulo}</h3>
            <p className={s.hojaTexto}>{actual.texto}</p>
            <button type="button" className={s.botonSuave} onClick={() => setAbierto(null)}>
              Seguir buscando
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
