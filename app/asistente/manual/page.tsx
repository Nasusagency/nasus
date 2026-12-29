import type { Metadata } from "next";
import Link from "next/link";
import { GRUPOS, MANUAL, RECOMENDACIONES, type Apartado, type Bloque } from "@/lib/asistente/manual";
import { funcionesListas } from "@/lib/asistente/disponibilidad";
import type { FuncionId } from "@/lib/asistente/planes";
import { MODULOS, incluido } from "@/lib/asistente/modulos";
import { PLANES } from "@/lib/asistente/planes";
import { MIEMBROS_POR_PLAN, PRODUCTOS_POR_PLAN } from "@/lib/asistente/core";
import Rayo from "../_ui/Rayo";
import Escena, { PasoAnimado } from "@/app/_ui/Escena";
import { ESCENA_MANUAL } from "@/lib/asistente/escenas";

export const metadata: Metadata = {
  title: { absolute: "Manual de Nasus Assistant: qué hace y cómo usarlo" },
  description: "Todo lo que puede hacer Nasus Assistant: cómo escribirle, inventario, cobros, recordatorios, equipo, vincular tus cuentas sin programar, seguridad y recomendaciones.",
  alternates: { canonical: "/asistente/manual" },
};

const display = "font-[family-name:var(--font-display)]";
const NOMBRE_PLAN = Object.fromEntries(PLANES.map((p) => [p.id, p.nombre])) as Record<string, string>;

