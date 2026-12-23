import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NOMBRE_PROVISIONAL } from "@/lib/asistente/core";
import { esFormClave } from "@/lib/asistente/leads";
import { correoRespuesta, espacioPorFormClave, siteUrl } from "@/lib/asistente/leads-store";
import { analizaOpinion } from "@/lib/asistente/opinion-store";
import { vozPorClave } from "@/lib/asistente/voz-sitio-store";
import { avisoPrivacidadNegocio } from "@/lib/asistente/privacidad-negocio";

export const metadata: Metadata = { title: "Aviso de privacidad", robots: { index: false, follow: false }, referrer: "strict-origin-when-cross-origin" };
export const dynamic = "force-dynamic";

/** Aviso de privacidad del negocio: lo enlaza su formulario, su botón y su propia página. */
export default async function AvisoNegocio({ params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  if (!esFormClave(clave)) notFound();
  const e = await espacioPorFormClave(clave).catch(() => null);
  // Sin nombre real el aviso no puede decir quién es el responsable.
  if (!e || e.nombre === NOMBRE_PROVISIONAL) notFound();
  // Si no se sabe si analiza opiniones, el aviso lo dice: es mejor de más que de menos.
  const [correo, voz, opinion] = await Promise.all([correoRespuesta(e.id).catch(() => null), vozPorClave(clave).catch(() => null), analizaOpinion(e.id).catch(() => true)]);
  const secciones = avisoPrivacidadNegocio({ negocio: e.nombre, correo, enlaceFormulario: `${siteUrl()}/f/${clave}`, voz: !!voz, opinion });
  return <main className="min-h-screen bg-[#f6f3ec] px-4 py-10 text-[#0d0d14]">
    <article className="mx-auto w-full max-w-2xl">
      <p className="text-xs uppercase tracking-wide text-zinc-500">Aviso de privacidad</p>
      <h1 className="mt-1 text-2xl font-bold">{e.nombre}</h1>
      {secciones.map((s) => <section key={s.titulo} className="mt-6">
        <h2 className="text-base font-semibold">{s.titulo}</h2>
        {s.parrafos.map((p) => <p key={p} className="mt-2 text-sm leading-relaxed text-zinc-700">{p}</p>)}
      </section>)}
      <p className="mt-10 text-xs text-zinc-500"><Link href={`/f/${clave}`} className="underline">Volver al formulario</Link></p>
    </article>
  </main>;
}
