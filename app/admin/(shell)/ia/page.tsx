import type { Metadata } from "next";
import Chat from "./ChatCliente";

export const metadata: Metadata = { title: "Nasus IA" };

export default function NasusIA() {
  return <div className="mx-auto max-w-4xl p-4 sm:p-6 lg:p-8">
    <p className="text-[10px] tracking-[.18em] text-[#8c6a3b]">TU ASISTENTE</p>
    <h1 className="mb-1 text-2xl font-semibold">Nasus IA</h1>
    <p className="mb-4 text-xs text-zinc-500">Lee tus leads, anuncios, cotizaciones, consumo y clientes. La conversación no se guarda.</p>
    <Chat />
  </div>;
}