function Contenido({ b }: { b: Bloque }) {
  switch (b.tipo) {
    case "p": return <p>{b.texto}</p>;
    case "consejo": return <aside className="rounded-xl border-l-4 border-[#c4a882] bg-[#c4a882]/15 px-4 py-3"><b className="text-[#94702f]">Recomendación:</b> {b.texto}</aside>;
    case "pasos": return <ol className="space-y-2">{b.items.map((t, i) => <li key={t} className="flex gap-3"><span className={`${display} grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#0d0d14] text-xs font-bold text-[#f6f3ec]`}>{i + 1}</span><span className="pt-0.5">{t}</span></li>)}</ol>;
    case "ejemplos": return <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-[.18em] text-zinc-500">Escríbele así</p>
      <div className="flex flex-wrap gap-2">{b.items.map((t) => <span key={t} className="rounded-2xl rounded-bl-sm bg-[#0d0d14] px-3 py-1.5 text-[13px] text-[#f6f3ec]">{t}</span>)}</div>
    </div>;
    case "palabras": return <div className="overflow-x-auto rounded-xl border border-[#0d0d14]/15">
      <table className="w-full text-sm"><tbody>{b.items.map(([k, v]) => <tr key={k} className="border-b border-[#0d0d14]/10 last:border-0">
        <th scope="row" className="whitespace-nowrap px-3 py-2 text-left align-top font-mono text-xs font-bold text-[#007f89]">{k}</th><td className="px-3 py-2">{v}</td>
      </tr>)}</tbody></table>
    </div>;
    case "lista": return <ul className="space-y-1.5">{b.items.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-[#94702f]">—</span><span>{t}</span></li>)}</ul>;
  }
}

function Seccion({ a, listas }: { a: Apartado; listas: ReadonlySet<FuncionId> }) {
  return <section id={a.id} className="blog-entra group scroll-mt-24 border-t border-[#0d0d14]/10 pt-10">
    <Escena dibujo={ESCENA_MANUAL[a.id]} clave={a.id} transicion={a.id} className="mb-5 aspect-[16/7] rounded-2xl" />
    <div className="flex flex-wrap items-center gap-3">
      <h2 className={`${display} text-2xl font-bold tracking-tight`}>{a.titulo}</h2>
      {a.depende && !listas.has(a.depende) && <span className="rounded-full bg-[#0d0d14] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#f6f3ec]">Llega pronto</span>}
      {a.plan && <span className="rounded-full border border-[#0d0d14]/25 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">Desde {NOMBRE_PLAN[a.plan]}</span>}
    </div>
    <p className="mt-3 text-base text-zinc-800">{a.resumen}</p>
    <div className="mt-5 space-y-5 text-[15px] leading-relaxed text-zinc-800">{a.bloques.map((b, i) => <Contenido key={i} b={b} />)}</div>
  </section>;
}

/** Manual público: qué hace, alcance, cómo se usa y cómo vincular cuentas. Mismo texto que la ayuda del tablero. */
export const revalidate = 3600;

export default async function Manual() {
  const listas = await funcionesListas();
  return <main className="min-h-dvh bg-[#f6f3ec] text-[#0d0d14]">
    <PasoAnimado />
    <div aria-hidden="true" className="blog-progreso z-30" />
    <header className="sticky top-0 z-20 border-b border-[#0d0d14]/10 bg-[#f6f3ec]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Link href="/asistente" className={`${display} flex items-center gap-2 text-xs font-bold tracking-[.2em]`}><Rayo relleno className="h-4 w-4 text-[#007f89]" />NASUS ASSISTANT</Link>
        <nav className="flex items-center gap-4 text-xs font-semibold"><Link href="/asistente/planes" className="underline-offset-4 hover:underline">Planes</Link><Link href="/asistente" className="rounded-full bg-[#0d0d14] px-3 py-1.5 text-[#f6f3ec]">Probar gratis</Link></nav>
      </div>
    </header>

    <div className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-20 lg:h-[calc(100dvh-6rem)] lg:overflow-y-auto">
        <details className="group rounded-xl border border-[#0d0d14]/15 bg-white/60 p-3 lg:border-0 lg:bg-transparent lg:p-0" open>
          <summary className={`${display} cursor-pointer list-none text-xs font-bold uppercase tracking-[.2em] text-[#94702f] lg:pointer-events-none`}>Contenido <span className="lg:hidden">▾</span></summary>
          <nav aria-label="Contenido del manual" className="mt-3 space-y-4 text-sm">
            {GRUPOS.map((g) => <div key={g.id}>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{g.nombre}</p>
              <ul className="space-y-0.5">{MANUAL.filter((a) => a.grupo === g.id).map((a) => <li key={a.id}><a href={`#${a.id}`} className="block rounded px-2 py-1 text-zinc-700 hover:bg-[#0d0d14]/5 hover:text-[#0d0d14]">{a.titulo}</a></li>)}</ul>
            </div>)}
            <ul className="space-y-0.5 border-t border-[#0d0d14]/10 pt-3">
              <li><a href="#alcance" className="block rounded px-2 py-1 text-zinc-700 hover:bg-[#0d0d14]/5">Qué incluye cada plan</a></li>
              <li><a href="#recomendaciones" className="block rounded px-2 py-1 text-zinc-700 hover:bg-[#0d0d14]/5">Recomendaciones</a></li>
            </ul>
          </nav>
        </details>
      </aside>

      <article className="min-w-0 max-w-3xl">
        <p className={`${display} text-xs font-bold uppercase tracking-[.25em] text-[#94702f]`}>Manual</p>
        <h1 className={`${display} mt-2 text-4xl font-bold tracking-tight sm:text-5xl`}>Cómo funciona Nasus Assistant</h1>
        <p className="mt-4 max-w-2xl text-lg text-zinc-700">Todo lo que puede hacer, hasta dónde llega y cómo sacarle provecho. Sin tecnicismos: si sabes mandar un WhatsApp, sabes usarlo.</p>
        <div className="mt-10 space-y-10">
          {GRUPOS.map((g) => <div key={g.id} className="space-y-10">
            <p className={`${display} pt-4 text-sm font-bold uppercase tracking-[.25em] text-zinc-500`}>{g.nombre}</p>
            {MANUAL.filter((a) => a.grupo === g.id).map((a) => <Seccion key={a.id} a={a} listas={listas} />)}
          </div>)}

          <section id="alcance" className="scroll-mt-24 border-t border-[#0d0d14]/10 pt-10">
            <h2 className={`${display} text-2xl font-bold tracking-tight`}>Qué incluye cada plan</h2>
            <p className="mt-3 text-zinc-800">Lo que tu plan no incluye aparece con candado en el tablero. Precios y reglas en <Link href="/asistente/planes" className="font-semibold underline underline-offset-4">Planes</Link>.</p>
            <div className="mt-5 overflow-x-auto rounded-xl border border-[#0d0d14]/15 bg-white">
              <table className="w-full min-w-[480px] text-sm">
                <thead><tr className="border-b border-[#0d0d14]/15 text-left"><th className="px-3 py-2">Función</th>{PLANES.map((p) => <th key={p.id} className={`${display} px-3 py-2 text-center`}>{p.nombre}</th>)}</tr></thead>
                <tbody>
                  {MODULOS.map((m) => <tr key={m.id} className="border-b border-[#0d0d14]/10">
                    <td className="px-3 py-2"><b>{m.nombre}</b><span className="block text-xs text-zinc-500">{m.descripcion}</span></td>
                    {PLANES.map((p) => <td key={p.id} className="px-3 py-2 text-center">{incluido(p.id, m.id) ? <span className="text-[#007f89]" aria-label="Incluido">✓</span> : <span className="text-zinc-300" aria-label="No incluido">—</span>}</td>)}
                  </tr>)}
                  <tr className="border-b border-[#0d0d14]/10"><td className="px-3 py-2"><b>Personas con acceso</b></td>{PLANES.map((p) => <td key={p.id} className="px-3 py-2 text-center font-mono">{MIEMBROS_POR_PLAN[p.id]}</td>)}</tr>
                  <tr><td className="px-3 py-2"><b>Productos</b></td>{PLANES.map((p) => <td key={p.id} className="px-3 py-2 text-center font-mono">{PRODUCTOS_POR_PLAN[p.id].toLocaleString("es-MX")}</td>)}</tr>
                </tbody>
              </table>
            </div>
          </section>

          <section id="recomendaciones" className="scroll-mt-24 border-t border-[#0d0d14]/10 pt-10">
            <h2 className={`${display} text-2xl font-bold tracking-tight`}>Recomendaciones</h2>
            <ol className="mt-5 space-y-3 text-[15px] text-zinc-800">{RECOMENDACIONES.map((r, i) => <li key={r} className="flex gap-3"><span className={`${display} font-bold text-[#94702f]`}>{String(i + 1).padStart(2, "0")}</span>{r}</li>)}</ol>
          </section>

          <section className="rounded-2xl bg-[#0d0d14] p-6 text-[#f6f3ec] sm:p-8">
            <h2 className={`${display} flex items-center gap-2 text-xl font-bold`}><Rayo className="h-5 w-5 text-[#00f2ff]" />¿Te quedó una duda?</h2>
            <p className="mt-2 text-sm text-zinc-300">Pregúntale a tu asistente desde el botón de ayuda del tablero, o escríbenos por WhatsApp. Si todavía no lo tienes, pruébalo 5 días gratis.</p>
            <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
              <Link href="/asistente" className="mi-cta mi-press rounded-full bg-[#c4a882] px-5 py-2.5 text-[#0d0d14]">Probar gratis <span aria-hidden="true" className="mi-flecha">→</span></Link>
              <Link href="/asistente/planes" className="mi-press rounded-full border border-white/20 px-5 py-2.5">Ver planes</Link>
            </div>
          </section>
        </div>
      </article>
    </div>
  </main>;
}
