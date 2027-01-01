import type { ComponentType } from "react";
import type { Dibujo } from "@/lib/articulos/portada";
import type { Base, Motor } from "@/lib/academia/mesa";
import type { Puesto } from "@/lib/academia/puestos";

export type Paso<E> = { e: E; poner: (x: E) => void };
/** Lo que un juego de mesa le pone a las pantallas compartidas: sus reglas, sus palabras y lo que pasa después de decidir. */
export type Libreto<E extends Base> = {
  /** El nombre que conoce la API y con el que se guarda la partida en el navegador. */
  id: "club" | "canal";
  motor: Motor<E>;
  titulo: string; dice: string; dibujo: Dibujo; empezar: string;
  nombrar: { pregunta: string; ejemplo: string };
  Insignia: ComponentType<{ nombre: string; color: string; className?: string }>;
  puestos: Record<Puesto, { nombre: string; hace: string }>;
  /** Cómo se llama aquí la gente que los sigue. */
  aficion: string;
  tanda: string;
  /** «…antes de jugar contra Faro FC». */
  antes: (e: E) => string;
  /** El botón que sale cuando ya no hay correos. */
  sigue: string;
  dibujos: Partial<Record<string, Dibujo>>;
  /** Con menos de esto en la caja, el número avisa. */
  apretado: number;
  /** Arriba a la derecha: cómo van. */
  Marca: ComponentType<{ e: E }>;
  Previa: ComponentType<Paso<E>>;
  /** El partido o el estreno. Termina cuando manda a ver la caja. */
  Pasa: ComponentType<Paso<E>>;
  corte: { rotulo: (e: E) => string; titulo: string; presta: string; ultimo: string; Lado: ComponentType<{ e: E }> };
  balance: (e: E) => { titulo: string; lecturas: [string, string, boolean][] };
  /** Qué fue de cada quien. */
  despues?: (e: E) => string[];
  preguntas: Record<Puesto, string>;
  /** Decisiones buenas para llevarse a casa, de la que más se antoja a la que menos. */
  casa: readonly string[];
};
