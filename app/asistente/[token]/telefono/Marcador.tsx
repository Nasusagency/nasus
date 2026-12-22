"use client";

import { useState } from "react";
import { destinoPermitido } from "@/lib/asistente/telefono";
import LlamarTel from "../_tablero/LlamarTel";

export default function Marcador({ token }: { token: string }) {
  const [numero, setNumero] = useState("");
  const [nombre, setNombre] = useState("");
  const campo = "rounded-lg border border-white/10 bg-black/30 px-3 py-2.5 text-sm";
  const listo = destinoPermitido(numero);
  return <div className="flex flex-wrap items-center gap-2">
    <input type="tel" inputMode="tel" value={numero} maxLength={20} onChange={(e) => setNumero(e.target.value)} placeholder="33 1234 5678" aria-label="Teléfono" className={`${campo} w-44 font-mono`} />
    <input value={nombre} maxLength={120} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre (opcional)" aria-label="Nombre" className={`${campo} min-w-0 flex-1`} />
    {listo ? <LlamarTel key={listo} token={token} numero={listo} nombre={nombre} /> : <span className="text-xs text-zinc-500">Escribe los 10 dígitos</span>}
  </div>;
}
