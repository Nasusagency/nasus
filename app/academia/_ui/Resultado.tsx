import type { ReactNode } from "react";
import { DIAS } from "@/lib/academia/dias";
import type { Entrega } from "@/lib/academia/resultado-store";
import Cara from "./Cara";
import { Escudo, Rotulo, display } from "./Piezas";

/**
 * El resultado de una persona. Es la misma hoja para ella, para quien guía y para su familia: solo cambia la voz. Se lee en el
 * celular y se imprime en papel blanco. Los colores salen de variables para que la tinta cambie al imprimir.
 */
const ESTILO = `.ac-hoja{--t:#f6f3ec;--s:#a1a1aa;--r:rgb(255 255 255/.14);--m:var(--club,#00f2ff);color:var(--t)}
@media print{@page{margin:14mm}html,body,body :has(.ac-hoja){background:#fff!important;padding:0!important;margin:0!important;max-width:none!important;min-height:0!important}body :has(.ac-hoja)>:not(:has(.ac-hoja)):not(.ac-hoja){display:none!important}.ac-hoja{--t:#0d0d14;--s:#4b4b55;--r:#c9c5ba;--m:#0d0d14;font-size:11pt}.ac-hoja li,.ac-hoja h2{break-inside:avoid}.ac-hoja h2{break-after:avoid}}`;

/** No, a medias o sí: se distingue por el dibujo, no por el color. */
const CUADRO = ["M0 0h8v8H0zM1 1v6h6V1z", "M0 0h8v8H0zM4 1v6h3V1z", "M0 0h8v8H0z"], QUE = ["no", "a medias", "sí"];
const Cuadro = ({ n, chico = false }: { n: 0 | 1 | 2; chico?: boolean }) => <svg viewBox="0 0 8 8" shapeRendering="crispEdges" fill="currentColor" fillRule="evenodd" aria-hidden="true" className={`shrink-0 ${chico ? "h-3 w-3" : "h-4 w-4"} ${n ? "text-[var(--m)]" : "text-[var(--s)]"}`}><path d={CUADRO[n]} /></svg>;
const Parte = ({ titulo, children, className = "" }: { titulo: string; children: ReactNode; className?: string }) => <section className={`mt-12 print:mt-7 ${className}`}><h2 className={`${display} text-balance text-2xl font-bold leading-tight sm:text-3xl print:text-xl`}>{titulo}</h2>{children}</section>;
const Dato = ({ n, children }: { n: ReactNode; children: ReactNode }) => <li className="border-l-4 border-[var(--m)] pl-3"><p className="font-pixel text-3xl tabular-nums print:text-2xl">{n}</p><p className="mt-1 text-sm leading-snug text-[var(--s)]">{children}</p></li>;

type Tarjeta = Entrega["fuertes"][number];
/** Qué, con qué frase, cuántas veces y un momento que lo demuestra. */
const Prueba = ({ x, children }: { x: Tarjeta; children?: ReactNode }) => <li className="rounded-2xl border border-[var(--r)] p-5 print:p-3">
  <div className="flex items-baseline justify-between gap-3"><h3 className="text-lg font-bold leading-tight">{x.nombre}</h3><p className="font-pixel shrink-0 text-base">{x.si} de {x.veces}</p></div>
  <p className="mt-2 text-base leading-relaxed">{x.dice}</p>
  {x.momento && <p className="mt-3 border-l-4 border-[var(--r)] pl-3 text-base leading-snug"><span className="block text-sm text-[var(--s)]">{x.momento.dia}{x.momento.en && `, ${x.momento.en}`}</span>{x.momento.texto}</p>}{children}</li>;

