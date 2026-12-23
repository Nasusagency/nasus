"use client";

import { useState } from "react";
import { useRouter } from "../_ui/router";
import { Button } from "../_ui/Button";
import { OFERTAS, revisar, type Corrido } from "@/lib/simulador/revision";

/** Un toque: corre las ofertas conocidas de dos en dos y dice qué regla no se cumple. */
export default function Revision({ inicial, cuando }: { inicial: Corrido[]; cuando: string | null }) {
  const router = useRouter();
  const [corridos, setCorridos] = useState(inicial);
  const [van, setVan] = useState<number | null>(null);
  const [error, setError] = useState("");
  const de = new Map(corridos.map((c) => [c.id, c.conteos])), reglas = revisar(corridos), mal = reglas.filter((r) => r.bien === false).length;

  async function correr() {
    setError(""); setVan(0); setCorridos([]);
    const cola = OFERTAS.map((o) => o.id);
    let fallas = 0;
    await Promise.all([0, 1].map(async () => {
      for (let id = cola.shift(); id; id = cola.shift()) {
        const r = await fetch("/api/admin/simulador", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "revisar", id }) }).then((x) => x.json()).catch(() => null) as Corrido | { error: string } | null;
        if (r && "conteos" in r) setCorridos((l) => [...l, r]); else fallas++;
        setVan((v) => (v ?? 0) + 1);
      }
    }));
    setVan(null);
    if (fallas) setError(`${fallas} no se pudieron correr. Vuelve a intentarlo en un momento.`);
    router.refresh();
  }

  return <div>
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="primary" loading={van !== null} loadingText={`Revisando ${van} de ${OFERTAS.length}`} onClick={() => void correr()}>{corridos.length ? "Revisar otra vez" : "Revisar el motor"}</Button>
      <p className="text-xs text-zinc-500">{van !== null ? "Tarda de uno a dos minutos. Deja esta pantalla abierta." : cuando ? `Última vez: ${new Date(cuando).toLocaleString("es-MX", { timeZone: "America/Mexico_City", dateStyle: "medium", timeStyle: "short" })}.` : "Gasta unos centavos de IA."}</p>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    {corridos.length > 0 && <>
      <ul className="mt-4 divide-y divide-zinc-100">{OFERTAS.map((o) => { const c = de.get(o.id), t = c?.total || 1; return <li key={o.id} className="py-2.5 text-sm">
        <div className="flex justify-between gap-3"><span className="text-zinc-800">{o.nombre}</span><span className="tabular-nums text-zinc-600">{c ? `${Math.round(((c.compra ?? 0) / t) * 100)} sí · ${Math.round(((c.tal_vez ?? 0) / t) * 100)} tal vez · ${Math.round(((c.no ?? 0) / t) * 100)} no` : "—"}</span></div>
        {c && <div className="mt-1.5 flex h-2 overflow-hidden rounded bg-zinc-100"><div className="bg-[#8c6a3b]" style={{ width: `${((c.compra ?? 0) / t) * 100}%` }} /><div className="bg-[#d9c7ab]" style={{ width: `${((c.tal_vez ?? 0) / t) * 100}%` }} /></div>}
      </li>; })}</ul>
      <h3 className="mt-5 text-sm font-semibold text-zinc-900">{mal ? `${mal} ${mal === 1 ? "regla no se cumple" : "reglas no se cumplen"}: hay que ajustar el motor` : reglas.some((r) => r.bien === null) ? "Faltan ofertas por correr" : "El motor tiene lógica"}</h3>
      <ul className="mt-2 space-y-1.5 text-sm text-zinc-700">{reglas.map((r) => <li key={r.texto} className="flex gap-2"><span aria-hidden="true" className={`w-4 shrink-0 font-bold ${r.bien ? "text-emerald-700" : r.bien === false ? "text-red-700" : "text-zinc-400"}`}>{r.bien ? "✓" : r.bien === false ? "✗" : "·"}</span><span>{r.texto}<span className="sr-only">{r.bien ? ": se cumple" : r.bien === false ? ": no se cumple" : ": falta"}</span></span></li>)}</ul>
    </>}
  </div>;
}
