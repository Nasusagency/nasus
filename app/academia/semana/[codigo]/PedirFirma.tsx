"use client";

import { useState } from "react";
import type { Puesto } from "@/lib/academia/futbol";
import { campo } from "../../_ui/Piezas";

/** Las firmas de hoy que alguien escaneó con la cámara. */
export type Firmas = Partial<Record<Puesto, string>>;

/** Los cuatro números de alguien: solo se consiguen de frente. */
export default function PedirFirma({ de, nombre, firmas, boton, enviar }: { de: Puesto; nombre: string; firmas: Firmas; boton: string; enviar: (c: string) => Promise<boolean> }) {
  const [v, setV] = useState(""), escaneada = firmas[de], c = v || escaneada || "";
  return <form className="mt-3 flex gap-2" onSubmit={async (x) => { x.preventDefault(); if (await enviar(c)) setV(""); }}>
    <input value={c} onChange={(x) => setV(x.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" autoComplete="off" placeholder="0000" aria-label={`Firma de ${nombre}`} className={`${campo} max-w-32 text-center font-pixel text-xl tracking-widest`} />
    <button disabled={c.length !== 4} className="mi-press min-h-12 flex-1 rounded-xl border-2 border-[var(--club)] px-3 text-sm font-bold disabled:opacity-40 sm:text-base">{boton}</button>
  </form>;
}
