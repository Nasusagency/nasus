import type { Metadata } from "next";
import Link from "next/link";
import { phraseForCta } from "@/lib/acquisition/whatsapp-phrases";
import { MIEMBROS_POR_PLAN } from "@/lib/asistente/core";
import { WA_ASISTENTE_NUMERO } from "@/lib/asistente/giro";
import { funcionesListas } from "@/lib/asistente/disponibilidad";
import { COMPARATIVA, PLANES, celda, conFunciones, PRECIO_BASICA_DEFAULT, PRECIO_LISTA, PRECIO_PRO, PRECIO_PROMAX, descuentoLanzamiento, precioBasicaHoy, type PlanId } from "@/lib/asistente/planes";
import { ANTES_DE_EMPEZAR_EN, FUNCIONES_EN, GRUPOS_EN, PLANES_EN, REGLAS_EN, mxnEn, promocionVigenteEn } from "@/lib/asistente/planes-en";
import Escena, { PasoAnimado } from "@/app/_ui/Escena";
import { ESCENA_PLAN } from "@/lib/asistente/escenas";
import { precioMensual } from "@/lib/asistente/suscripcion";

const TITLE = "Nasus Assistant: run your business from WhatsApp";
const DESCRIPTION = "Track stock, sales, payments and reminders by sending a WhatsApp message, a voice note or a photo. Compare the Basic, Pro and Pro Max plans.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/en", languages: { en: "/en", es: "/asistente/planes" } },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "https://nasus.mx/en", locale: "en_US", type: "website", siteName: "NASUS® Agency", images: ["/og-image.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og-image.png"] },
};

export const revalidate = 3600;

const display = "font-[family-name:var(--font-display)]";

/** Va al bot de ventas del 1602 como prospecto. El `cta` no empieza con «asistente»: eso abriría una prueba en español. */
const enlaceWa = (cta: string) => `https://wa.me/${WA_ASISTENTE_NUMERO}?text=${encodeURIComponent(phraseForCta("comercial", cta))}`;
const GRUPOS = [...new Set(COMPARATIVA.map((f) => f.grupo))];

const PASOS = [
  { dibujo: "chat", titulo: "Tell it what happened", texto: "A message, a voice note or a photo of the receipt. No new app for you or your team." },
  { dibujo: "caja", titulo: "It records it for you", texto: "Stock goes down, the payment is recorded and the balance each customer owes is updated." },
  { dibujo: "grafica", titulo: "Ask, or open the dashboard", texto: "What is running out, who owes you, how the day went. Download it in Excel or PDF." },
] as const;

