"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Puesto } from "@/lib/academia/futbol";
import Imprimir from "../../../_ui/Imprimir";
import { Tecla, display, tarjeta } from "../../../_ui/Piezas";

/**
 * Quien guía le manda el enlace a su mamá, su papá o su tutor o, si ya es mayor de edad, a esa misma persona. Sirve desde el primer día:
 * mientras juegan enseña una decisión de cada semana y, al terminar, el resultado completo. Es de una sola persona y se apaga cuando
 * quiera. `va`: el día en que van, si todavía no termina.
 */
export default function Compartir({ codigo, puesto, apodo, clave, adulto, va }: { codigo: string; puesto: Puesto; apodo: string; clave: string | null; adulto: boolean; va: string }) {
  const router = useRouter(), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false), [copiado, setCopiado] = useState(false), [apaga, setApaga] = useState(false);
  const liga = () => `${location.origin}/academia/informe/${clave}`, chico = "min-h-11 text-left text-sm underline";
  const pon = async (si: boolean, mayor = false) => {
    setOcupado(true); setError(""); setApaga(false); setCopiado(false);
    try { const r = await fetch("/api/academia/semana", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ a: "familia", codigo, puesto, si, adulto: mayor }) }), j = await r.json().catch(() => ({})) as { error?: string }; if (j.error || !r.ok) setError(j.error ?? "No se pudo guardar. Intenta otra vez."); else router.refresh(); }
    catch { setError("Sin conexión. Intenta otra vez."); }
    setOcupado(false);
  };
  return <section className={`${tarjeta} mt-6 p-5`}>
    <h2 className={`${display} text-xl font-bold`}>{!clave ? (va ? "¿A quién le mandas cómo va?" : "¿A quién le mandas el resultado completo?") : adulto ? `${apodo} ya lo puede abrir` : "Su mamá, su papá o su tutor ya lo puede abrir"}</h2>
    <p className="mt-2 max-w-3xl text-base leading-relaxed text-zinc-300">{va ? `Van en el ${va}. Mientras juegan, el enlace enseña cuánto ha platicado ${apodo} y una decisión de cada semana para comentarla en casa. Al terminar, ahí mismo sale el resultado completo.` : clave ? "Quien tenga el enlace ve esta misma página, sin los números de 0 a 100." : `El enlace solo enseña lo de ${apodo}. En su celular ${apodo} solo ve lo que se le dio y algo para probar.`}{clave && " Si lo dejas de compartir, ese enlace ya no sirve nunca más."}</p>
    <div className="mt-5 flex flex-wrap items-center gap-4">
      {!clave && <><Tecla disabled={ocupado} onClick={() => pon(true)}>A su mamá, papá o tutor</Tecla><Tecla tono="noche" disabled={ocupado} onClick={() => pon(true, true)}>A {apodo}: ya es mayor de edad</Tecla></>}
      {clave && <><Tecla disabled={ocupado} onClick={() => { window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent((adulto ? (va ? "Cómo vas en el juego" : "Tu resultado completo del juego") : va ? `Cómo va ${apodo} en el juego, y una decisión de cada semana para platicarla` : `Así le fue a ${apodo} en el juego`) + `: ${liga()}`)}`, "_blank", "noopener"); }}>Mandar por WhatsApp</Tecla>
        <Tecla tono="noche" onClick={() => { navigator.clipboard.writeText(liga()).then(() => setCopiado(true)).catch(() => window.prompt("Copia el enlace", liga())); }}>{copiado ? "Enlace copiado" : "Copiar enlace"}</Tecla></>}
      <Imprimir tono="noche" />
    </div>
    {clave && <div className="mt-3 flex flex-wrap gap-x-6"><a href={`/academia/informe/${clave}`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center text-sm text-[#00f2ff] underline">Verlo como lo va a ver</a>
      <button type="button" disabled={ocupado} onClick={() => void pon(true, !adulto)} className={`${chico} text-zinc-400`}>{adulto ? "Mejor a su mamá, papá o tutor" : `Mejor a ${apodo}: ya es mayor de edad`}</button>
      <button type="button" disabled={ocupado} onClick={() => (apaga ? void pon(false) : setApaga(true))} className={`${chico} ${apaga ? "text-[#c4a882]" : "text-zinc-400"}`}>{apaga ? "¿Seguro? Dejar de compartir" : "Dejar de compartir"}</button></div>}
    {error && <p role="alert" className="mt-4 text-sm text-[#c4a882]">{error}</p>}</section>;
}
