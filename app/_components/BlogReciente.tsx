import Link from "next/link";
import { Portada } from "@/app/articulos/_ui/Portada";
import { fechaLarga, TEMAS } from "@/lib/articulos/core";
import { listarArticulos } from "@/lib/articulos/store";

/** Los tres más recientes del blog en Inicio. Sin prefetch: cada visita se registra como petición completa. */
export default function BlogReciente() {
  const recientes = listarArticulos().slice(0, 3);
  if (!recientes.length) return null;
  return <section aria-labelledby="blog-reciente" className="pb-16 md:pb-24">
    <div className="mx-auto max-w-6xl px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h2 id="blog-reciente" className="font-display text-2xl font-bold text-white md:text-4xl">Lo más reciente del blog</h2>
        <Link href="/articulos" prefetch={false} className="mi-cta font-mono text-sm text-[#c4a882] transition-colors hover:text-[#00f2ff] [--mi-brillo:transparent]">Ver todo <span className="mi-flecha" aria-hidden="true">→</span></Link>
      </div>
      <div className="grid gap-x-6 gap-y-10 md:grid-cols-3">
        {recientes.map((a) => <article key={a.slug} className="group relative">
          <Portada a={a} transicion={false} className="aspect-video rounded-2xl" />
          <p className="mt-4 text-xs text-zinc-500">
            <span className={a.tipo === "noticia" ? "text-[#00f2ff]" : "text-[#c4a882]"}>{a.tipo === "noticia" ? "Noticia" : a.tema ? TEMAS[a.tema] : "Artículo"}</span> · <time dateTime={a.fecha}>{fechaLarga(a.fecha)}</time>
          </p>
          <h3 className="mt-2 font-display text-xl font-bold leading-snug text-white">
            <Link href={`/articulos/${a.slug}`} prefetch={false} className="after:absolute after:inset-0 after:rounded-2xl"><span className="blog-titulo">{a.titulo}</span></Link>
          </h3>
          <p className="mt-2 text-sm leading-6 text-zinc-400">{a.descripcion}</p>
        </article>)}
      </div>
    </div>
  </section>;
}
