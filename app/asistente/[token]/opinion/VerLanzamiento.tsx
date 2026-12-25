import { NOMBRE_LECTURA, type EstadoSenal, type Fuente, type Lanzamiento, type Lectura, type ResultadoLanzamiento } from "@/lib/asistente/lanzamiento";
import { pesos } from "@/lib/simulador/core";

const display = "font-[family-name:var(--font-display)]";
const TONO: Record<Lectura, string> = { buenas_senales: "border-[#1f9d9a] bg-[#1f9d9a]/10", falta_confirmar: "border-[#c4a882] bg-[#c4a882]/10", todavia_no: "border-[#d9623b] bg-[#d9623b]/10" };
const SENAL: Record<EstadoSenal, { signo: string; dice: string; color: string }> = {
  a_favor: { signo: "✓", dice: "A favor", color: "bg-[#1f9d9a] text-black" }, en_contra: { signo: "✕", dice: "En contra", color: "bg-[#d9623b] text-black" }, falta: { signo: "?", dice: "Por confirmar", color: "bg-zinc-600 text-white" },
};
const Cita = ({ f }: { f?: Fuente }) => f ? <a href={f.url} target="_blank" rel="noopener noreferrer nofollow" className="text-xs text-[#7fe0d6] underline underline-offset-2">{new URL(f.url).hostname.replace(/^www\./, "")}</a> : null;
const Bloque = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => <section className="rounded-2xl border border-white/[.08] bg-white/[.02] p-4 text-sm leading-relaxed text-zinc-300 sm:p-5"><h4 className={`${display} mb-2 text-base font-bold text-[#f6f3ec]`}>{titulo}</h4>{children}</section>;

