import type { Metadata } from "next";
import Link from "next/link";
import { funcionesListas } from "@/lib/asistente/disponibilidad";
import { PLANES, COMPARATIVA, celda, conFunciones, PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX, PRECIO_LISTA, promocionVigente, descuentoLanzamiento, precioBasicaHoy, REGLAS, mxn } from "@/lib/asistente/planes";
import BarraLanzamiento from "../BarraLanzamiento";
import { precioMensual } from "@/lib/asistente/suscripcion";
import { WA_ASISTENTE_NUMERO } from "@/lib/asistente/giro";
import { MIEMBROS_POR_PLAN } from "@/lib/asistente/core";

export const metadata: Metadata = {
  title: "Planes de Nasus Assistant",
  description: "Básica, Pro y Pro Max: qué incluye cada plan, soporte, personas y reglas de la prueba de 5 días.",
  alternates: { canonical: "/asistente/planes", languages: { es: "/asistente/planes", en: "/en" } },
};

const display = "font-[family-name:var(--font-display)]";

export const revalidate = 3600;

/** Pro y Pro Max se configuran con el equipo: el mensaje va al bot de ventas del 1602 (no dice «probar» ni «demo» para no abrir una prueba de Básica). */
const enlaceLlamada = (nombre: string) =>
  `https://wa.me/${WA_ASISTENTE_NUMERO}?text=${encodeURIComponent(`Hola, me interesa el plan ${nombre} de Nasus Assistant. ¿Me lo pueden mostrar?`)}`;

const GRUPOS = [...new Set(COMPARATIVA.map((f) => f.grupo))];

