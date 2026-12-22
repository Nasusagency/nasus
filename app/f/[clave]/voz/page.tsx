import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import VoiceCard from "@/app/_components/VoiceCard";
import { esFormClave } from "@/lib/asistente/leads";
import { espacioPorFormClave, espacioRecibe } from "@/lib/asistente/leads-store";
import { topesVoz } from "@/lib/asistente/voz-sitio";
import { vozPorClave } from "@/lib/asistente/voz-sitio-store";

export const metadata: Metadata = { title: "Háblanos", robots: { index: false, follow: false }, referrer: "strict-origin-when-cross-origin" };
export const dynamic = "force-dynamic";

/** Página pública donde los clientes del negocio hablan con su asistente. */
export default async function VozNegocio({ params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  if (!esFormClave(clave)) notFound();
  const [e, f] = await Promise.all([vozPorClave(clave).catch(() => null), espacioPorFormClave(clave).catch(() => null)]);
  if (!e) notFound();
  const formulario = f && espacioRecibe(f) ? `/f/${clave}` : null;
  return <main className="flex min-h-screen flex-col items-center justify-center bg-[#050508] px-4 py-10 text-[#f6f3ec]">
    <h1 className="text-center text-2xl font-bold">{e.nombre}</h1>
    <VoiceCard className="mt-6 w-full max-w-sm" endpoint={`/api/f/${clave}/voz`} textos={{ etiqueta: "Asistente con IA", titulo: "Pregúntame lo que quieras", texto: "Productos, precios o dudas. Toca y habla.", responde: "Respondiendo…" }}
      salida={formulario ? { href: formulario, texto: "Dejar mis datos →" } : null} />
    {formulario && <Link href={formulario} className="mt-6 rounded-lg border border-white/20 px-4 py-2.5 text-sm">Dejar mis datos</Link>}
    <p className="mt-8 max-w-sm text-center text-xs leading-relaxed text-zinc-500">Hablas con una inteligencia artificial, no con una persona. Tu voz se procesa al momento para contestarte (OpenAI) y {e.nombre} no la graba. Cada plática dura hasta {topesVoz().sesion} segundos. <Link href={`/f/${clave}/privacidad`} className="underline">Aviso de privacidad</Link>.</p>
  </main>;
}