const cuenta = (x: Entrega["lineas"][number]) => ([[x.si, "sí"], [x.medias, "a medias"], [x.veces - x.si - x.medias, "no"]] as const).filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(", ");
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export default function Resultado({ h, numeros = false, pie }: { h: Entrega; /** Solo para quien guía: el número de 0 a 100. En un boletón se leería como calificación. */ numeros?: boolean; pie?: ReactNode }) {
  const d = (tu: string, su: string) => (h.voz === "tu" ? tu : su), c = h.convivio, chico = h.dias > DIAS.length, rejilla = { gridTemplateColumns: `repeat(${h.dias}, minmax(0, 1fr))` };
  // Si todavía no se sabe nada, solo lo que ya empezó: diez renglones de «no se dio la ocasión» no dicen nada.
  const faltan = h.faltan.filter((x) => h.lineas.length || x.van);
  return <article className="ac-hoja"><style>{ESTILO}</style>
    <header className="flex flex-wrap items-center gap-x-6 gap-y-4">
      <span className="relative"><Cara jugador={h.apodo} color={h.club.color} className="h-28 w-28 border-4 border-[var(--m)] sm:h-36 sm:w-36 print:h-24 print:w-24" /><Escudo {...h.club} className="absolute -bottom-3 -right-3 h-14" /></span>
      <div className="min-w-0 flex-1 basis-56"><Rotulo className="print:!text-[var(--s)]">{d("Cómo te fue", "Cómo le fue en el juego")}</Rotulo><h1 className={`${display} mt-1 break-words text-4xl font-bold leading-none sm:text-6xl print:text-4xl`}>{h.apodo}</h1><p className="mt-3 text-lg font-bold leading-snug">{h.cargo}, {h.club.nombre}</p>{h.cuando && <p className="text-base text-[var(--s)]">{h.cuando}</p>}</div>
    </header>
    <p className="mt-7 max-w-3xl text-lg leading-relaxed print:mt-5 print:text-base">{h.voz === "su" && <>{h.club.nombre} {h.cuenta} A {h.apodo} le tocó {h.cargo}: cada quien sabía cosas que los demás no, y para decidir algo tenían que juntarse a hablar. </>}Esto dice lo que {d("hiciste en el juego, no cómo eres", "hizo en el juego, no cómo es")}. No es una calificación ni una prueba psicológica.</p>
    {h.decisiones > 0 && <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 print:mt-5 print:grid-cols-4">
      <Dato n={h.decisiones}>{h.decisiones === 1 ? "decisión" : "decisiones"}</Dato>
      <Dato n={c.minutos}>minutos en junta{c.minLlamadas > 0 && ` y ${c.minLlamadas} más en llamadas`}</Dato>
      <Dato n={c.juntas}>{c.juntas === 1 ? "junta" : "juntas"}{c.personas > 0 && ` con ${plural(c.personas, "persona", "personas")}`}{c.juntas > 0 && (c.deFrente === c.juntas ? ", de frente" : c.deFrente ? `, ${c.deFrente} de frente` : ", por llamada")}</Dato>
      <Dato n={c.llego}>{c.llego === 1 ? "día" : "días"} que {d("llegaste", "llegó")}, de{"\u00a0"}{c.dias}</Dato></ul>}

    {h.lineas.length > 0 ? <>
      <div className="grid gap-x-8 lg:grid-cols-2 print:grid-cols-2 print:gap-x-5">
        <Parte titulo={h.mejor}><ul className="mt-4 grid gap-4 print:gap-3">{h.fuertes.map((x) => <Prueba key={x.f} x={x} />)}</ul></Parte>
        {h.practicar.length > 0 && <Parte titulo="Para practicar"><ul className="mt-4 grid gap-4 print:gap-3">{h.practicar.map((x) => <Prueba key={x.f} x={x}>
          <p className="mt-4 text-base leading-relaxed"><b className="block text-sm text-[var(--s)]">{d("Para ti", `Para ${h.apodo}`)}</b>{x.hazlo}</p>
          {h.voz === "su" && <p className="mt-3 text-base leading-relaxed"><b className="block text-sm text-[var(--s)]">En casa</b>{x.casa}</p>}</Prueba>)}</ul></Parte>}
      </div>
      <Parte titulo="Todo lo que se midió">
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--s)]">Cada cuadro es una vez que {d("te", "le")} tocó decidir. Las rondas de un mismo juego cuentan como una sola.</p>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">{([2, 1, 0] as const).map((n) => <span key={n} className="inline-flex items-center gap-2"><Cuadro n={n} />{["No", "A medias", "Sí"][n]}</span>)}</p>
        <div className="mt-5 border-t-2 border-[var(--r)] sm:grid sm:grid-cols-[minmax(0,1fr)_20rem] sm:gap-x-8 print:grid print:grid-cols-[minmax(0,1fr)_16rem]"><span /><p aria-hidden="true" className="grid py-2 text-center text-sm text-[var(--s)]" style={rejilla}>{Array.from({ length: h.dias }, (_, i) => <span key={i} title={DIAS[i % DIAS.length]}>{DIAS[i % DIAS.length][0]}</span>)}</p></div>
        <ul>{h.lineas.map((x) => <li key={x.f} className="border-t border-[var(--r)] py-4 sm:grid sm:grid-cols-[minmax(0,1fr)_20rem] sm:items-center sm:gap-x-8 print:grid print:grid-cols-[minmax(0,1fr)_16rem] print:py-2">
          <div><div className="flex flex-wrap items-baseline justify-between gap-x-4 sm:justify-start"><h3 className="text-base font-bold">{x.nombre}</h3><p className="text-base">{x.etiqueta}{numeros && <span className="font-pixel ml-3 text-sm text-[var(--s)]">{x.valor} de 100</span>}</p></div>
            <p className="mt-1 text-sm leading-relaxed text-[var(--s)]">{cuenta(x)}. {plural(x.decisiones, "decisión", "decisiones")} en {plural(x.dias, "día", "días")}.</p>{x.cambio && <p className="mt-1 text-sm font-bold">{x.cambio}</p>}</div>
          <div aria-hidden="true" className="mt-3 grid sm:mt-0 print:mt-0" style={rejilla}>{Array.from({ length: h.dias }, (_, i) => <span key={i} className={`flex min-h-8 flex-wrap content-center items-center justify-center border-l border-[var(--r)] first:border-l-0 ${chico ? "gap-0.5" : "gap-1"}`}>{x.puntos.filter((y) => y.dia === i + 1).map((y, k) => <span key={k} title={`${y.que}: ${QUE[y.nivel]}`}><Cuadro n={y.nivel} chico={chico} /></span>)}</span>)}</div></li>)}</ul>
      </Parte></> : <p className="mt-10 rounded-2xl border border-[var(--r)] p-5 text-lg leading-relaxed">{h.decisiones ? "Todavía son pocas decisiones para decir algo con seguridad. Con más días jugados sale aquí." : d("No llegaste a ninguna sesión, así que no hay nada que contar.", "No llegó a ninguna sesión, así que no hay nada que contar.")}</p>}

    {faltan.length > 0 && <Parte titulo="Todavía no alcanza para saberlo"><dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2 print:grid-cols-2">{faltan.map((x) => <div key={x.f} className="break-inside-avoid"><dt className="text-base font-bold">{x.nombre}</dt><dd className="text-sm leading-relaxed text-[var(--s)]">{x.pista}</dd></div>)}</dl></Parte>}
    {h.diario.length > 0 && <Parte titulo="Día por día"><ul className="mt-4">{h.diario.map((x) => <li key={x.dia} className="grid gap-x-6 gap-y-2 border-t border-[var(--r)] py-4 sm:grid-cols-[9rem_minmax(0,1fr)] print:grid-cols-[9rem_minmax(0,1fr)] print:gap-y-1 print:py-1.5"><h3 className="text-base font-bold">{x.dia}</h3><ul className="grid gap-2 print:gap-1.5">{x.momentos.map((y) => <li key={y.texto + y.en} className="flex gap-3 text-base leading-snug"><span className="mt-[3px]"><Cuadro n={y.bien ? 2 : 0} chico /></span><span>{y.en && <span className="block text-sm text-[var(--s)]">{y.en}</span>}{y.texto}</span></li>)}</ul></li>)}</ul></Parte>}
    {h.casa.length > 0 && <Parte titulo="Antes de platicarlo" className="break-inside-avoid"><ol className="mt-4 grid max-w-3xl gap-3 text-lg leading-relaxed print:gap-2 print:text-base print:leading-snug">{h.casa.map((x) => <li key={x} className="border-l-4 border-[var(--m)] pl-4">{x}</li>)}</ol></Parte>}
    <footer className="mt-12 border-t border-[var(--r)] pt-5 text-sm leading-relaxed text-[var(--s)] print:hidden"><p>Se borra el {h.borra}. {d("Si lo quieres guardar, guárdalo en PDF.", "Si lo quieren guardar, guárdenlo en PDF.")}</p>{pie}</footer>
  </article>;
}