/** El «tríptico»: detalle completo de los tres planes y sus reglas. Se llega desde el registro y los mensajes del asistente. */
export default async function PlanesAsistente() {
  const listas = await funcionesListas();
  const algoPronto = COMPARATIVA.some((f) => f.depende && !listas.has(f.depende));
  const precios = { basica: precioBasicaHoy(precioMensual() ?? PRECIO_BASICA_DEFAULT), pro: PRECIO_PRO, promax: PRECIO_PROMAX };
  return (
    <main className="min-h-dvh bg-[#f6f3ec] px-5 py-8 text-[#0d0d14] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-4">
          <Link href="/asistente" className="text-xs uppercase tracking-[.2em] text-[#94702f]">← Nasus Assistant</Link>
          <Link href="/en" lang="en" hrefLang="en" className="text-xs font-semibold underline underline-offset-4">English</Link>
        </div>
        <h1 className={`${display} mt-3 text-3xl font-bold sm:text-4xl`}>Elige cómo quieres crecer</h1>
        <p className="mt-2 max-w-xl text-sm text-zinc-700">Empiezas con 5 días de prueba, sea cual sea el plan. Cancelas cuando quieras.</p>
        <BarraLanzamiento className="mt-5" />

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLANES.map((p) => { const { bloques, pronto } = conFunciones(p, listas); return (
            <section key={p.id} className="flex flex-col rounded-2xl border border-[#0d0d14]/20 bg-white p-5">
              <h2 className={`${display} text-xl font-bold`}>{p.nombre}</h2>
              {descuentoLanzamiento(p.id, precios[p.id]) > 0 && <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded bg-[#c4a882] px-2 py-0.5 font-bold text-[#0d0d14]">−{descuentoLanzamiento(p.id, precios[p.id])}%</span>
                <span className="font-semibold uppercase tracking-wide text-[#94702f]">{promocionVigente()?.etiqueta}</span></p>}
              <p className="mt-1 flex items-baseline gap-2">
                {descuentoLanzamiento(p.id, precios[p.id]) > 0 && <span className="text-lg text-zinc-400 line-through decoration-[#c4a882] decoration-2">{mxn(PRECIO_LISTA[p.id])}</span>}
                <span className="text-3xl font-bold">{mxn(precios[p.id])}</span><span className="text-xs text-zinc-500">al mes</span></p>
              <p className="mt-1 text-xs text-zinc-500">{p.para}</p>
              {p.id !== "basica" && <p className="mt-4 text-sm font-semibold">Todo lo de {p.id === "pro" ? "Básica" : "Pro"}, y además:</p>}
              {bloques.map((b) => <div key={b.titulo} className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#007f89]">{b.titulo}</p>
                <ul className="mt-1 space-y-1.5 text-sm text-zinc-800">{b.items.map((i) => <li key={i}>✓ {i}</li>)}</ul>
              </div>)}
              {pronto.length > 0 && <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94702f]">Llega pronto</p>
                <ul className="mt-2 space-y-2 text-sm text-zinc-500">{pronto.map((i) => <li key={i}>○ {i}</li>)}</ul>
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
              <p className="mt-1 text-center text-[11px] text-zinc-500">Después {mxn(precios[p.id])} al mes. Pagas con tarjeta o Link, PayPal o Mercado Pago; cancelas cuando quieras.</p>
              {p.conEquipo && <a href={enlaceLlamada(p.nombre)} target="_blank" rel="noopener" data-wa="comercial" data-cta-location={`planes_${p.id}`}
                className="mt-3 block rounded-lg border border-[#0d0d14]/30 px-4 py-2.5 text-center text-sm font-semibold">Que te lo mostremos por WhatsApp</a>}
            </section>
          ); })}
        </div>

        <section className="mt-8">
          <h2 className={`${display} text-2xl font-bold`}>Compara los planes</h2>
          <p className="mt-1 text-sm text-zinc-700">En lugar de pagar por separado un punto de venta, un CRM y quien te maneje los reportes, todo vive en tu WhatsApp y tu tablero.</p>
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#0d0d14]/15 bg-white">
            <table className="w-full text-xs sm:text-sm">
              <thead><tr className="border-b border-[#0d0d14]/15 text-left"><th className="px-3 py-2" />{PLANES.map((p) => <th key={p.id} className={`${display} px-1.5 py-2 text-center sm:px-3`}>{p.nombre}</th>)}</tr></thead>
              {GRUPOS.map((g) => <tbody key={g}>
                <tr><th colSpan={4} className="bg-[#f6f3ec] px-3 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wider text-[#94702f]">{g}</th></tr>
                {COMPARATIVA.filter((f) => f.grupo === g).map((f) => <tr key={f.funcion} className="border-b border-[#0d0d14]/10">
                  <td className="py-2 pl-3 pr-1.5">{f.funcion}</td>
                  {PLANES.map((p) => { const c = celda(f, p.id, listas); return <td key={p.id} className="px-1.5 py-2 text-center sm:px-3">
                    {c === "si" ? <span className="text-[#007f89]" aria-label="Incluido">✓</span> : c === "pronto" ? <span className="text-[11px] text-[#94702f]">Pronto</span> : <span className="text-zinc-300" aria-label="No incluido">—</span>}</td>; })}
                </tr>)}
              </tbody>)}
              <tbody><tr className="border-t border-[#0d0d14]/15"><td className="px-3 py-2 font-semibold">Personas</td>{PLANES.map((p) => <td key={p.id} className="px-1.5 py-2 text-center sm:px-3">{MIEMBROS_POR_PLAN[p.id]}</td>)}</tr>
                <tr><td className="px-3 py-2 font-semibold">Alta</td>{PLANES.map((p) => <td key={p.id} className="px-1.5 py-2 text-center sm:px-3 text-xs">{p.conEquipo ? "Contigo" : "Tú solo"}</td>)}</tr></tbody>
            </table>
          </div>
          {algoPronto && <p className="mt-2 text-xs text-zinc-500">«Pronto»: ya está construido y se enciende en cuanto quede su conexión externa. Se agrega a tu plan sin costo extra.</p>}
        </section>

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
