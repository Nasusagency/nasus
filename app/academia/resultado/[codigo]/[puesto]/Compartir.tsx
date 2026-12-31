"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Puesto } from "@/lib/academia/futbol";
import Imprimir from "../../../_ui/Imprimir";
import { Tecla, display, tarjeta } from "../../../_ui/Piezas";

/** Quien guía decide si la familia lo ve. El enlace es de una sola persona y se apaga cuando quiera. `va`: el día en que van, si todavía no termina. */
export default function Compartir({ codigo, puesto, apodo, clave, va }: { codigo: string; puesto: Puesto; apodo: string; clave: string | null; va: string }) {
  const router = useRouter(), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false), [copiado, setCopiado] = useState(false), [apaga, setApaga] = useState(false);
  const liga = () => `${location.origin}/academia/familia/${clave}`;
  const pon = async (si: boolean) => {
    setOcupado(true); setError(""); setApaga(false); setCopiado(false);
    try { const r = await fetch("/api/academia/semana", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ a: "familia", codigo, puesto, si }) }), j = await r.json().catch(() => ({})) as { error?: string }; if (j.error || !r.ok) setError(j.error ?? "No se pudo guardar. Intenta otra vez."); else router.refresh(); }
    catch { setError("Sin conexión. Intenta otra vez."); }
    setOcupado(false);
  };
  return <section className={`${tarjeta} mt-6 p-5`}>
    <h2 className={`${display} text-xl font-bold`}>{va ? `Van en el ${va}` : clave ? "Su familia ya lo puede ver" : "Compartir con su familia"}</h2>
    <p className="mt-2 max-w-3xl text-base leading-relaxed text-zinc-300">{va ? "Aquí ves cómo va. Cuando termine la semana lo vas a poder compartir con su familia." : clave ? "Quien tenga el enlace ve esta misma página, sin los números de 0 a 100. Si lo dejas de compartir, ese enlace ya no sirve nunca más." : `Se crea un enlace que solo enseña lo de ${apodo}. Esa misma página ya la tiene en su celular, así que platíquenlo antes de mandarlo.`}</p>
    <div className="mt-5 flex flex-wrap items-center gap-4">
      {!va && !clave && <Tecla disabled={ocupado} onClick={() => pon(true)}>Crear el enlace</Tecla>}
      {clave && <><Tecla disabled={ocupado} onClick={() => { window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(`Así le fue a ${apodo} en el juego: ${liga()}`)}`, "_blank", "noopener"); }}>Mandar por WhatsApp</Tecla>
        <Tecla tono="noche" onClick={() => { navigator.clipboard.writeText(liga()).then(() => setCopiado(true)).catch(() => window.prompt("Copia el enlace", liga())); }}>{copiado ? "Enlace copiado" : "Copiar enlace"}</Tecla></>}
      <Imprimir tono="noche" />
    </div>
    {clave && <div className="mt-3 flex flex-wrap gap-x-6"><a href={`/academia/familia/${clave}`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center text-sm text-[#00f2ff] underline">Verlo como su familia</a>
      <button type="button" disabled={ocupado} onClick={() => (apaga ? void pon(false) : setApaga(true))} className={`min-h-11 text-sm underline ${apaga ? "text-[#c4a882]" : "text-zinc-400"}`}>{apaga ? "¿Seguro? Dejar de compartir" : "Dejar de compartir"}</button></div>}
    {error && <p role="alert" className="mt-4 text-sm text-[#c4a882]">{error}</p>}</section>;
}
