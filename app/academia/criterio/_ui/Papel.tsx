import { display } from "@/app/academia/_ui/Piezas";
import type { Papel as UnPapel } from "@/lib/criterio/caso";

/** Un documento del expediente. Va sobre papel claro: así se distingue lo que dice el caso de lo que escribe cada quien. */
export default function Papel({ p, className = "" }: { p: UnPapel; className?: string }) {
  const titulo = <h2 className={`${display} mt-4 text-balance text-2xl font-bold leading-tight`}>{p.tipo === "correo" ? p.asunto : p.titulo}</h2>;
  return <article className={`rounded-sm bg-[#f6f3ec] p-5 text-[#0d0d14] shadow-[0_18px_40px_rgb(0_0_0/.45)] sm:p-8 print:shadow-none ${className}`}>
    <header className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 border-b-2 border-[#0d0d14] pb-3 text-sm leading-snug"><p><b>{p.de}</b>{p.cargo && <span className="block text-[#5a564c]">{p.cargo}</span>}</p><p className="text-[#5a564c]">{p.cuando}</p></header>
    {titulo}
    {p.tipo === "correo" && p.cuerpo.map((t) => <p key={t} className="mt-4 max-w-prose text-base leading-relaxed sm:text-lg">{t}</p>)}
    {p.tipo === "hoja" && <><dl className="mt-3">{p.renglones.map(([que, cuanto]) => <div key={que} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 border-b border-[#0d0d14]/15 py-2.5 leading-snug"><dt className="min-w-0 flex-1 basis-44 text-base">{que}</dt><dd className="text-base font-bold sm:text-right">{cuanto}</dd></div>)}</dl>{p.nota && <p className="mt-4 max-w-prose text-base leading-relaxed">{p.nota}</p>}</>}
    {p.tipo === "chat" && <ol className="mt-4 grid gap-4">{p.mensajes.map((m, i) => <li key={i} className={p.mensajes[i - 1]?.de === m.de ? "-mt-2" : ""}>{p.mensajes[i - 1]?.de !== m.de && <p className="text-sm font-bold">{m.de}</p>}<p className="mt-1 inline-block max-w-prose rounded-xl rounded-tl-none border border-[#0d0d14]/15 bg-white px-4 py-2.5 text-base leading-relaxed">{m.dice}<span className="ml-3 whitespace-nowrap text-sm text-[#5a564c]">{m.hora}</span></p></li>)}</ol>}
  </article>;
}
