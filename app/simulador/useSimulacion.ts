"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { leerPrecio, pesos, type Accion, type Decision, type Persona, type Voto } from "@/lib/simulador/core";
import type { Resultado } from "@/lib/simulador/motor";
import type { Perfil, Sugerencia } from "@/lib/asistente/perfil";
import type { MandoMultitud } from "./Multitud";
import { leerFlujo } from "./leer";

export type Campos = { producto: string; precio: string; para: string; detalle: string };
export const VACIO: Campos = { producto: "", precio: "", para: "", detalle: "" };
export const cuerpoDe = (c: Campos) => ({ producto: c.producto, precio: c.precio, para: c.para, detalle: c.detalle });
export const precioDe = (c: Campos) => Number(c.precio.replace(/,/g, "")) || null;
/** Las tres salidas cuando el producto y los detalles no hablan de lo mismo. */
export interface Mezcla { a: string; b: string; campos: Campos }
export const soloProducto = (m: Mezcla): Campos => ({ ...m.campos, detalle: "" });
export const soloDetalle = (m: Mezcla): Campos => ({ ...m.campos, producto: m.b });
/** «$1,500,000», o vacío si no puso precio. */
export const precioTexto = (c: Campos) => { const p = precioDe(c); return p === null ? "" : pesos(p); };
const GRUPO: Record<Decision, number> = { compra: 0, tal_vez: 1, no: 2, a: 0, ninguna: 1, b: 2 };

export type Corrida = { campos: Campos; b: Campos | null; personas: Persona[]; votos: Array<Voto | null>; resultado: Resultado; codigo: string | null; semilla: string };
/** Lo que queda al terminar en /asistente. `resultado` es null si ya no había simulaciones gratis: el perfil sale igual. */
export interface FinPublico { perfil: Perfil | null; plan: Sugerencia | null; codigo: string | null; resultado: Resultado | null; precio: number | null }

/** Corre una simulación y va moviendo a la multitud. Lo usan el tablero y el recorrido de /asistente. */
export function useSimulacion({ ruta, n, mando, cuerpo, alEmpezar, alVotar, alTerminar, alFaltarCupo, alFallar, alMezclar }: {
  ruta: string; n: number; mando: RefObject<MandoMultitud | null>; cuerpo: (c: Campos, b: Campos | null) => object;
  alEmpezar?: () => void; alVotar?: (i: number, p: Persona, v: Voto) => void; alTerminar?: (c: Corrida) => void; alFaltarCupo?: (f: FinPublico) => void; alFallar?: (habia: boolean) => void; alMezclar?: (m: Mezcla) => void;
}) {
  const [estado, setEstado] = useState<"inicio" | "corriendo" | "fin">("inicio");
  const [paso, setPaso] = useState("");
  const [cuenta, setCuenta] = useState([0, 0, 0]);
  const [error, setError] = useState("");
  /** Se sabe hasta que se lee la idea: antes no se escribe la pregunta. */
  const [accion, setAccion] = useState<Accion | null>(null);
  const [mezcla, setMezcla] = useState<Mezcla | null>(null);
  const [corrida, setCorrida] = useState<Corrida | null>(null);
  const [anterior, setAnterior] = useState<Corrida | null>(null);
  const control = useRef<AbortController | null>(null);
  useEffect(() => () => control.current?.abort(), []);

  async function correr(c: Campos, otra: Campos | null, base: Corrida | null, junto = false) {
    control.current?.abort();
    const ac = new AbortController();
    control.current = ac;
    const votos: Array<Voto | null> = Array(n).fill(null), cont = [0, 0, 0];
    let personas: Persona[] = [];
    setError(""); setEstado("corriendo"); setPaso("Buscando a tu público…"); setCuenta([0, 0, 0]); setAnterior(base); setMezcla(null); setAccion(base?.resultado.accion ?? null);
    if (!base) setCorrida(null);
    alEmpezar?.();
    await leerFlujo(ruta, { ...cuerpo(c, otra), semilla: base?.semilla, anterior: base?.codigo, junto }, (r) => {
      if (ac.signal.aborted) return;
      if (r.t === "publico") { personas = r.personas; setAccion(r.accion); mando.current?.poner(r.personas, !!otra); setPaso(`${r.personas.length} personas viendo «${r.nombre}»`); }
      else if (r.t === "voto") {
        const v: Voto = { d: r.d, pienso: r.m, freno: r.f }, g = GRUPO[r.d];
        votos[r.i] = v; cont[g]++; setCuenta([...cont]);
        mando.current?.decidir(r.i, g, v);
        if (personas[r.i]) alVotar?.(r.i, personas[r.i], v);
      } else if (r.t === "mezcla") { const m = { a: r.a, b: r.b, campos: c }; setMezcla(m); setEstado("inicio"); alMezclar?.(m); }
      else if (r.t === "resumiendo") setPaso("Juntando lo que dijeron…");
      else if (r.t === "sin_simulacion") {
        setEstado("fin"); setAnterior(null);
        // Al cambiar el precio ya hay un resultado en pantalla: se queda, solo se avisa.
        if (base) { setCorrida(base); setError("Ya usaste tus simulaciones gratis de hoy. Con tu asistente tienes más."); alFallar?.(true); return; }
        alFaltarCupo?.({ perfil: r.perfil, plan: r.plan, codigo: null, resultado: null, precio: null });
      } else if (r.t === "error") { setError(r.mensaje); setEstado(base ? "fin" : "inicio"); if (base) setCorrida(base); alFallar?.(!!base); }
      else {
        // El precio que venía en el texto pasa a su lugar: así se puede probar otro.
        const enTexto = c.precio || !r.resultado.precioEscrito ? null : leerPrecio(r.resultado.precioEscrito);
        const fin: Corrida = { campos: enTexto ? { ...c, precio: String(enTexto) } : c, b: otra, personas, votos, resultado: r.resultado, codigo: r.codigo, semilla: r.semilla };
        setCorrida(fin); setEstado("fin"); alTerminar?.(fin);
      }
    }, ac.signal);
  }
  const reiniciar = () => { control.current?.abort(); setEstado("inicio"); setCorrida(null); setAnterior(null); setError(""); setMezcla(null); };
  return { estado, accion, mezcla, setMezcla, paso, cuenta, error, setError, corrida, anterior, correr, reiniciar };
}
