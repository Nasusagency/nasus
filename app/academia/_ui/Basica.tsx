import type { ReactNode } from "react";
import type { EntregaBasica } from "@/lib/academia/resultado-store";
import { Cabeza, Dato, Ficha, Hoja, Momento, Parte } from "./Hoja";
import { display } from "./Piezas";

/** Cómo le fue, para quien juega en los niveles 1 y 2: lo que se le dio y algo para probar. Lo completo ni siquiera llega a su celular. */
export default function Basica({ h, pie }: { h: EntregaBasica; pie?: ReactNode }) {
  const c = h.convivio, datos = [[h.decisiones, h.decisiones === 1 ? "decisión tuya" : "decisiones tuyas"], [c.minutos, "minutos hablando con tu equipo"], [c.personas, c.personas === 1 ? "persona con la que te juntaste" : "personas con las que te juntaste"]].filter(([n]) => n);
  return <Hoja><Cabeza h={h} rotulo="Cómo te fue" />
    {datos.length > 0 && <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 print:mt-5 print:grid-cols-3">{datos.map(([n, t]) => <Dato key={t} n={n}>{t}</Dato>)}</ul>}
    {h.logros.length > 0 ? <Parte titulo="Lo que se te dio"><ul className="mt-4 grid gap-4 lg:grid-cols-3 print:gap-3">{h.logros.map((x) => <Ficha key={x.f} nombre={x.nombre}>{x.dice && <p className="mt-2 text-base leading-relaxed">{x.dice}</p>}{x.momento && <Momento x={x.momento} />}</Ficha>)}</ul></Parte>
      : <p className="mt-10 rounded-2xl border border-[var(--r)] p-5 text-lg leading-relaxed">Esta vez no alcanzó para contarte mucho. Si juegas otra, aquí sale lo que se te dio.</p>}
    {h.meta && <Parte titulo="Lo que tú querías cambiar"><p className="mt-3 max-w-2xl text-lg leading-relaxed">{h.meta.texto}.{h.meta.hizo > 0 && ` ${h.meta.hizo === 1 ? "Una vez" : `${h.meta.hizo} veces`} dijiste que lo hiciste.`}</p></Parte>}
    {h.prueba && <Parte titulo="Para probar esta semana"><p className={`${display} mt-4 max-w-2xl border-l-4 border-[var(--m)] pl-5 text-2xl font-bold leading-snug`}>{h.prueba}</p></Parte>}
    <footer className="mt-12 border-t border-[var(--r)] pt-5 text-sm leading-relaxed text-[var(--s)] print:hidden"><p>Esto es lo básico. El resultado completo es para que lo platiques con tu mamá, tu papá o tu tutor. Si ya eres mayor de edad, pídeselo a quien les guió.</p><p className="mt-2">Se borra el {h.borra}. Si lo quieres guardar, guárdalo en PDF.</p>{pie}</footer>
  </Hoja>;
}
