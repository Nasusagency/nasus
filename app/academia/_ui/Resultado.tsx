import type { ReactNode } from "react";
import { DIAS, semanaDe } from "@/lib/academia/dias";
import type { Entrega } from "@/lib/academia/resultado-store";
import Dilema from "./Dilema";
import { Cabeza, Dato, Ficha, Hoja, Momento, Parte, plural } from "./Hoja";

/**
 * El resultado completo de una persona. Es la misma hoja para quien guía, para su mamá, su papá o su tutor y para quien ya es mayor de
 * edad: solo cambia la voz. En los niveles 1 y 2, quien juega solo ve `Basica`.
 */

/** No, a medias o sí: se distingue por el dibujo, no por el color. */
const CUADRO = ["M0 0h8v8H0zM1 1v6h6V1z", "M0 0h8v8H0zM4 1v6h3V1z", "M0 0h8v8H0z"], QUE = ["no", "a medias", "sí"];
const Cuadro = ({ n, chico = false }: { n: 0 | 1 | 2; chico?: boolean }) => <svg viewBox="0 0 8 8" shapeRendering="crispEdges" fill="currentColor" fillRule="evenodd" aria-hidden="true" className={`shrink-0 ${chico ? "h-3 w-3" : "h-4 w-4"} ${n ? "text-[var(--m)]" : "text-[var(--s)]"}`}><path d={CUADRO[n]} /></svg>;
type Tarjeta = Entrega["fuertes"][number];
/** Qué, con qué frase, cuántas veces y un momento que lo demuestra. */
const Prueba = ({ x, children }: { x: Tarjeta; children?: ReactNode }) => <Ficha nombre={x.nombre} lado={`${x.si} de ${x.veces}`}><p className="mt-2 text-base leading-relaxed">{x.dice}</p>{x.momento && <Momento x={x.momento} />}{children}</Ficha>;

/** Cosas contadas, de la que más salió a la que menos. Sin barras: no es una meta. */
const Cuentas = ({ titulo, de, pie }: { titulo: string; de: Entrega["peso"]; pie?: string | null }) => <div><h3 className="text-base font-bold">{titulo}</h3><ul className="mt-2">{de.map((x) => <li key={x.texto} className="flex items-baseline justify-between gap-4 border-t border-[var(--r)] py-2 text-base leading-snug"><span>{x.texto}</span><span className="font-pixel shrink-0 text-sm text-[var(--s)]">{plural(x.veces, "vez", "veces")}</span></li>)}</ul>{pie && <p className="mt-1 border-t border-[var(--r)] pt-2 text-base leading-snug text-[var(--s)]">{pie}</p>}</div>;

const cuenta = (x: Entrega["lineas"][number]) => ([[x.si, "sí"], [x.medias, "a medias"], [x.veces - x.si - x.medias, "no"]] as const).filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(", ");

