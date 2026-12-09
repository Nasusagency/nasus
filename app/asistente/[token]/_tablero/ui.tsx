import Link from "next/link";
import type { ReactNode } from "react";
import type { EstadoModulo } from "@/lib/asistente/menu-tablero";

export const fecha = (iso: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(iso));
export const dia = (iso: string) => new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Mexico_City" }).format(new Date(iso));

export function Seccion({ titulo, nota, children }: { titulo?: ReactNode; nota?: ReactNode; children: ReactNode }) {
  return <section>
    {titulo && <h2 className="mb-3 text-lg font-semibold">{titulo}</h2>}
    {children}
    {nota && <p className="mt-2 text-xs text-zinc-500">{nota}</p>}
  </section>;
}

export function Tabla({ cabeza, children }: { cabeza: ReactNode; children: ReactNode }) {
  return <div className="overflow-x-auto rounded-lg border border-white/10">
    <table className="w-full text-sm">
      <thead className="bg-white/5 text-left text-zinc-400"><tr>{cabeza}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>;
}

export const Vacio = ({ children }: { children: ReactNode }) => <p className="rounded-lg border border-dashed border-white/10 p-4 text-sm text-zinc-400">{children}</p>;

export function Tarjeta({ etiqueta, valor, detalle, href, alerta }: { etiqueta: string; valor: ReactNode; detalle?: ReactNode; href?: string; alerta?: boolean }) {
  const cuerpo = <>
    <p className="text-xs uppercase tracking-wider text-zinc-500">{etiqueta}</p>
    <p className={`mt-1 font-mono text-2xl ${alerta ? "text-amber-400" : ""}`}>{valor}</p>
    {detalle && <p className="mt-1 text-xs text-zinc-400">{detalle}</p>}
  </>;
  const clase = "block rounded-xl border border-white/10 p-4";
  return href ? <a href={href} className={`${clase} hover:border-[#c4a882]/50`}>{cuerpo}</a> : <div className={clase}>{cuerpo}</div>;
}

/** Sección de un módulo que el plan no incluye o que el dueño apagó. */
export function NoDisponible({ estado, token, nombre }: { estado: EstadoModulo; token: string; nombre: string }) {
  if (estado === "no_incluido") return <div className="rounded-xl border border-white/10 p-6 text-sm text-zinc-300">
    <p>🔒 {nombre} viene en un plan superior.</p>
    <Link href="/asistente/planes" className="mt-3 inline-block rounded-lg bg-[#c4a882] px-4 py-2 font-semibold text-black">Ver planes</Link>
  </div>;
  return <div className="rounded-xl border border-white/10 p-6 text-sm text-zinc-300">
    <p>{nombre} está apagado.</p>
    <a href={`/asistente/${token}/ajustes`} className="mt-3 inline-block rounded-lg border border-[#c4a882] px-4 py-2 font-semibold text-[#c4a882]">Encenderlo en Ajustes</a>
  </div>;
}

export const Th = ({ children, derecha }: { children?: ReactNode; derecha?: boolean }) => <th className={`px-3 py-2 ${derecha ? "text-right" : ""}`}>{children}</th>;
export const Td = ({ children, derecha, mono, className = "" }: { children?: ReactNode; derecha?: boolean; mono?: boolean; className?: string }) =>
  <td className={`px-3 py-2 ${derecha ? "text-right" : ""} ${mono ? "font-mono" : ""} ${className}`}>{children}</td>;