/** El estudio de lanzamiento ya hecho: primero la lectura, luego por qué, luego las pruebas de cada parte. */
export default function VerLanzamiento({ r, l }: { r: ResultadoLanzamiento; l: Lanzamiento }) {
  const { mensajes: m, mercado, simulado: s } = r, lectura = NOMBRE_LECTURA[r.lectura];
  const max = Math.max(l.precio ?? 0, ...(mercado?.competidores.map((c) => c.precio) ?? [0]));
  return <div className="space-y-4">
    <div className={`rounded-2xl border-2 p-5 ${TONO[r.lectura]}`}><p className="text-xs text-zinc-300">{l.producto}{l.precio !== null && ` · ${pesos(l.precio)}`}</p><h3 className={`${display} mt-1 text-2xl font-bold leading-tight text-[#f6f3ec]`}>{lectura.titulo}</h3><p className="mt-1 text-sm text-zinc-200">{lectura.texto}</p></div>

    <ul className="grid gap-2 sm:grid-cols-2">{r.senales.map((x) => <li key={x.titulo} className="flex gap-3 rounded-xl border border-white/[.08] p-3 text-sm"><span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-bold ${SENAL[x.estado].color}`}>{SENAL[x.estado].signo}</span><p className="leading-snug text-zinc-300"><b className="text-[#f6f3ec]">{x.titulo}</b> <span className="text-xs text-zinc-500">{SENAL[x.estado].dice}</span><br />{x.texto}</p></li>)}</ul>

    <Bloque titulo="Lo que sigue"><ol className="space-y-2">{r.pasos.map((p, i) => <li key={p} className="flex gap-3"><span className="font-pixel text-xl leading-none text-[#00f2ff]">{i + 1}</span>{p}</li>)}</ol></Bloque>

    <div className="grid gap-4 lg:grid-cols-2">
      <Bloque titulo="En tus mensajes">
        {!m ? <p>No hubo mensajes que revisar.</p> : <>
          <p>{m.clientes ? `${m.clientes} de ${m.leidos} clientes lo pidieron.` : `Ninguno de ${m.leidos} clientes lo pidió.`}</p>
          {m.frases.map((f) => <p key={f} className="mt-2 border-l-2 border-[#00f2ff] pl-3 text-zinc-200">«{f}»</p>)}
          {m.quienes.some((q) => q.contacto) && <details className="mt-3"><summary className="min-h-9 cursor-pointer font-semibold text-[#c4a882]">A quién contestarle primero</summary><ul className="mt-2 space-y-1.5">{m.quienes.filter((q) => q.contacto).map((q) => <li key={q.contacto} className="flex justify-between gap-3"><span>{q.pide}</span><a href={`https://wa.me/${q.contacto}`} target="_blank" rel="noopener noreferrer" className="shrink-0 underline underline-offset-2">…{q.contacto!.slice(-4)}</a></li>)}</ul></details>}
        </>}
        {r.parecidos.length > 0 && <p className="mt-3 text-zinc-400">Parecido que ya vendes (60 días): {r.parecidos.slice(0, 3).map((p) => `${p.nombre}, ${p.unidades.toLocaleString("es-MX")}${p.vendido ? ` (${pesos(p.vendido)})` : ""}`).join("; ")}.</p>}
      </Bloque>
      <Bloque titulo={s.base === "clientes" ? "Cómo contestarían tus clientes" : "Cómo contestaría la gente"}>
        <p>{s.si} de {s.n} {s.informes ? "pedirían informes o irían a verlo" : "lo pedirían"} y {s.duda} {s.base === "clientes" ? "preguntan algo" : "lo dudan"}. Por el tamaño del grupo, entre {s.rango[0]} y {s.rango[1]} de cada 100.</p>
        {s.frenos.length > 0 && <p className="mt-2 text-zinc-400">Los frena: {s.frenos.map((f) => `${f.nombre.toLowerCase()} (${f.n})`).join(", ")}.</p>}
        <ul className="mt-3 space-y-1.5">{s.frases.slice(0, 5).map((f, i) => <li key={i} className={`w-fit max-w-full rounded-xl rounded-tl-sm border-l-2 bg-[#202c33] px-3 py-1.5 text-[#f6f3ec] ${f.si ? "border-[#00f2ff]" : "border-zinc-600"}`}>{f.texto}</li>)}</ul>
        <p className="mt-3 text-xs text-zinc-500">{s.base === "clientes" ? "Personas simuladas con la forma de ser de tus clientes." : "Personas simuladas con datos de la ENIGH 2024 del INEGI. Con 30 clientes leídos, contestan los tuyos."}</p>
      </Bloque>
    </div>

    <Bloque titulo="En el mercado">
      {!mercado ? <p>No encontré datos confiables en internet para esto. Pregunta el precio en tres lugares donde compra tu cliente.</p> : <>
        {mercado.competidores.length > 0 && <ul className="space-y-2.5">
          {l.precio !== null && <li><div className="flex justify-between gap-3 font-semibold text-[#f6f3ec]"><span>Tú: {l.producto}</span><span className="tabular-nums">{pesos(l.precio)}</span></div><div className="mt-1 h-2 rounded bg-white/[.06]"><div className="h-full rounded bg-[#00f2ff]" style={{ width: `${(l.precio / max) * 100}%` }} /></div></li>}
          {[...mercado.competidores].sort((a, b) => a.precio - b.precio).map((c, i) => <li key={i}><div className="flex justify-between gap-3"><span><b className="text-zinc-100">{c.vende}</b>: {c.producto} <Cita f={mercado.fuentes[c.fuente]} /></span><span className="tabular-nums">{pesos(c.precio)}</span></div><div className="mt-1 h-2 rounded bg-white/[.06]"><div className="h-full rounded bg-[#6b6b76]" style={{ width: `${(c.precio / max) * 100}%` }} /></div></li>)}
        </ul>}
        {([["Hacia dónde va", mercado.interes], ["Ten cuidado con", mercado.riesgos]] as const).map(([t, l]) => l.length > 0 && <div key={t} className="mt-4"><h5 className="font-semibold text-[#c4a882]">{t}</h5><ul className="mt-1 space-y-1.5">{l.map((x) => <li key={x.texto}>{x.texto} <Cita f={mercado.fuentes[x.fuente]} /></li>)}</ul></div>)}
        <p className="mt-3 text-xs text-zinc-500">Buscado en internet el día del estudio. Los precios cambian: abre la fuente y compara el tamaño.</p>
      </>}
    </Bloque>
    <p className="text-xs text-zinc-500">Este estudio orienta; no garantiza ventas.</p>
  </div>;
}
