import SoloUnaParte from "@/app/asistente/_ui/SoloUnaParte";
import type { Metadata } from "next";
import Link from "next/link";
import { funcionesListas } from "@/lib/asistente/disponibilidad";
import { PLANES, COMPARATIVA, celda, conFunciones, PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX, PRECIO_LISTA, promocionVigente, descuentoLanzamiento, precioBasicaHoy, REGLAS, mxn } from "@/lib/asistente/planes";
import BarraLanzamiento from "../BarraLanzamiento";
import Escena, { PasoAnimado } from "@/app/_ui/Escena";
import { ESCENA_MANUAL, ESCENA_PLAN, RECORRIDO } from "@/lib/asistente/escenas";
import { MANUAL, MANUAL_RUTA } from "@/lib/asistente/manual";
import { precioMensual } from "@/lib/asistente/suscripcion";
import { WA_ASISTENTE_NUMERO } from "@/lib/asistente/giro";
import { SIMULACIONES_MES } from "@/lib/simulador/planes";
import { MIEMBROS_POR_PLAN } from "@/lib/asistente/core";

export const metadata: Metadata = {
  title: { absolute: "Precios y planes de Nasus Assistant, CRM por WhatsApp" },
  description: "Cuánto cuesta Nasus Assistant: planes Básica, Pro y Pro Max en pesos al mes, qué incluye cada uno y las reglas de la prueba de 5 días.",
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
  const producto = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Nasus Assistant",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, WhatsApp",
    url: "https://nasus.mx/asistente",
    description: "CRM con IA por WhatsApp: inventario, ventas, cobros, clientes y recordatorios por texto, audio o foto.",
    inLanguage: "es-MX",
    publisher: { "@id": "https://nasus.mx/#organizacion" },
    offers: PLANES.map((p) => ({ "@type": "Offer", name: p.nombre, price: String(precios[p.id]), priceCurrency: "MXN", url: "https://nasus.mx/asistente/planes" })),
  };
  return (
    <main className="min-h-dvh bg-[#f6f3ec] px-5 py-8 text-[#0d0d14] sm:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(producto).replace(/</g, "\\u003c") }} />
      <PasoAnimado />
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-4">
          <Link href="/asistente" className="text-xs uppercase tracking-[.2em] text-[#94702f]">← Nasus Assistant</Link>
          <Link href="/en" lang="en" hrefLang="en" className="text-xs font-semibold underline underline-offset-4">English</Link>
        </div>
        <header className="blog-sube mt-6 sm:mt-10">
          <h1 className={`${display} text-4xl font-bold leading-none text-balance sm:text-6xl`}>Elige cómo quieres crecer</h1>
          <p className="mt-4 max-w-xl text-zinc-700 sm:text-lg">Empiezas con 5 días de prueba, sea cual sea el plan. Cancelas cuando quieras.</p>
        </header>
        <BarraLanzamiento className="mt-5" />

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLANES.map((p) => { const { bloques, pronto } = conFunciones(p, listas); return (
            <section key={p.id} className="blog-entra group flex flex-col rounded-3xl bg-white p-5">
              <Escena dibujo={ESCENA_PLAN[p.id]} clave={`plan-${p.id}`} className="-mx-2 -mt-2 mb-5 aspect-[16/8] rounded-2xl" />
              <h2 className={`${display} text-2xl font-bold`}>{p.nombre}</h2>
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
                <div><dt className="inline font-semibold">Alta: </dt><dd className="inline">{p.conEquipo ? "empiezas tú mismo y, si quieres, la configuramos contigo" : "tú mismo, en 3 minutos"}</dd></div>
              </dl>
              <Link href={`/asistente?registro=1&plan=${p.id}`} className="mi-cta mi-press mt-4 block rounded-xl bg-[#0d0d14] px-4 py-3.5 text-center text-sm font-semibold text-[#f6f3ec] [--mi-brillo:rgba(0,242,255,0.35)]">
                Contratar {p.nombre} · 5 días gratis <span aria-hidden="true" className="mi-flecha">→</span>
              </Link>
              <p className="mt-1 text-center text-[11px] text-zinc-500">Después {mxn(precios[p.id])} al mes. Pagas con tarjeta o Link, PayPal o Mercado Pago; cancelas cuando quieras.</p>
              {p.conEquipo && <a href={enlaceLlamada(p.nombre)} target="_blank" rel="noopener" data-wa="comercial" data-cta-location={`planes_${p.id}`}
                className="mi-press mt-3 block rounded-xl border border-[#0d0d14]/30 px-4 py-2.5 text-center text-sm font-semibold">Que te lo mostremos por WhatsApp</a>}
            </section>
          ); })}
        </div>

        <section className="mt-16">
          <h2 className={`${display} text-3xl font-bold sm:text-4xl`}>Mira lo que hace</h2>
          <div className="mt-8 grid gap-x-6 gap-y-6 sm:grid-cols-2 sm:gap-y-12 lg:grid-cols-3">
            {RECORRIDO.flatMap((id) => MANUAL.filter((a) => a.id === id)).map((a) => <article key={a.id} className="blog-entra group relative flex items-start gap-4 sm:block">
              <Escena dibujo={ESCENA_MANUAL[a.id]} clave={a.id} transicion={a.id} className="aspect-square w-24 shrink-0 rounded-xl sm:aspect-video sm:w-full sm:rounded-2xl" />
              <div className="min-w-0 sm:mt-4">
                <p className="text-xs text-zinc-600">{a.plan ? `Desde ${PLANES.find((p) => p.id === a.plan)?.nombre}` : "En todos los planes"}{a.depende && !listas.has(a.depende) && <span className="text-[#94702f]"> · Pronto</span>}</p>
                <h3 className={`${display} mt-1 text-lg font-bold leading-snug sm:text-xl`}><a href={`${MANUAL_RUTA}#${a.id}`} className="after:absolute after:inset-0 after:rounded-2xl"><span className="blog-titulo">{a.titulo}</span></a></h3>
                <p className="mt-1.5 text-sm leading-6 text-zinc-700 max-sm:line-clamp-3">{a.resumen}</p>
              </div>
            </article>)}
          </div>
        </section>

        <section className="mt-16">
          <h2 className={`${display} text-3xl font-bold sm:text-4xl`}>Compara los planes</h2>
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

        <section className="mt-12 flex flex-col gap-4 rounded-3xl bg-[#0d0d14] p-6 text-[#f6f3ec] sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className={`${display} text-lg font-bold`}>¿No sabes si se va a vender? Pregúntales antes.</h2>
            <p className="mt-1 max-w-xl text-sm text-zinc-300">Los tres planes traen el simulador: 200 personas simuladas opinan de tu producto, tu precio o dos versiones ({SIMULACIONES_MES.basica}, {SIMULACIONES_MES.pro} y {SIMULACIONES_MES.promax} al mes).</p></div>
          <Link href="/asistente/simulador" className="mi-press shrink-0 rounded-xl border border-[#00f2ff]/60 px-4 py-3 text-center text-sm font-semibold text-[#00f2ff]">Cómo funciona</Link>
        </section>

        <div className="mt-12 rounded-3xl bg-[#0d0d14] text-[#f6f3ec]"><SoloUnaParte lugar="planes" /></div>

        <section className="mt-12 rounded-3xl bg-[#0d0d14] p-6 text-[#f6f3ec]">
          <h2 className={`${display} text-lg font-bold`}>Las reglas, claras</h2>
          <ul className="mt-3 space-y-2 text-sm text-zinc-200">{REGLAS.map((r) => <li key={r}>• {r}</li>)}</ul>
        </section>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/asistente" className="mi-cta mi-press rounded-xl bg-[#0d0d14] px-6 py-3.5 text-sm font-semibold text-[#f6f3ec] [--mi-brillo:rgba(0,242,255,0.35)]">Empezar 5 días gratis <span aria-hidden="true" className="mi-flecha">→</span></Link>
          <Link href="/privacidad#asistente" className="text-xs text-zinc-500 underline">Aviso de privacidad</Link>
        </div>
      </div>
    </main>
  );
}
