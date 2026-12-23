"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { leerFlujo } from "@/app/simulador/leer";
import { FRENOS, cambio } from "@/lib/asistente/opinion";
import { MAX_MENSAJE, MIN_CLIENTES, NOMBRE_DECISION, type DecisionCliente, type ResultadoClientes } from "@/lib/asistente/opinion-simulador";

type Paso = { t: "clientes"; n: number } | { t: "voto"; i: number; d: DecisionCliente; m: string } | { t: "resumiendo" } | { t: "fin"; resultado: ResultadoClientes };
const ORDEN: DecisionCliente[] = ["compra", "pregunta", "ignora", "no"];
const TONO: Record<DecisionCliente, string> = { compra: "text-[#00f2ff]", pregunta: "text-[#c4a882]", ignora: "text-zinc-400", no: "text-zinc-500" };
const VACIAS: Record<DecisionCliente, number> = { compra: 0, pregunta: 0, ignora: 0, no: 0 };
const display = "font-[family-name:var(--font-display)]";

/** El WhatsApp que piensas mandar, contestado por personas simuladas a partir de tus propios clientes. */
export default function ConTusClientes({ token, clientes, restantes, negocio, bloqueado }: { token: string; clientes: number; restantes: number; negocio: string; bloqueado: boolean }) {
  const [mensaje, setMensaje] = useState("");
  const [enviado, setEnviado] = useState("");
  const [corriendo, setCorriendo] = useState(false);
  const [cuenta, setCuenta] = useState(VACIAS);
  const [dichos, setDichos] = useState<Array<{ i: number; d: DecisionCliente; m: string }>>([]);
  const [paso, setPaso] = useState("");
  const [error, setError] = useState("");
  const [r, setR] = useState<ResultadoClientes | null>(null);
  const [antes, setAntes] = useState<ResultadoClientes | null>(null);
  const control = useRef<AbortController | null>(null);
  const chat = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useEffect(() => () => control.current?.abort(), []);
  useEffect(() => { chat.current?.scrollTo({ top: chat.current.scrollHeight, behavior: "smooth" }); }, [dichos]);

  async function simular(texto: string) {
    control.current?.abort();
    const ac = new AbortController(), c = { ...VACIAS };
    control.current = ac;
    const previo = r;
    setMensaje(texto); setEnviado(texto); setCorriendo(true); setError(""); setCuenta(VACIAS); setDichos([]); setR(null); setPaso("Mandando el mensaje…");
    await leerFlujo<Paso>(`/api/asistente/${token}/opinion`, { accion: "simular", mensaje: texto }, (x) => {
      if (ac.signal.aborted) return;
      if (x.t === "clientes") setPaso(`${x.n} clientes simulados lo están leyendo`);
      else if (x.t === "voto") { c[x.d]++; setCuenta({ ...c }); if (x.m) setDichos((l) => [...l, { i: x.i, d: x.d, m: x.m }].slice(-40)); }
      else if (x.t === "resumiendo") setPaso("Juntando lo que contestaron…");
      else if (x.t === "error") { setError(x.mensaje); setCorriendo(false); setR(previo); }
      else { setR(x.resultado); setAntes(previo); setCorriendo(false); router.refresh(); }
    }, ac.signal);
  }

  if (clientes < MIN_CLIENTES) return <div className="rounded-2xl border border-dashed border-white/15 p-5 text-sm leading-relaxed text-zinc-300">
    <p><b className="text-[#f6f3ec]">Te faltan {MIN_CLIENTES - clientes} clientes por leer.</b> Con {MIN_CLIENTES} ya puedes escribir el mensaje de un producto nuevo y ver cómo te contestarían personas hechas a partir de los tuyos. Con menos, el resultado sería pura suerte.</p>
    <div role="img" aria-label={`${clientes} de ${MIN_CLIENTES}`} className="mt-3 h-2 max-w-sm overflow-hidden rounded bg-white/10"><div className="h-full bg-[#00f2ff]" style={{ width: `${(clientes / MIN_CLIENTES) * 100}%` }} /></div>
  </div>;

  const vista = r ? r.conteos : cuenta, mejora = r && antes ? cambio({ total: r.clientes, bien: r.conteos.compra, neutral: 0, mal: 0 }, { total: antes.clientes, bien: antes.conteos.compra, neutral: 0, mal: 0 }, "bien") : null;
  return <div className="space-y-5">
    {!bloqueado && <form onSubmit={(e) => { e.preventDefault(); void simular(mensaje.trim()); }} className="rounded-2xl border border-white/[.08] bg-white/[.02] p-4 sm:p-5">
      <label className="block"><span className="mb-2 block text-sm text-zinc-300">Escribe el WhatsApp que les mandarías, con lo que ofreces y el precio.</span>
        <textarea value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={MAX_MENSAJE} rows={4} required placeholder="Hola 👋 Desde el lunes tenemos caja de fruta para la oficina: 5 kg, lavada y picada, a $320 con entrega incluida. ¿Te aparto una?" className="w-full resize-none rounded-lg border border-white/15 bg-white/[.04] px-3 py-3 text-base leading-snug text-[#f6f3ec] placeholder:text-zinc-500 focus:border-[#00f2ff] focus:outline-none" /></label>
      <div className="mt-3 flex flex-wrap items-center gap-4"><button disabled={corriendo || !restantes || mensaje.trim().length < 15} className="mi-tecla mi-cta min-h-12 rounded-xl px-6 font-bold">Ver qué contestan <span aria-hidden="true" className="mi-flecha">→</span></button>
        <span className="text-xs text-zinc-400">{clientes} clientes · te quedan {restantes} simulaciones este mes · no se le manda a nadie</span></div>
      {error && <p role="alert" className="mt-3 text-sm text-[#ffb4a8]">{error}</p>}
    </form>}

    {(corriendo || r) && <div className="nt-entra grid gap-5 lg:grid-cols-[22rem_1fr]">
      <div className="flex h-[26rem] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0b141a]">
        <p className="shrink-0 border-b border-white/10 bg-white/[.04] px-4 py-3 text-xs text-zinc-300">{negocio} · respuestas simuladas</p>
        <div ref={chat} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 text-[13px] leading-snug">
          <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-xl rounded-tr-sm bg-[#005c4b] px-3 py-2">{enviado}</p>
          {(r ? r.frases.map((f, i) => ({ i, d: f.d, m: f.dice })) : dichos).map((d) => <p key={`${d.i}-${d.m}`} className="nt-entra w-fit max-w-[85%] rounded-xl rounded-tl-sm bg-[#202c33] px-3 py-2">{d.m}</p>)}
        </div>
      </div>
      <div className="space-y-4">
        <div className="grid grid-cols-4 gap-2 text-center" aria-hidden={corriendo}>{ORDEN.map((d) => <div key={d}><p className={`font-pixel text-3xl tabular-nums sm:text-5xl ${TONO[d]}`}>{vista[d]}</p><p className="mt-1 text-[11px] leading-tight text-zinc-300">{NOMBRE_DECISION[d]}</p></div>)}</div>
        {corriendo ? <p role="status" className="text-center text-sm text-zinc-400"><span aria-hidden="true" className="mi-anillo mr-2" />{paso}</p> : r && <>
          {antes && <p className="rounded-xl border border-[#00f2ff]/40 bg-[#00f2ff]/[.06] p-3 text-sm">Antes lo pedían {antes.conteos.compra} de {antes.clientes}; ahora {r.conteos.compra} de {r.clientes}. <span className="text-zinc-400">{mejora === "sube" ? "La mejora es clara." : mejora === "baja" ? "Bajó de forma clara: quédate con el anterior." : "La diferencia es chica: pudo ser suerte."}</span></p>}
          <h3 className={`${display} text-2xl font-bold leading-tight`}>{r.resumen?.titular ?? `${r.conteos.compra} de ${r.clientes} lo pedirían.`}</h3>
          <p className="text-sm text-zinc-400">Por el tamaño del grupo, lo pedirían entre {r.rango[0]} y {r.rango[1]} de cada 100.{r.molestos > 0 && ` A ${r.molestos} les cayó mal recibirlo.`}{r.porAnimo && ` Le contestan ${r.porAnimo.contentos.si} de ${r.porAnimo.contentos.n} de los que venían contentos y ${r.porAnimo.resto.si} de ${r.porAnimo.resto.n} de los demás.`}</p>
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            {r.resumen && r.resumen.preguntas.length > 0 && <div><h4 className="font-semibold text-[#c4a882]">Ten lista la respuesta a</h4><ul className="mt-2 space-y-1.5 text-zinc-200">{r.resumen.preguntas.map((p) => <li key={p}>{p}</li>)}</ul></div>}
            {r.frenos.length > 0 && <div><h4 className="font-semibold text-[#c4a882]">Qué los frena</h4><ul className="mt-2 space-y-1.5 text-zinc-200">{r.frenos.slice(0, 4).map((f) => <li key={f.freno} className="flex justify-between gap-3"><span>{FRENOS[f.freno]}</span><span className="tabular-nums text-zinc-400">{f.n}</span></li>)}</ul></div>}
          </div>
          {r.resumen?.mensaje && !bloqueado && <div className="rounded-2xl bg-[#f6f3ec] p-4 text-sm text-[#0d0d14]"><h4 className={`${display} font-bold`}>Mándalo mejor así</h4><ul className="mt-1 space-y-0.5 text-xs text-zinc-700">{r.resumen.cambiar.map((x) => <li key={x}>→ {x}</li>)}</ul><p className="mt-3 whitespace-pre-wrap rounded-xl bg-white p-3 leading-snug">{r.resumen.mensaje}</p><div className="mt-3 flex flex-wrap gap-3"><button type="button" onClick={() => setMensaje(r.resumen!.mensaje)} className="mi-press min-h-11 rounded-lg border border-[#0d0d14]/30 px-4 font-semibold">Editarlo</button>{!/\[[^\]]+\]/.test(r.resumen.mensaje) && <button type="button" disabled={!restantes} onClick={() => void simular(r.resumen!.mensaje)} className="mi-press min-h-11 rounded-lg bg-[#0d0d14] px-4 font-semibold text-[#f6f3ec] disabled:opacity-50">Probarlo otra vez</button>}</div></div>}
          <p className="text-xs text-zinc-500">Son personas simuladas con la forma de ser de tus clientes: orienta, no garantiza ventas. Antes de mandárselo a todos, pruébalo con pocos que sí te dieron permiso.</p>
        </>}
      </div>
    </div>}
  </div>;
}
