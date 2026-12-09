/* eslint-disable @next/next/no-html-link-for-pages -- <a> normal a propósito, igual que el resto de la guía: cada visita es una petición completa. */
import type { Metadata } from "next";
import { headers } from "next/headers";
import { after } from "next/server";
import GuiaFrame from "@/app/guia/GuiaFrame";
import { MAX_CONSULTA, buscarGuia, limpiarConsulta } from "@/lib/guia/busqueda";
import { guiaHref } from "@/lib/guia/routes";
import { clientIp, cleanRef, logVisit } from "@/lib/guia/log";

/** Dinámica: lee la consulta y los headers para registrar la búsqueda. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Buscar en la guía · Nasus",
  description: "Busca en la guía de Nasus: servicios, Nasus Assistant, precios, casos y contacto.",
  alternates: { canonical: "/buscar" },
  // Los resultados dependen de lo que escribe el visitante: no se indexan.
  robots: { index: false, follow: true },
};

type SP = Promise<Record<string, string | string[] | undefined>>;

const SUGERENCIAS = [
  "¿Cuánto cuesta un agente de WhatsApp?",
  "Inventario por WhatsApp para mi tienda",
  "¿Cuánto tarda un proyecto?",
  "Agente de IA para una clínica",
];

export default async function BuscarPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const raw = typeof sp.q === "string" ? sp.q : Array.isArray(sp.q) ? sp.q[0] : "";
  // Lo que se muestra en la caja es lo que escribió la persona (recortado); lo que se guarda, la versión limpia.
  const escrita = (raw ?? "").slice(0, MAX_CONSULTA);
  const consulta = limpiarConsulta(raw);
  const resultados = consulta ? buscarGuia(raw ?? "") : [];

  const h = await headers();
  after(() => logVisit({
    path: "/buscar",
    status: 200,
    origen: "busqueda",
    userAgent: h.get("user-agent"),
    ip: clientIp(h),
    ref: cleanRef(typeof sp.ref === "string" ? sp.ref : null),
    referer: h.get("referer"),
    consulta,
  }));

  return <GuiaFrame>
    <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">Buscar en la guía</h1>
    <p className="mt-3 text-base text-zinc-400">Escribe tu pregunta como la harías a una persona.</p>
    <form action="/buscar" method="get" role="search" className="mt-8 flex gap-2">
      <label htmlFor="q" className="sr-only">Pregunta</label>
      <input id="q" name="q" type="search" defaultValue={escrita} maxLength={MAX_CONSULTA} placeholder="¿Cuánto cuesta un agente de WhatsApp?"
        className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-[15px] text-white placeholder:text-zinc-600 focus:border-[#c4a882] focus:outline-none" />
      <button type="submit" className="rounded-lg bg-[#c4a882] px-5 py-3 text-sm font-semibold text-[#050508]">Buscar</button>
    </form>
    <p className="mt-2 text-xs text-zinc-600">No escribas datos personales: guardamos las preguntas, sin correos ni teléfonos, para mejorar esta guía.</p>

    {consulta ? <section className="mt-10">
      <h2 className="font-mono text-[11px] uppercase tracking-[.2em] text-[#c4a882]">{resultados.length ? `${resultados.length} ${resultados.length === 1 ? "página" : "páginas"}` : "Sin resultados"}</h2>
      {resultados.length ? <ul className="mt-5 space-y-5">{resultados.map((n) => <li key={n.slug}>
        <a href={`${guiaHref(n.slug)}?ref=buscar`} className="group block"><span className="text-base text-zinc-100 underline-offset-4 group-hover:text-[#c4a882] group-hover:underline">{n.title}</span><span className="mt-1 block text-sm text-zinc-500">{n.summary}</span></a>
      </li>)}</ul> : <p className="mt-4 text-sm text-zinc-400">No encontramos una página para esa pregunta. Puedes revisar la <a href="/guia?ref=buscar" className="underline">guía completa</a> o escribirnos en <a href="/contacto?ref=buscar" className="underline">contacto</a>.</p>}
    </section> : <section className="mt-10">
      <h2 className="font-mono text-[11px] uppercase tracking-[.2em] text-[#c4a882]">Preguntas frecuentes</h2>
      <ul className="mt-5 space-y-3">{SUGERENCIAS.map((s) => <li key={s}><a href={`/buscar?q=${encodeURIComponent(s)}&ref=buscar`} className="text-zinc-200 underline-offset-4 hover:text-[#c4a882] hover:underline">{s}</a></li>)}</ul>
    </section>}
  </GuiaFrame>;
}
