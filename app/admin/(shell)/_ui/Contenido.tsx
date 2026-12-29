import Link from "next/link";
import { chipClassName } from "./Chip";

/** Las seis pantallas de contenido: qué hace cada una y cómo pasar de una a otra. */
export const CONTENIDO = [
  { href: "/admin/audiencia", nombre: "Audiencia", papel: "Quién entró y qué hizo" },
  { href: "/admin/recorrido", nombre: "Asistente", papel: "Hasta dónde llegan en /asistente" },
  { href: "/admin/articulos", nombre: "Blog", papel: "Lo que se publica" },
  { href: "/admin/noticiero", nombre: "Noticiero", papel: "Lo que se reparte por WhatsApp" },
  { href: "/admin/buscador", nombre: "Google", papel: "Con qué búsquedas te encuentran" },
  { href: "/admin/laberinto", nombre: "Laberinto", papel: "Qué hacen los robots de IA" },
] as const;

export default function EncabezadoContenido({ actual, children }: { actual: (typeof CONTENIDO)[number]["href"]; children: React.ReactNode }) {
  const p = CONTENIDO.find((c) => c.href === actual)!;
  return <header className="mb-6">
    <nav aria-label="Contenido" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
      {CONTENIDO.map((c) => <Link key={c.href} href={c.href} aria-current={c.href === actual ? "page" : undefined} className={`${chipClassName(c.href === actual)} shrink-0`}>{c.nombre}</Link>)}
    </nav>
    <h1 className="text-2xl font-semibold text-zinc-950">{p.nombre}: {p.papel.charAt(0).toLowerCase() + p.papel.slice(1)}</h1>
    <p className="mt-1 max-w-3xl text-sm leading-6 text-zinc-600">{children}</p>
  </header>;
}
