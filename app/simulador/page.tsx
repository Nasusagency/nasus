import type { Metadata } from "next";
import Link from "next/link";
import Rayo from "@/app/asistente/_ui/Rayo";
import { PERSONAS_PUBLICO, PUBLICO_TODOS, muestra } from "@/lib/simulador/core";
import { POBLACION } from "@/lib/simulador/motor";
import Simulador from "./Simulador";

export const metadata: Metadata = {
  title: "Simulador de ideas · ¿Te lo comprarían?",
  description: "Escribe lo que vendes y su precio. 100 personas simuladas con IA te dicen si lo comprarían, qué las frena y qué cambiar. Gratis.",
  alternates: { canonical: "/simulador" },
  // Fuera de Google hasta terminar la prueba de acierto (/admin/simulador).
  robots: { index: false, follow: true },
};

/** Página estática: la multitud del inicio se escoge al construir y el resto corre en el navegador. */
export default function PaginaSimulador() {
  return <main className="flex min-h-dvh flex-col bg-[#050508] text-[#f6f3ec] [background-image:radial-gradient(60rem_28rem_at_50%_-8rem,rgba(0,242,255,.12),transparent),linear-gradient(rgba(255,255,255,.022)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.022)_1px,transparent_1px)] [background-size:auto,32px_32px,32px_32px]">
    <header className="flex items-center justify-between px-5 py-4 sm:px-8">
      <Link href="/asistente" className="flex min-h-10 items-center gap-2 font-[family-name:var(--font-display)] text-xs font-bold tracking-[.2em]"><Rayo relleno className="h-4 w-4 text-[#00f2ff]" />NASUS ASSISTANT</Link>
      <Link href="/asistente/planes" className="grid min-h-10 place-items-center text-xs text-zinc-400 underline underline-offset-4 hover:text-white">Ver planes</Link>
    </header>
    <Simulador gente={muestra(POBLACION, PUBLICO_TODOS, PERSONAS_PUBLICO, "portada")} encabezado={
      <div className="px-5 pb-6 pt-3 text-center sm:pt-8">
        <h1 className="font-[family-name:var(--font-display)] text-[2.15rem] font-bold leading-[1.05] sm:text-6xl">¿Te lo comprarían?<br /><span className="mt-1 inline-block bg-[#00f2ff] px-3 text-[#050508]">Pregúntales a 100.</span></h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">Prueba tu producto o tu idea antes de gastar. Cada persona simulada decide con su edad, su bolsillo y su ciudad.</p>
      </div>} />
    <footer className="px-5 py-5 text-center text-[11px] leading-relaxed text-zinc-500">
      Personas simuladas con IA. Edad, ingreso, estudios y lugar: INEGI, Encuesta Nacional de Ingresos y Gastos de los Hogares (ENIGH) 2024. El INEGI no participa ni avala este simulador. <Link href="/privacidad#simulador" className="underline">Privacidad</Link>
    </footer>
  </main>;
}
