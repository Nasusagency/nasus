/* eslint-disable @next/next/no-html-link-for-pages -- <a> normal a propósito: cada visita es una petición completa (sin prefetch), así el registro ve lo mismo para personas y agentes. */
import Logo from "@/app/_components/Logo";
import { GUIA_BASE } from "@/lib/guia/routes";
import TemaGuia from "./TemaGuia";
import { CLAVE_TEMA } from "@/lib/guia/tema";

/**
 * Marco común de la guía. Enlaces con <a> normal (no next/link) a propósito:
 * cada página es una petición completa, igual para personas y agentes, y no
 * hay prefetch que infle el registro.
 */
const SITIO_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://nasus.mx/#sitio",
  url: "https://nasus.mx",
  name: "Nasus",
  inLanguage: "es-MX",
  potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: "https://nasus.mx/buscar?q={search_term_string}" }, "query-input": "required name=search_term_string" },
};

// Aplica el tema guardado antes de pintar, para que no parpadee en negro.
const TEMA_INICIAL = `try{if(localStorage.getItem(${JSON.stringify(CLAVE_TEMA)})==="dia")document.currentScript.parentElement.classList.add("theme-light","guia-blanco")}catch(e){}`;

/** `ancho`: contenedor amplio para el blog; la guía y la investigación siguen angostas. */
export default function GuiaFrame({ children, ancho = false }: { children: React.ReactNode; ancho?: boolean }) {
  const caja = ancho ? "max-w-6xl" : "max-w-3xl";
  return <div data-guia-marco className="min-h-screen bg-[#050508] text-white" suppressHydrationWarning>
    <script dangerouslySetInnerHTML={{ __html: TEMA_INICIAL }} />
    <header className="border-b border-zinc-900 px-5 py-5 sm:px-8">
      <div className={`mx-auto flex ${caja} items-center justify-between gap-4`}>
        <a href="/" aria-label="Nasus, inicio"><span className="guia-solo-noche"><Logo height={30} tone="dark" /></span><span className="guia-solo-dia"><Logo height={30} tone="light" /></span></a>
        <nav aria-label="Guía" className="flex items-center gap-3 text-sm text-zinc-400 sm:gap-5">
          <a href={GUIA_BASE} className="transition-colors hover:text-white">Guía</a>
          <a href="/articulos" className="transition-colors hover:text-white">Blog</a>
          <a href="/buscar" className="transition-colors hover:text-white">Buscar</a>
          <a href="/contacto" className="transition-colors hover:text-white max-sm:hidden">Contacto</a>
          <TemaGuia />
        </nav>
      </div>
    </header>
    <main className={`mx-auto ${caja} py-10 sm:py-14 ${ancho ? "px-5 sm:px-8 xl:px-0" : "px-5 sm:px-8"}`}>{children}</main>
    {/* Le dice a buscadores y agentes que el sitio tiene búsqueda y cómo usarla. */}
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITIO_LD) }} />
    <footer className="border-t border-zinc-900 px-5 py-8 sm:px-8">
      <div className={`mx-auto flex ${caja} flex-col gap-3 text-xs text-zinc-600 sm:flex-row sm:justify-between`}>
        <span>© NASUS® Agency · nasus.mx</span>
        <nav aria-label="Información legal" className="flex gap-4"><a href="/" className="hover:text-zinc-400">Sitio principal</a><a href="/contacto" className="hover:text-zinc-400">Contacto</a><a href="/privacidad" className="hover:text-zinc-400">Privacidad</a><a href="/llms.txt" className="hover:text-zinc-400">llms.txt</a></nav>
      </div>
    </footer>
  </div>;
}