export default async function EnglishPage() {
  const listas = await funcionesListas();
  const precios: Record<PlanId, number> = { basica: precioBasicaHoy(precioMensual() ?? PRECIO_BASICA_DEFAULT), pro: PRECIO_PRO, promax: PRECIO_PROMAX };
  const promo = promocionVigenteEn();
  return (
    <main lang="en" className="min-h-dvh bg-[#f6f3ec] px-5 py-8 text-[#0d0d14] sm:px-8">
      <PasoAnimado />
      <div className="mx-auto max-w-5xl">
        <nav className="flex items-center justify-between gap-4 text-xs">
          <Link href="/" className={`${display} font-bold tracking-[.2em]`}>NASUS</Link>
          <Link href="/asistente/planes" lang="es" hrefLang="es" className="font-semibold underline underline-offset-4">Español</Link>
        </nav>

        <header className="mt-10 max-w-3xl">
          <p className="text-xs uppercase tracking-[.2em] text-[#94702f]">Nasus Assistant</p>
          <h1 className={`${display} mt-3 text-3xl font-bold leading-tight sm:text-5xl`}>Your business, <span className="inline-block bg-[#00f2ff] px-2">in one message.</span></h1>
          <p className="mt-4 text-sm leading-relaxed text-zinc-700 sm:text-base">Tell it what you sold, what came in and who paid. It keeps your stock, your sales and your customers’ balances up to date, right from WhatsApp.</p>
          <p className="mt-5 rounded-xl border border-[#c4a882] bg-white px-4 py-3 text-sm"><b>Available in Spanish today.</b> Want it in English? Message us and we will let you know when it is ready.</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <a href={enlaceWa("en_general")} target="_blank" rel="noopener" data-wa="comercial" data-cta-location="en_general"
              className="mi-cta mi-press rounded-xl bg-[#0d0d14] px-6 py-3.5 text-sm font-bold text-[#f6f3ec] shadow-[4px_4px_0_#00f2ff] [--mi-brillo:rgba(0,242,255,0.35)]">I want it in English <span aria-hidden="true" className="mi-flecha">→</span></a>
            <Link href="/asistente" className="text-sm font-semibold underline underline-offset-4">Your team speaks Spanish? Try it free for 5 days</Link>
          </div>
        </header>

        <section className="mt-12 grid gap-6 sm:grid-cols-3">
          {PASOS.map((p) => <div key={p.titulo} className="blog-entra group">
            <Escena dibujo={p.dibujo} clave={`en-${p.dibujo}`} className="aspect-video rounded-2xl" />
            <h2 className={`${display} mt-4 text-xl font-bold`}>{p.titulo}</h2>
            <p className="mt-1 text-sm text-zinc-700">{p.texto}</p>
          </div>)}
        </section>

        <h2 className={`${display} mt-14 text-2xl font-bold sm:text-3xl`}>Plans</h2>
        <p className="mt-2 text-sm text-zinc-700">Monthly, in Mexican pesos (MXN), VAT included.{promo && <> <b>{promo.etiqueta}{promo.hasta ? ` until ${promo.hasta}` : ""}.</b></>}</p>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {PLANES.map(({ id }) => { const p = PLANES_EN[id], { bloques, pronto } = conFunciones(p, listas), desc = descuentoLanzamiento(id, precios[id]); return (
            <section key={id} className="blog-entra group flex flex-col rounded-3xl bg-white p-5">
              <Escena dibujo={ESCENA_PLAN[id]} clave={`plan-${id}`} className="-mx-2 -mt-2 mb-5 aspect-[16/8] rounded-2xl" />
              <h3 className={`${display} text-xl font-bold`}>{p.nombre}</h3>
              {desc > 0 && <p className="mt-2 text-xs"><span className="rounded bg-[#c4a882] px-2 py-0.5 font-bold">−{desc}%</span></p>}
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                {desc > 0 && <s className="text-base text-zinc-500 decoration-[#c4a882] decoration-2">{mxnEn(PRECIO_LISTA[id])}</s>}
                <span className="text-3xl font-bold">{mxnEn(precios[id])}</span><span className="text-xs text-zinc-600">a month</span></p>
              <p className="mt-1 text-xs text-zinc-600">{p.para}</p>
              {id !== "basica" && <p className="mt-4 text-sm font-semibold">Everything in {id === "pro" ? "Basic" : "Pro"}, plus:</p>}
              {bloques.map((b) => <div key={b.titulo} className="mt-4">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#007f89]">{b.titulo}</h4>
                <ul className="mt-1 space-y-1.5 text-sm text-zinc-800">{b.items.map((i) => <li key={i}>✓ {i}</li>)}</ul>
              </div>)}
              {pronto.length > 0 && <div className="mt-4">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#94702f]">Coming soon</h4>
                <ul className="mt-1 space-y-1.5 text-sm text-zinc-600">{pronto.map((i) => <li key={i}>○ {i}</li>)}</ul>
              </div>}
              <div className="flex-1" />
              <dl className="mt-4 space-y-1 border-t border-zinc-200 pt-3 text-xs text-zinc-700">
                <div><dt className="inline font-semibold">People: </dt><dd className="inline">{p.personas}</dd></div>
                <div><dt className="inline font-semibold">Support: </dt><dd className="inline">{p.soporte}</dd></div>
              </dl>
              <a href={enlaceWa(`en_${id}`)} target="_blank" rel="noopener" data-wa="comercial" data-cta-location={`en_${id}`}
                className="mi-cta mi-press mt-4 block rounded-xl bg-[#0d0d14] px-4 py-3.5 [--mi-brillo:rgba(0,242,255,0.35)] text-center text-sm font-semibold text-[#f6f3ec]">Ask about {p.nombre} on WhatsApp</a>
            </section>); })}
        </div>

        <section className="mt-14">
          <h2 className={`${display} text-2xl font-bold`}>Compare the plans</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#0d0d14]/15 bg-white">
            <table className="w-full text-xs sm:text-sm">
              <thead><tr className="border-b border-[#0d0d14]/15"><td className="px-3 py-2" />{PLANES.map(({ id }) => <th key={id} scope="col" className={`${display} px-1.5 py-2 text-center sm:px-3`}>{PLANES_EN[id].nombre}</th>)}</tr></thead>
              {GRUPOS.map((g) => <tbody key={g}>
                <tr><th scope="rowgroup" colSpan={4} className="bg-[#f6f3ec] px-3 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wider text-[#94702f]">{GRUPOS_EN[g]}</th></tr>
                {COMPARATIVA.filter((f) => f.grupo === g).map((f) => <tr key={f.funcion} className="border-b border-[#0d0d14]/10">
                  <th scope="row" className="py-2 pl-3 pr-1.5 text-left font-normal">{FUNCIONES_EN[f.funcion]}</th>
                  {PLANES.map(({ id }) => { const c = celda(f, id, listas); return <td key={id} className="px-1.5 py-2 text-center sm:px-3">
                    {c === "si" ? <span className="text-[#007f89]" role="img" aria-label="Included">✓</span> : c === "pronto" ? <span className="text-[11px] text-[#94702f]">Soon</span> : <span className="text-zinc-400" role="img" aria-label="Not included">—</span>}</td>; })}
                </tr>)}
              </tbody>)}
              <tbody><tr><th scope="row" className="px-3 py-2 text-left font-semibold">People</th>{PLANES.map(({ id }) => <td key={id} className="px-1.5 py-2 text-center sm:px-3">{MIEMBROS_POR_PLAN[id]}</td>)}</tr></tbody>
            </table>
          </div>
        </section>

        <section className="mt-14">
          <h2 className={`${display} text-2xl font-bold`}>Before you start from outside Mexico</h2>
          <dl className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {ANTES_DE_EMPEZAR_EN.map((a) => <div key={a.titulo}><dt className="text-sm font-bold">{a.titulo}</dt><dd className="mt-1 text-sm text-zinc-700">{a.texto}</dd></div>)}
          </dl>
        </section>

        <section className="mt-14 rounded-2xl bg-[#0d0d14] p-5 text-[#f6f3ec] sm:p-7">
          <h2 className={`${display} text-lg font-bold`}>The rules, in plain words</h2>
          <ul className="mt-3 space-y-2 text-sm text-zinc-200">{REGLAS_EN.map((r) => <li key={r}>• {r}</li>)}</ul>
        </section>

        <footer className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-600">
          <span>Nasus Agency, Mexico</span>
          <a href="mailto:contacto@nasus.mx" className="underline">contacto@nasus.mx</a>
          <Link href="/privacidad#asistente" hrefLang="es" className="underline">Privacy notice (in Spanish)</Link>
          <Link href="/terminos" hrefLang="es" className="underline">Terms (in Spanish)</Link>
        </footer>
      </div>
    </main>
  );
}
