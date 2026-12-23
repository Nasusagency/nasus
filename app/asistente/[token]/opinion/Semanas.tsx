"use client";

import { useState } from "react";
import type { Cuenta } from "@/lib/asistente/opinion";

const PARTES = [["bien", "Contentos", "#1f9d9a"], ["neutral", "Neutrales", "#6b6b76"], ["mal", "Molestos", "#d9623b"]] as const;
const corto = (iso: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" }).format(new Date(iso));

/** Doce semanas: el alto es cuántas pláticas hubo; los molestos van abajo para compararlos de una semana a otra. */
export default function Semanas({ semanas }: { semanas: Array<Cuenta & { desde: string }> }) {
  const [i, setI] = useState<number | null>(null);
  const max = Math.max(1, ...semanas.map((s) => s.total)), v = i === null ? null : semanas[i];
  return <figure className="rounded-2xl border border-white/[.08] bg-white/[.02] p-4 sm:p-5">
    <figcaption className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-zinc-300">
      <span className="flex gap-4">{PARTES.map(([k, nombre, color]) => <span key={k} className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />{nombre}</span>)}</span>
      <span aria-live="polite" className="text-zinc-400">{v ? `Semana del ${corto(v.desde)}: ${v.total} ${v.total === 1 ? "plática" : "pláticas"} · ${v.bien} contentos · ${v.neutral} neutrales · ${v.mal} molestos` : "Pláticas por semana"}</span>
    </figcaption>
    <div className="mt-3 flex h-44 items-end gap-1 border-b border-white/15 sm:gap-2" onPointerLeave={() => setI(null)}>
      {semanas.map((s, k) => <button key={s.desde} type="button" onPointerEnter={() => setI(k)} onFocus={() => setI(k)} onBlur={() => setI(null)} onClick={() => setI(k)}
        aria-label={`Semana del ${corto(s.desde)}: ${s.total} pláticas, ${s.bien} contentos, ${s.neutral} neutrales, ${s.mal} molestos`}
        className={`flex h-full flex-1 flex-col items-center justify-end rounded-t outline-none focus-visible:ring-2 focus-visible:ring-[#00f2ff] ${i === k ? "bg-white/[.06]" : ""}`}>
        <span className="mb-1 text-[10px] tabular-nums text-zinc-400">{i === null ? (k === semanas.findIndex((x) => x.total === max) ? s.total : "") : i === k ? s.total : ""}</span>
        <span className="flex w-full max-w-7 flex-col gap-[2px] overflow-hidden rounded-t" style={{ height: `${(s.total / max) * 86}%` }}>{PARTES.map(([p, , color]) => s[p] > 0 && <span key={p} style={{ flexGrow: s[p], background: color }} className="min-h-[2px]" />)}</span>
      </button>)}
    </div>
    <div aria-hidden="true" className="mt-1 flex justify-between text-[10px] text-zinc-500"><span>{corto(semanas[0].desde)}</span><span>Esta semana</span></div>
  </figure>;
}
