import type { Metadata } from "next";
import Link from "next/link";
import { PLANES, PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX, PRECIO_LISTA, promocionVigente, descuentoLanzamiento, precioBasicaHoy, REGLAS, mxn } from "@/lib/asistente/planes";
import BarraLanzamiento from "../BarraLanzamiento";
import { precioMensual } from "@/lib/asistente/suscripcion";

export const metadata: Metadata = {
  title: "Planes de Nasus Assistant",
  description: "Básica, Pro y Pro Max: qué incluye cada plan, soporte, personas y reglas de la prueba de 5 días.",
  alternates: { canonical: "/asistente/planes" },
};

const display = "font-[family-name:var(--font-display)]";

export const revalidate = 3600;

/** El «tríptico»: detalle completo de los tres planes y sus reglas. Se llega desde el registro y los mensajes del asistente. */
export default function PlanesAsistente() {
  const precios = { basica: precioBasicaHoy(precioMensual() ?? PRECIO_BASICA_DEFAULT), pro: PRECIO_PRO, promax: PRECIO_PROMAX };
  return (
    <main className="min-h-dvh bg-[#f6f3ec] px-5 py-8 text-[#0d0d14] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/asistente" className="text-xs uppercase tracking-[.2em] text-[#94702f]">← Nasus Assistant</Link>
        <h1 className={`${display} mt-3 text-3xl font-bold sm:text-4xl`}>Elige cómo quieres crecer</h1>
        <p className="mt-2 max-w-xl text-sm text-zinc-700">Empiezas con 5 días de prueba, sea cual sea el plan. Cancelas cuando quieras.</p>
        <BarraLanzamiento className="mt-5" />

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLANES.map((p) => (
            <section key={p.id} className="flex flex-col rounded-2xl border border-[#0d0d14]/20 bg-white p-5">
              <h2 className={`${display} text-xl font-bold`}>{p.nombre}</h2>
              {descuentoLanzamiento(p.id, precios[p.id]) > 0 && <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded bg-[#c4a882] px-2 py-0.5 font-bold text-[#0d0d14]">−{descuentoLanzamiento(p.id, precios[p.id])}%</span>
                <span className="font-semibold uppercase tracking-wide text-[#94702f]">{promocionVigente()?.etiqueta}</span></p>}
              <p className="mt-1 flex items-baseline gap-2">
                {descuentoLanzamiento(p.id, precios[p.id]) > 0 && <span className="text-lg text-zinc-400 line-through decoration-[#c4a882] decoration-2">{mxn(PRECIO_LISTA[p.id])}</span>}
                <span className="text-3xl font-bold">{mxn(precios[p.id])}</span><span className="text-xs text-zinc-500">al mes</span></p>
              <p className="mt-1 text-xs text-zinc-500">{p.para}</p>
              <ul className="mt-4 space-y-2 text-sm text-zinc-800">{p.incluye.map((i) => <li key={i}>✓ {i}</li>)}</ul>
              {p.proximamente.length > 0 && <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94702f]">Llega pronto</p>
                <ul className="mt-2 space-y-2 text-sm text-zinc-500">{p.proximamente.map((i) => <li key={i}>○ {i}</li>)}</ul>
              </div>}
              <div className="flex-1" />
              <dl className="mt-4 space-y-1 border-t border-zinc-200 pt-3 text-xs text-zinc-600">
                <div><dt className="inline font-semibold">Personas: </dt><dd className="inline">{p.personas}</dd></div>
                <div><dt className="inline font-semibold">Soporte: </dt><dd className="inline">{p.soporte}</dd></div>
                <div><dt className="inline font-semibold">Alta: </dt><dd className="inline">{p.conEquipo ? "la configuramos contigo durante tu prueba" : "tú mismo, en 3 minutos"}</dd></div>
              </dl>
              <Link href={`/asistente?registro=1&plan=${p.id}`} className="mt-4 block rounded-lg bg-[#0d0d14] px-4 py-3 text-center text-sm font-semibold text-[#f6f3ec]">
                Contratar {p.nombre} · 5 días gratis
              </Link>
              <p className="mt-1 text-center text-[11px] text-zinc-500">Después {mxn(precios[p.id])} al mes. Pagas con tarjeta o PayPal; cancelas cuando quieras.</p>
            </section>
          ))}
        </div>

        <section className="mt-8 rounded-2xl bg-[#0d0d14] p-5 text-[#f6f3ec]">
          <h2 className={`${display} text-lg font-bold`}>Las reglas, claras</h2>
          <ul className="mt-3 space-y-2 text-sm text-zinc-200">{REGLAS.map((r) => <li key={r}>• {r}</li>)}</ul>
        </section>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/asistente" className="rounded-lg bg-[#0d0d14] px-6 py-3 text-sm font-semibold text-[#f6f3ec]">Empezar 5 días gratis</Link>
          <Link href="/privacidad#asistente" className="text-xs text-zinc-500 underline">Aviso de privacidad</Link>
        </div>
      </div>
    </main>
  );
}
