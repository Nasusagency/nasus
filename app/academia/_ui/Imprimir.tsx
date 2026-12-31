"use client";

import { Tecla } from "./Piezas";

/** El celular y la computadora ya saben hacer un PDF de lo que se imprime. */
export default function Imprimir({ tono = "" }: { tono?: "" | "papel" | "noche" }) {
  return <Tecla tono={tono} onClick={() => window.print()} className="print:hidden">Guardar en PDF</Tecla>;
}
