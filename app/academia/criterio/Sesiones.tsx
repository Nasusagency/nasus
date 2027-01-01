"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Escena from "@/app/_ui/Escena";
import { Tecla, campo, display } from "@/app/academia/_ui/Piezas";
import type { Dibujo } from "@/lib/articulos/portada";
import { ACADEMY, CRITERIO, GUARDA_DIAS } from "@/lib/academia/niveles";
import { CABEN } from "@/lib/criterio/comun";
import { Texto, lista } from "./_ui/Piezas";

type Fila = { codigo: string; creada: string; nombre: string; caso: string; momento: string; gente: string[]; termino: boolean };
export type Portada = { id: string; titulo: string; linea: string; dibujo: Dibujo; real: boolean; minutos: number };
const dia = (x: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" }).format(new Date(x));
const dura = (m: number) => { const h = Math.floor(m / 60), r = m % 60; return h ? `${h === 1 ? "una hora" : `${h} horas`}${r ? ` y ${r} minutos` : ""}` : `${m} minutos`; };

export default function Sesiones({ casos }: { casos: readonly Portada[] }) {
  const router = useRouter(), [filas, setFilas] = useState<Fila[] | null>(null), [error, setError] = useState(""), [caso, setCaso] = useState(casos[0].id), [nombre, setNombre] = useState(""), [va, setVa] = useState(false), [borra, setBorra] = useState("");
  const pedir = useCallback(async (b?: Record<string, unknown>) => {
    try { const r = await fetch("/api/academia/criterio", b ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) } : { cache: "no-store" }), j = await r.json() as { sesiones?: Fila[]; codigo?: string; error?: string }; if (j.sesiones) setFilas(j.sesiones); setError(j.error ?? ""); return j; } catch { setError("Sin conexión. Intenta otra vez."); return {}; }
  }, []);
  useEffect(() => { const t = setTimeout(() => void pedir(), 0); return () => clearTimeout(t); }, [pedir]);
  const crear = async () => { setVa(true); const j = await pedir({ a: "crear", caso, nombre }); if (j.codigo) router.push(`/academia/criterio/${j.codigo}/modera`); else setVa(false); };
  return <main className="mx-auto min-h-dvh w-full max-w-5xl px-5 py-10 text-[#f6f3ec]"><Link href="/academia" className="inline-flex min-h-11 items-center text-sm text-zinc-400">← {ACADEMY}</Link><h1 className={`${display} mt-3 text-4xl font-bold sm:text-6xl`}>{CRITERIO}</h1><p className="mt-4 max-w-2xl text-lg leading-relaxed text-zinc-300">Un caso difícil, hasta {CABEN} personas y tú moderando. Deciden a solas, lo discuten, cambia algo y deciden otra vez. Al final, cada quien recibe su hoja.</p>
    {error && <p role="alert" className="mt-5 rounded-xl border-2 border-[#c4a882] p-4 text-base">{error}</p>}
    <section className="mt-10"><h2 className={`${display} text-2xl font-bold sm:text-3xl`}>Nueva sesión</h2><div role="radiogroup" aria-label="Caso" className="mt-5 grid gap-5 md:grid-cols-2">{casos.map((c) => <button key={c.id} type="button" role="radio" aria-checked={caso === c.id} onClick={() => setCaso(c.id)} className={`group mi-press overflow-hidden rounded-2xl border-2 text-left ${caso === c.id ? "border-[#00f2ff]" : "border-white/12"}`}><Escena dibujo={c.dibujo} className="aspect-[16/8] w-full" /><span className="block p-5"><span className={`${display} block text-2xl font-bold leading-tight`}>{c.titulo}</span><span className="mt-1 block text-base leading-relaxed text-zinc-300">{c.linea}</span><span className="mt-2 block text-sm text-[#c4a882]">{c.real ? "Caso real" : "Caso inventado"}, {dura(c.minutos)}</span></span></button>)}</div>
      <div className="mt-5 flex flex-wrap items-end gap-4"><label className="min-w-64 flex-1 text-base text-zinc-300">Nombre del grupo, si quieres<input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} className={`${campo} mt-1.5`} /></label><Tecla disabled={va} onClick={() => void crear()}>{va ? "Creando…" : "Crear sesión"}</Tecla></div></section>
    <section className="mt-16"><h2 className={`${display} text-2xl font-bold sm:text-3xl`}>Sesiones</h2>{filas === null ? <p className="mt-6"><span className="mi-anillo" /></p> : !filas.length ? <p className="mt-3 text-lg text-zinc-400">Todavía no hay ninguna.</p> : <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">{filas.map((f) => <li key={f.codigo} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5"><div className="min-w-0 flex-1 basis-64"><Link href={`/academia/criterio/${f.codigo}/modera`} className={`${display} text-xl font-bold leading-tight hover:text-[#00f2ff]`}>{f.nombre}</Link><p className="mt-1 text-base leading-snug text-zinc-400">{dia(f.creada)}, {f.termino ? "terminada" : `va en «${f.momento}»`}. {f.gente.length ? lista(f.gente) : "Sin nadie todavía"}.</p></div>
      {borra === f.codigo ? <div className="flex flex-wrap items-center gap-x-5"><p className="w-full text-base">Se borra con las hojas de todos.</p><Texto className="!text-[#ff8a95]" onClick={() => { setBorra(""); void pedir({ a: "borrar", codigo: f.codigo }); }}>Sí, borrar</Texto><Texto onClick={() => setBorra("")}>No</Texto></div> : <div className="flex items-center gap-5"><Link href={`/academia/criterio/${f.codigo}/modera`} className="inline-flex min-h-11 items-center text-base font-bold text-[#00f2ff]">{f.termino ? "Ver hojas y evaluar" : "Moderar"}</Link><Texto onClick={() => setBorra(f.codigo)}>Borrar</Texto></div>}</li>)}</ul>}<p className="mt-4 text-sm text-zinc-400">Cada sesión se borra sola {GUARDA_DIAS} días después de la última vez que se usa.</p></section></main>;
}
