"use client";

import { CIUDADES, ENCARGOS, NOMBRE_D, SURTIDOS, deQueEsD, leerDistribuidora, mundoDeD, type EncargoId } from "@/lib/academia/distribuidora-mundo";
import Dibujo from "../_ui/Dibujo";
import Lugar from "../_ui/Lugar";
import { Tecla, campo, display } from "../_ui/Piezas";
import { Parte, al, boton, chico } from "./Empresa";

/** Lo que va escogiendo quien guía para la distribuidora. Se manda tal cual; el servidor lo vuelve a revisar. */
export type BorradorD = { tipo: "distribuidora"; giro: string; cosas: string; clientes: string; art: "los" | "las"; lugar: string; donde: string; problema: EncargoId };
export const EMPIEZA_CON_D: BorradorD = { tipo: "distribuidora", giro: "medicinas", cosas: "", clientes: "", art: "las", lugar: "guadalajara", donde: "", problema: "desorden" };

/** Qué reparte, en qué ciudad y cómo la encuentran. Arriba se ve cómo va quedando. */
export function ArmaDistribuidora({ b, pon, color, nombre }: { b: BorradorD; pon: (x: BorradorD) => void; color: string; nombre: string }) {
  const e = leerDistribuidora(b), x = mundoDeD(b, ""), va = (y: Partial<BorradorD>) => pon({ ...b, ...y }), como = nombre.trim() || NOMBRE_D;
  return <div className="grid gap-7" style={{ "--club": color } as React.CSSProperties}>
    <div className="grid items-center overflow-hidden rounded-2xl border border-white/10 sm:grid-cols-2"><Lugar c={{ lugar: b.lugar, clima: x.clima, dibujo: x.dibujo, cosas: "cajas", bodega: true }} color={color} nombre={como} aficion={b.problema === "clientes" ? 18 : 45} animo={b.problema === "cansados" ? 18 : 50} />
      <div className="flex flex-wrap items-center justify-between gap-4 p-4"><div className="min-w-0"><p className={`${display} text-2xl font-bold leading-tight`}>{como}</p><p className="text-base text-zinc-300">{e ? deQueEsD(e) : "Di qué reparte, a quién y en dónde."}</p><p className={chico}>{ENCARGOS.find((p) => p.id === b.problema)!.cuenta}</p></div>
        <Tecla tono="noche" onClick={() => va({ giro: al(SURTIDOS).id, lugar: al(CIUDADES).id, problema: al(ENCARGOS).id })}>Sorpréndeme</Tecla></div></div>
    <Parte titulo="¿Qué reparten?"><div className="grid gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">{[...SURTIDOS.map((g) => [g.id, g.cosas, `para ${g.clientes}`, g.dibujo] as const), ["otro", "otra cosa", "tú lo escribes", "caja"] as const].map(([id, n, a, d]) => <button key={id} type="button" aria-pressed={b.giro === id} onClick={() => va({ giro: id })} className={`${boton(b.giro === id)} flex items-center gap-3 !p-3`}><Dibujo id={d} className="h-9 w-9 shrink-0" /><span className="min-w-0"><span className="block first-letter:uppercase">{n}</span><span className="block text-xs font-normal text-zinc-400">{a}</span></span></button>)}</div>
      {b.giro === "otro" && <div className="mi-entra mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto]"><label className={chico}>Qué, en plural<input value={b.cosas} maxLength={24} onChange={(y) => va({ cosas: y.target.value })} placeholder="lentes" className={`${campo} mt-1`} /></label>
        <label className={chico}>A quién le venden, en plural<input value={b.clientes} maxLength={24} onChange={(y) => va({ clientes: y.target.value })} placeholder="ópticas" className={`${campo} mt-1`} /></label>
        <label className={chico}>Se dice<select value={b.art} onChange={(y) => va({ art: y.target.value as "los" | "las" })} className={`${campo} mt-1`}><option value="las">las {b.clientes.trim() || "…"}</option><option value="los">los {b.clientes.trim() || "…"}</option></select></label>
        <p className={`${chico} sm:col-span-3`}>Algo que quepa en cajas. Sin marcas ni nombres de empresas o personas.</p></div>}</Parte>
    <Parte titulo="¿En qué ciudad?"><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[...CIUDADES.map((l) => [l.id, l.ciudad] as const), ["otro", "Otra"] as const].map(([id, n]) => <button key={id} type="button" aria-pressed={b.lugar === id} onClick={() => va({ lugar: id })} className={`${boton(b.lugar === id)} p-3 first-letter:uppercase`}>{n}</button>)}</div>
      {b.lugar === "otro" && <label className={`mi-entra mt-4 block max-w-sm ${chico}`}>Cuál<input value={b.donde} maxLength={24} onChange={(y) => va({ donde: y.target.value })} placeholder="Zamora" className={`${campo} mt-1`} /></label>}</Parte>
    <Parte titulo="¿Cómo la encuentran?"><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{ENCARGOS.map((p) => <button key={p.id} type="button" aria-pressed={b.problema === p.id} onClick={() => va({ problema: p.id })} className={`${boton(b.problema === p.id)} p-3 !text-base`}>{p.nombre}<span className="mt-1 block text-sm font-normal text-zinc-400">{p.cuenta}</span></button>)}</div></Parte>
  </div>;
}
