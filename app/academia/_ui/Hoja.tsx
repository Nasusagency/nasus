import type { ReactNode } from "react";
import Cara from "./Cara";
import { Escudo, Rotulo, display } from "./Piezas";

/**
 * Las piezas de un resultado, el básico y el completo. Se lee en el celular y se imprime en papel blanco: los colores salen de variables
 * para que la tinta cambie al imprimir. Quien juega solo baja esto y lo básico.
 */
const ESTILO = `.ac-hoja{--t:#f6f3ec;--s:#a1a1aa;--r:rgb(255 255 255/.14);--m:var(--club,#00f2ff);color:var(--t)}
@media print{@page{margin:14mm}html,body,body :has(.ac-hoja){background:#fff!important;padding:0!important;margin:0!important;max-width:none!important;min-height:0!important}body :has(.ac-hoja)>:not(:has(.ac-hoja)):not(.ac-hoja){display:none!important}.ac-hoja{--t:#0d0d14;--s:#4b4b55;--r:#c9c5ba;--m:#0d0d14;font-size:11pt}.ac-hoja li,.ac-hoja h2{break-inside:avoid}.ac-hoja h2{break-after:avoid}}`;

export const Hoja = ({ children }: { children: ReactNode }) => <article className="ac-hoja"><style>{ESTILO}</style>{children}</article>;
export const Parte = ({ titulo, children, className = "" }: { titulo: string; children: ReactNode; className?: string }) => <section className={`mt-12 print:mt-7 ${className}`}><h2 className={`${display} text-balance text-2xl font-bold leading-tight sm:text-3xl print:text-xl`}>{titulo}</h2>{children}</section>;
export const Dato = ({ n, children }: { n: ReactNode; children: ReactNode }) => <li className="border-l-4 border-[var(--m)] pl-3"><p className="font-pixel text-3xl tabular-nums print:text-2xl">{n}</p><p className="mt-1 text-sm leading-snug text-[var(--s)]">{children}</p></li>;
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** El momento que lo demuestra: qué día, en qué junta y qué pasó. */
export const Momento = ({ x }: { x: { dia: string; en: string; texto: string } }) => <p className="mt-3 border-l-4 border-[var(--r)] pl-3 text-base leading-snug"><span className="block text-sm text-[var(--s)]">{x.dia}{x.en && `, ${x.en}`}</span>{x.texto}</p>;
export const Ficha = ({ nombre, lado, children }: { nombre: string; lado?: ReactNode; children: ReactNode }) => <li className="rounded-2xl border border-[var(--r)] p-5 print:p-3"><div className="flex items-baseline justify-between gap-3"><h3 className="text-lg font-bold leading-tight">{nombre}</h3>{lado && <p className="font-pixel shrink-0 text-base">{lado}</p>}</div>{children}</li>;

/** `programa`: qué jugó exactamente. Solo en lo que se le manda a quien le acompaña. */
export const Cabeza = ({ h, rotulo, programa }: { h: { apodo: string; club: { nombre: string; color: string }; cargo: string; cuando: string }; rotulo: string; programa?: string }) => <header className="flex flex-wrap items-center gap-x-6 gap-y-4">
  <span className="relative"><Cara jugador={h.apodo} color={h.club.color} className="h-28 w-28 border-4 border-[var(--m)] sm:h-36 sm:w-36 print:h-24 print:w-24" /><Escudo {...h.club} className="absolute -bottom-3 -right-3 h-14" /></span>
  <div className="min-w-0 flex-1 basis-56"><Rotulo className="print:!text-[var(--s)]">{rotulo}</Rotulo><h1 className={`${display} mt-1 break-words text-4xl font-bold leading-none sm:text-6xl print:text-4xl`}>{h.apodo}</h1><p className="mt-3 text-lg font-bold leading-snug">{h.cargo}, {h.club.nombre}</p>{h.cuando && <p className="text-base text-[var(--s)]">{h.cuando}</p>}{programa && <p className="text-base text-[var(--s)]">{programa}</p>}</div>
</header>;
