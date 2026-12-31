"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Puesto } from "@/lib/academia/futbol";
import { Tecla, campo, display, tarjeta } from "../../../_ui/Piezas";

const MAX = 500;
/** Lo que solo una persona puede corregir: una falta que tenía motivo y una nota para quien lea el resultado. */
export default function Revisar({ codigo, puesto, apodo, nota, falto }: { codigo: string; puesto: Puesto; apodo: string; nota: string; falto: { dia: number; nombre: string; justa: boolean }[] }) {
  const router = useRouter(), [texto, setTexto] = useState(nota), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false), [ya, setYa] = useState(false);
  const manda = async (x: Record<string, unknown>) => {
    setOcupado(true); setError(""); setYa(false);
    try { const r = await fetch("/api/academia/semana", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ codigo, puesto, ...x }) }), j = await r.json().catch(() => ({})) as { error?: string }; if (j.error || !r.ok) setError(j.error ?? "No se pudo guardar. Intenta otra vez."); else { setYa(x.a === "nota"); router.refresh(); } }
    catch { setError("Sin conexión. Intenta otra vez."); }
    setOcupado(false);
  };
  return <section className={`${tarjeta} mt-4 p-5`}><h2 className={`${display} text-xl font-bold`}>¿Algo que corregir?</h2>
    {falto.length > 0 && <fieldset className="mt-4"><legend className="text-base text-zinc-300">Marca las faltas que tenían motivo. Esas ya no cuentan.</legend><div className="mt-3 flex flex-wrap gap-2">{falto.map((x) => <button key={x.dia} type="button" aria-pressed={x.justa} disabled={ocupado} onClick={() => void manda({ a: "falta", dia: x.dia, si: !x.justa })} className={`mi-press min-h-11 rounded-xl border-2 px-4 text-base ${x.justa ? "border-[#00f2ff] bg-[#00f2ff]/10" : "border-white/15"}`}>{x.nombre}{x.justa && ": con motivo"}</button>)}</div></fieldset>}
    <label htmlFor="nota-guia" className="mt-5 block text-base text-zinc-300">Nota para quien lea el resultado de {apodo}</label>
    <textarea id="nota-guia" value={texto} maxLength={MAX} rows={3} onChange={(e) => { setTexto(e.target.value); setYa(false); }} placeholder="Algo que el juego no vio. Sin nombres completos ni datos de salud." className={`${campo} mt-2`} />
    <div className="mt-3 flex flex-wrap items-center gap-4"><Tecla tono="noche" disabled={ocupado || texto.trim() === nota} onClick={() => void manda({ a: "nota", texto })}>Guardar nota</Tecla>{ya && <span role="status" className="text-sm text-zinc-300">Guardada</span>}<span className="ml-auto text-sm tabular-nums text-zinc-400">{texto.length} de {MAX}</span></div>
    {error && <p role="alert" className="mt-3 text-sm text-[#c4a882]">{error}</p>}</section>;
}
