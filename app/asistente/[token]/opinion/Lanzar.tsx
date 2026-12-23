"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { leerFlujo } from "@/app/simulador/leer";
import type { Lanzamiento, ResultadoLanzamiento } from "@/lib/asistente/lanzamiento";
import type { SucesoLanzamiento } from "@/lib/asistente/lanzamiento-store";
import type { Pedido } from "@/lib/asistente/opinion";
import VerLanzamiento from "./VerLanzamiento";

type Llega = SucesoLanzamiento | { t: "fin"; resultado: ResultadoLanzamiento };
type Pasos = Partial<Record<"mensajes" | "mercado" | "simulacion", { estado: "va" | "listo" | "sin"; nota: string }>>;
const PASOS = [["mensajes", "Tus mensajes"], ["simulacion", "Cómo contestarían"], ["mercado", "El mercado"]] as const;
const campo = "w-full rounded-lg border border-white/15 bg-white/[.04] px-3 py-3 text-base text-[#f6f3ec] placeholder:text-zinc-500 focus:border-[#00f2ff] focus:outline-none";
const BORDE = { si: "border-[#00f2ff]", duda: "border-[#c4a882]", no: "border-zinc-600" };
const numero = (t: string) => Number(t.replace(/,/g, "")) || null;

/** ¿Conviene lanzarlo? Junta lo que ya te pidieron, lo que hay en el mercado y cómo contestarían. */
export default function Lanzar({ token, piden, leidos, restantes, bloqueado }: { token: string; piden: Pedido[]; leidos: number; restantes: number; bloqueado: boolean }) {
  const [c, setC] = useState({ producto: "", precio: "", costo: "", detalle: "" });
  const [corriendo, setCorriendo] = useState(false);
  const [pasos, setPasos] = useState<Pasos>({});
  const [dicen, setDicen] = useState<Array<Extract<SucesoLanzamiento, { t: "dice" }>>>([]);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState<{ r: ResultadoLanzamiento; l: Lanzamiento } | null>(null);
  const control = useRef<AbortController | null>(null), form = useRef<HTMLFormElement>(null), salida = useRef<HTMLDivElement>(null), ultimo = useRef(0), chat = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useEffect(() => () => control.current?.abort(), []);
  useEffect(() => { chat.current?.scrollTo({ top: chat.current.scrollHeight, behavior: "smooth" }); }, [dicen]);
  const poner = (x: Partial<typeof c>) => setC((v) => ({ ...v, ...x }));

  async function estudiar() {
    control.current?.abort();
    const ac = new AbortController(), l: Lanzamiento = { producto: c.producto.trim(), precio: numero(c.precio), costo: numero(c.costo), detalle: c.detalle.trim() };
    control.current = ac;
    setCorriendo(true); setError(""); setPasos({}); setDicen([]); setHecho(null);
    requestAnimationFrame(() => salida.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    await leerFlujo<Llega>(`/api/asistente/${token}/lanzamiento`, c, (x) => {
      if (ac.signal.aborted) return;
      if (x.t === "paso") setPasos((p) => ({ ...p, [x.id]: x }));
      else if (x.t === "dice") { const t = performance.now(); if (x.m && t - ultimo.current > 380) { ultimo.current = t; setDicen((d) => [...d, x].slice(-14)); } }
      else if (x.t === "error") { setError(x.mensaje); setCorriendo(false); }
      else { setHecho({ r: x.resultado, l }); setCorriendo(false); router.refresh(); requestAnimationFrame(() => salida.current?.scrollIntoView({ behavior: "smooth", block: "start" })); }
    }, ac.signal);
  }

  return <div className="space-y-6">
    {piden.length > 0 ? <section aria-label="Te lo piden y no lo tienes"><h2 className="font-[family-name:var(--font-display)] text-xl font-bold">Te lo piden y no lo tienes</h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{piden.slice(0, 6).map((p) => <li key={p.nombre} className="flex items-center gap-3 rounded-2xl border border-white/[.08] bg-white/[.02] p-3"><span className="font-pixel text-3xl tabular-nums text-[#00f2ff]">{p.clientes}</span><span className="min-w-0 flex-1 text-sm leading-snug"><b className="text-[#f6f3ec] first-letter:uppercase">{p.nombre}</b><span className="block text-xs text-zinc-400">{p.clientes === 1 ? "cliente" : "clientes"}</span></span>
        {!bloqueado && <button type="button" onClick={() => { poner({ producto: p.nombre.charAt(0).toUpperCase() + p.nombre.slice(1) }); form.current?.querySelector<HTMLInputElement>("[name=precio]")?.focus(); }} className="mi-press min-h-11 rounded-lg border border-[#00f2ff]/50 px-3 text-sm font-semibold text-[#00f2ff]">Estudiar</button>}</li>)}</ul></section>
      : <p className="rounded-2xl border border-dashed border-white/15 p-4 text-sm leading-relaxed text-zinc-300">{leidos ? "Todavía nadie pide algo que no tengas. Aquí van a aparecer solos: sabores, tallas, servicios." : "Cuando se lean tus mensajes, aquí aparece lo que tus clientes piden y no tienes. Mientras, puedes estudiar una idea con personas simuladas y el mercado."}</p>}

    {!bloqueado && <form ref={form} onSubmit={(e) => { e.preventDefault(); void estudiar(); }} className="rounded-2xl border border-white/[.08] bg-gradient-to-b from-white/[.05] to-transparent p-4 sm:p-5">
      <h2 className="font-[family-name:var(--font-display)] text-xl font-bold">¿Qué quieres lanzar?</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <label className="text-sm text-zinc-300">Producto o servicio<input value={c.producto} onChange={(e) => poner({ producto: e.target.value })} required minLength={3} maxLength={160} placeholder="Chocolate con avellana" className={`${campo} mt-1`} /></label>
        <label className="text-sm text-zinc-300">Precio<input name="precio" value={c.precio} onChange={(e) => poner({ precio: e.target.value.replace(/[^\d.,]/g, "") })} inputMode="decimal" maxLength={12} placeholder="$95" className={`${campo} mt-1`} /></label>
        <label className="text-sm text-zinc-300">Lo que te cuesta<input value={c.costo} onChange={(e) => poner({ costo: e.target.value.replace(/[^\d.,]/g, "") })} inputMode="decimal" maxLength={12} placeholder="$48" className={`${campo} mt-1`} /></label>
      </div>
      <label className="mt-3 block text-sm text-zinc-300">Cómo es<textarea value={c.detalle} onChange={(e) => poner({ detalle: e.target.value })} rows={2} maxLength={600} placeholder="Barra de 80 g con avellana entera, empacada para regalo" className={`${campo} mt-1 resize-none`} /></label>
      <div className="mt-4 flex flex-wrap items-center gap-4"><button disabled={corriendo || !restantes || c.producto.trim().length < 3} className="mi-tecla mi-cta min-h-12 rounded-xl px-6 font-bold">Hacer el estudio <span aria-hidden="true" className="mi-flecha">→</span></button><span className="text-xs text-zinc-400">Te quedan {restantes} este mes. No se le manda nada a nadie.</span></div>
      {error && <p role="alert" className="mt-3 text-sm text-[#ffb4a8]">{error}</p>}
    </form>}

    <div ref={salida} className="scroll-mt-24">
      {corriendo && <div className="nt-entra grid gap-4 lg:grid-cols-2"><ul role="status" className="space-y-2">{PASOS.map(([id, n]) => { const p = pasos[id]; return <li key={id} className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${p?.estado === "listo" ? "border-[#1f9d9a]" : "border-white/10"}`}>{p?.estado === "listo" ? <span aria-hidden="true" className="text-[#00f2ff]">✓</span> : p?.estado === "sin" ? <span aria-hidden="true" className="text-zinc-500">–</span> : <span aria-hidden="true" className="mi-anillo" />}<span><b className="text-[#f6f3ec]">{n}</b><span className="block text-zinc-400">{p?.nota ?? "En espera"}</span></span></li>; })}</ul>
        <div className="flex h-72 flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0b141a]"><p className="shrink-0 border-b border-white/10 px-3 py-2 text-xs text-zinc-400">Respuestas simuladas</p><div ref={chat} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 text-[13px] leading-snug">{dicen.map((d) => <p key={d.i} className={`nt-entra w-fit max-w-[90%] rounded-xl rounded-tl-sm border-l-2 bg-[#202c33] px-3 py-1.5 ${BORDE[d.d]}`}>{d.m}</p>)}</div></div></div>}
      {hecho && <div className="nt-entra"><VerLanzamiento r={hecho.r} l={hecho.l} /></div>}
    </div>
  </div>;
}
