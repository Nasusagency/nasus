import type { ReactNode } from "react";
import type { Avance as Datos } from "@/lib/academia/resultado-store";
import Dilema from "./Dilema";
import { Cabeza, Dato, Hoja, Parte, plural } from "./Hoja";

/** Lo que ve quien acompaña a esa persona mientras juega: cuánto ha platicado y una decisión de cada semana. Nada de cómo le va. */
export default function Avance({ h, pie }: { h: Datos; pie?: ReactNode }) {
  const d = (tu: string, su: string) => (h.voz === "tu" ? tu : su), c = h.convivio, minutos = c.minutos + c.minLlamadas;
  return <Hoja><Cabeza h={h} rotulo={d("Cómo vas en el juego", "Cómo va en el juego")} programa={h.programa} />
    <p className="mt-7 max-w-3xl text-lg leading-relaxed">{h.club.nombre} {h.cuenta} {d("Te tocó", `A ${h.apodo} le tocó`)} {h.puesto}</p>
    {h.va > 0 ? <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3"><Dato n={h.va}>{h.va === 1 ? "día" : "días"} de {h.de}</Dato><Dato n={minutos}>{minutos === 1 ? "minuto" : "minutos"} hablando para decidir</Dato><Dato n={c.personas}>{c.personas === 1 ? "persona" : "personas"} con {d("quien te has juntado", "quien se ha juntado")}</Dato></ul>
      : <p className="mt-6 text-lg font-bold">Todavía no empieza.</p>}
    {h.nota && <Parte titulo="Nota de quien guía"><p className="mt-3 max-w-3xl whitespace-pre-line text-lg leading-relaxed">{h.nota}</p></Parte>}
    <Parte titulo={d("Una decisión de cada semana", "Una decisión para platicar")}>{h.dilemas.length ? <><p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--s)]">{d("Escoge qué harías hoy y compáralo con lo que votaste.", `Escoge tú primero. Después ves qué votó ${h.apodo}. No hay respuesta correcta.`)}</p><div className="mt-5 grid gap-5">{h.dilemas.map((x) => <Dilema key={x.id} d={x} apodo={h.apodo} voz={h.voz} />)}</div></>
      : <p className="mt-3 max-w-3xl text-lg leading-relaxed">Al cerrar cada semana sale aquí la decisión más difícil. {d("Podrás ver si hoy decidirías lo mismo.", `Primero escoges tú y después ves qué votó ${h.apodo}.`)}</p>}</Parte>
    <footer className="mt-12 border-t border-[var(--r)] pt-5 text-sm leading-relaxed text-[var(--s)]"><p>Cuando termine el juego, aquí mismo sale el resultado completo. Se borra {plural(h.guarda, "día", "días")} después de la última vez que jueguen.</p>{pie}</footer>
  </Hoja>;
}