export default function Resultado({ h, numeros = false, pie }: { h: Entrega; /** Solo para quien guía: el número de 0 a 100. En un boletón se leería como calificación. */ numeros?: boolean; pie?: ReactNode }) {
  const d = (tu: string, su: string) => (h.voz === "tu" ? tu : su), c = h.convivio, chico = h.dias > DIAS.length, rejilla = { gridTemplateColumns: `repeat(${h.dias}, minmax(0, 1fr))` };
  // Si todavía no se sabe nada, solo lo que ya empezó: diez renglones de «no se dio la ocasión» no dicen nada.
  const faltan = h.faltan.filter((x) => h.lineas.length || x.van);
  return <Hoja><Cabeza h={h} rotulo={d("Cómo te fue", "Cómo le fue en el juego")} programa={`${h.programa}. Edición ${h.edicion} de la historia.`} />
    <p className="mt-7 max-w-3xl text-lg leading-relaxed print:mt-5 print:text-base">{h.voz === "su" && <>{h.club.nombre} {h.cuenta} A {h.apodo} le tocó {h.cargo}: cada quien sabía cosas que los demás no, y para decidir algo tenían que juntarse a hablar. </>}Esto dice lo que {d("hiciste en el juego, no cómo eres", "hizo en el juego, no cómo es")}. No es una calificación ni una prueba psicológica.</p>
    {h.decisiones > 0 && <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 print:mt-5 print:grid-cols-4">
      <Dato n={h.decisiones}>{h.decisiones === 1 ? "decisión" : "decisiones"}</Dato>
      <Dato n={c.minutos}>minutos en junta{c.minLlamadas > 0 && ` y ${c.minLlamadas} más en llamadas`}</Dato>
      <Dato n={c.juntas}>{c.juntas === 1 ? "junta" : "juntas"}{c.personas > 0 && ` con ${plural(c.personas, "persona", "personas")}`}{c.juntas > 0 && (c.deFrente === c.juntas ? ", de frente" : c.deFrente ? `, ${c.deFrente} de frente` : ", por llamada")}</Dato>
      <Dato n={c.llego}>{c.llego === 1 ? "día" : "días"} que {d("llegaste", "llegó")}, de{"\u00a0"}{c.dias}</Dato></ul>}
    {h.nota && <Parte titulo="Nota de quien guía"><p className="mt-3 max-w-3xl whitespace-pre-line text-lg leading-relaxed print:text-base">{h.nota}</p></Parte>}
    {h.decisiones > 0 && <Parte titulo={d("En qué situación decidías", "En qué situación decidía")}><ul className="mt-3 grid max-w-3xl gap-1.5 text-base leading-relaxed"><li>{h.puesto}</li>{h.situacion.map((x) => <li key={x}>{x}</li>)}</ul></Parte>}

    {h.lineas.length > 0 ? <>
      <div className="grid gap-x-8 lg:grid-cols-2 print:grid-cols-2 print:gap-x-5">
        <Parte titulo={h.mejor}><ul className="mt-4 grid gap-4 print:gap-3">{h.fuertes.map((x) => <Prueba key={x.f} x={x} />)}</ul></Parte>
        {h.practicar.length > 0 && <Parte titulo="Para practicar"><ul className="mt-4 grid gap-4 print:gap-3">{h.practicar.map((x) => <Prueba key={x.f} x={x}>
          <p className="mt-4 text-base leading-relaxed"><b className="block text-sm text-[var(--s)]">{d("Para ti", `Para ${h.apodo}`)}</b>{x.hazlo}</p>
          {h.voz === "su" && <p className="mt-3 text-base leading-relaxed"><b className="block text-sm text-[var(--s)]">En casa</b>{x.casa}</p>}</Prueba>)}</ul></Parte>}
      </div>
      {h.dilemas.length > 0 && <Parte titulo={d("Una decisión de cada semana", "Para platicar: ¿tú qué harías?")}><p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--s)] print:hidden">{d("Escoge qué harías hoy y compáralo con lo que votaste.", `Escoge primero y después ves qué votó ${h.apodo}. No hay respuesta correcta.`)}</p><div className="mt-5 grid gap-5 print:mt-3 print:gap-3">{h.dilemas.map((x) => <Dilema key={x.id} d={x} apodo={h.apodo} voz={h.voz} abierto={numeros} />)}</div></Parte>}
      <Parte titulo="Todo lo que se midió">
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--s)]">Cada cuadro es una vez que {d("te", "le")} tocó decidir. Las rondas de un mismo juego cuentan como una sola.</p>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">{([2, 1, 0] as const).map((n) => <span key={n} className="inline-flex items-center gap-2"><Cuadro n={n} />{["No", "A medias", "Sí"][n]}</span>)}</p>
        <div className="mt-5 border-t-2 border-[var(--r)] sm:grid sm:grid-cols-[minmax(0,1fr)_20rem] sm:gap-x-8 print:grid print:grid-cols-[minmax(0,1fr)_16rem]"><span /><p aria-hidden="true" className="grid py-2 text-center text-sm text-[var(--s)]" style={rejilla}>{chico && Array.from({ length: semanaDe(h.dias) }, (_, i) => <span key={`s${i}`} className="border-l border-[var(--r)] first:border-l-0" style={{ gridColumn: `span ${Math.min(DIAS.length, h.dias - i * DIAS.length)}` }}>Semana {i + 1}</span>)}{Array.from({ length: h.dias }, (_, i) => <span key={i} title={DIAS[i % DIAS.length]}>{DIAS[i % DIAS.length][0]}</span>)}</p></div>
        <ul>{h.lineas.map((x) => <li key={x.f} className="border-t border-[var(--r)] py-4 sm:grid sm:grid-cols-[minmax(0,1fr)_20rem] sm:items-center sm:gap-x-8 print:grid print:grid-cols-[minmax(0,1fr)_16rem] print:py-2">
          <div><div className="flex flex-wrap items-baseline justify-between gap-x-4 sm:justify-start"><h3 className="text-base font-bold">{x.nombre}</h3><p className="text-base">{x.etiqueta}{numeros && <span className="font-pixel ml-3 text-sm text-[var(--s)]">{x.valor} de 100</span>}</p></div>
            <p className="mt-1 text-sm leading-relaxed text-[var(--s)]">{cuenta(x)}. {plural(x.decisiones, "decisión", "decisiones")} en {plural(x.dias, "día", "días")}.</p>{x.semanas && <p className="mt-1 text-sm leading-relaxed text-[var(--s)]">{x.semanas}</p>}{x.cambio && <p className="mt-1 text-sm font-bold">{x.cambio}</p>}</div>
          <div aria-hidden="true" className="mt-3 grid sm:mt-0 print:mt-0" style={rejilla}>{Array.from({ length: h.dias }, (_, i) => <span key={i} className={`flex min-h-8 flex-wrap content-center items-center justify-center border-l border-[var(--r)] first:border-l-0 ${chico ? "gap-0.5" : "gap-1"}`}>{x.puntos.filter((y) => y.dia === i + 1).map((y, k) => <span key={k} title={`${y.que}: ${QUE[y.nivel]}`}><Cuadro n={y.nivel} chico={chico} /></span>)}</span>)}</div></li>)}</ul>
      </Parte></> : <p className="mt-10 rounded-2xl border border-[var(--r)] p-5 text-lg leading-relaxed">{h.decisiones ? "Todavía son pocas decisiones para decir algo con seguridad. Con más días jugados sale aquí." : d("No llegaste a ninguna sesión, así que no hay nada que contar.", "No llegó a ninguna sesión, así que no hay nada que contar.")}</p>}

    {faltan.length > 0 && <Parte titulo="Todavía no alcanza para saberlo"><dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2 print:grid-cols-2">{faltan.map((x) => <div key={x.f} className="break-inside-avoid"><dt className="text-base font-bold">{x.nombre}</dt><dd className="text-sm leading-relaxed text-[var(--s)]">{x.pista}</dd></div>)}</dl></Parte>}
    {h.diario.length > 0 && <Parte titulo="Día por día"><ul className="mt-4">{h.diario.map((x) => <li key={x.dia} className="grid gap-x-6 gap-y-2 border-t border-[var(--r)] py-4 sm:grid-cols-[9rem_minmax(0,1fr)] print:grid-cols-[9rem_minmax(0,1fr)] print:gap-y-1 print:py-1.5"><h3 className="text-base font-bold">{x.dia}</h3><ul className="grid gap-2 print:gap-1.5">{x.votos.map((y) => <li key={y.en} className="text-base leading-snug"><span className="block text-sm text-[var(--s)]">{y.en}</span>{y.texto}</li>)}{x.momentos.map((y) => <li key={y.texto + y.en} className="flex gap-3 text-base leading-snug"><span className="mt-[3px]"><Cuadro n={y.bien ? 2 : 0} chico /></span><span>{y.en && <span className="block text-sm text-[var(--s)]">{y.en}</span>}{y.texto}</span></li>)}</ul></li>)}</ul></Parte>}
    {(h.peso.length > 0 || h.quiso.length > 0) && <Parte titulo={d("Dicho por ti", `Dicho por ${h.apodo}`)} className="break-inside-avoid"><div className="mt-4 grid gap-x-8 gap-y-6 sm:grid-cols-2 print:grid-cols-2">
      {h.peso.length > 0 && <Cuentas titulo={d("Qué pesó más cuando votaste", "Qué pesó más cuando votó")} de={h.peso} />}{h.quiso.length > 0 && <Cuentas titulo={d("Qué cambiarías al terminar el día", "Qué cambiaría al terminar el día")} de={h.quiso} pie={h.fue} />}</div></Parte>}
    {h.jefe && <Parte titulo={d("Con Don Rubén", "Con su jefe en el juego")} className="break-inside-avoid"><ul className="mt-4 grid max-w-3xl gap-2 text-base leading-relaxed">{h.jefe.dice.map((x) => <li key={x}>{x}</li>)}</ul><p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--s)]">{h.jefe.sirve}</p></Parte>}
    {h.casa.length > 0 && <Parte titulo="Antes de platicarlo" className="break-inside-avoid"><ol className="mt-4 grid max-w-3xl gap-3 text-lg leading-relaxed print:gap-2 print:text-base print:leading-snug">{h.casa.map((x) => <li key={x} className="border-l-4 border-[var(--m)] pl-4">{x}</li>)}</ol></Parte>}
    {h.decisiones > 0 && <Parte titulo="Hasta dónde llega esto" className="break-inside-avoid"><ul className="mt-3 grid max-w-3xl gap-1.5 text-base leading-relaxed text-[var(--s)]">{h.limites.map((x) => <li key={x}>{x}</li>)}</ul></Parte>}
    <footer className="mt-12 border-t border-[var(--r)] pt-5 text-sm leading-relaxed text-[var(--s)] print:hidden"><p>Se borra el {h.borra}. {d("Si lo quieres guardar, guárdalo en PDF.", "Si lo quieren guardar, guárdenlo en PDF.")}</p>{pie}</footer>
  </Hoja>;
}
