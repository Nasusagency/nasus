/* eslint-disable @next/next/no-html-link-for-pages -- páginas de contenido con <a> normales, como la guía. */
import type { ReactNode } from "react";

/** Marco sobrio para artículos de negocios clientes: el autor es el negocio, Nasus solo aloja. */
export default function Marco({ negocio, href, children }: { negocio: string; href?: string; children: ReactNode }) {
  return <div className="min-h-screen bg-[#050508] text-zinc-200">
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
      <p className="font-mono text-[11px] uppercase tracking-[.2em] text-[#c4a882]">{href ? <a href={href} className="hover:underline">{negocio}</a> : negocio}</p>
      {children}
      <footer className="mt-14 border-t border-zinc-900 pt-6 font-mono text-[11px] text-zinc-600">Publicado por {negocio} con <a href="/asistente" className="underline-offset-4 hover:underline">Nasus Assistant</a>.</footer>
    </main>
  </div>;
}

export const ESTILO_ARTICULO = "mt-8 space-y-4 text-base leading-7 text-zinc-300 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-zinc-100 [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-zinc-100 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_strong]:text-zinc-100 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5";
/** Markdown sin enlaces ni imágenes (el texto ya viene saneado; esto es la segunda barrera). */
export const SIN_ENLACES = ["a", "img", "script", "iframe"];
