import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { esFormClave, textoConsentimiento } from "@/lib/asistente/leads";
import { espacioPorFormClave, espacioRecibe } from "@/lib/asistente/leads-store";

export const metadata: Metadata = { title: "Contacto", robots: { index: false, follow: false }, referrer: "strict-origin-when-cross-origin" };
export const dynamic = "force-dynamic";

const ERRORES: Record<string, string> = {
  faltan_datos: "Escribe tu nombre y un teléfono o correo.",
  correo_invalido: "Revisa tu correo.",
  limite: "Recibimos varios mensajes seguidos. Intenta en un rato.",
};

/** Formulario alojado del negocio: el enlace que comparte en redes o en su bio. */
export default async function FormularioNegocio({ params, searchParams }: { params: Promise<{ clave: string }>; searchParams: Promise<{ listo?: string; error?: string }> }) {
  const { clave } = await params;
  const { listo, error } = await searchParams;
  if (!esFormClave(clave)) notFound();
  const e = await espacioPorFormClave(clave).catch(() => null);
  if (!e || !espacioRecibe(e)) notFound();
  const campo = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-[15px] text-zinc-900 outline-none focus:border-zinc-900";
  return <main className="min-h-screen bg-[#f6f3ec] px-4 py-10 text-[#0d0d14]">
    <div className="mx-auto w-full max-w-md">
      <h1 className="text-2xl font-bold">{e.nombre}</h1>
      {listo ? <p className="mt-6 rounded-lg bg-white p-4 text-sm">¡Gracias! Recibimos tu mensaje y te contactamos pronto.</p> : <>
        <p className="mt-1 text-sm text-zinc-600">Déjanos tus datos y te contactamos.</p>
        {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{ERRORES[error] ?? "No se pudo enviar. Intenta de nuevo."}</p>}
        <form action={`/api/f/${clave}`} method="post" className="mt-6 space-y-3">
          <label className="block text-sm">Nombre<input name="nombre" required maxLength={120} autoComplete="name" className={campo} /></label>
          <label className="block text-sm">WhatsApp o teléfono<input name="telefono" type="tel" maxLength={20} autoComplete="tel" className={campo} /></label>
          <label className="block text-sm">Correo<input name="correo" type="email" maxLength={254} autoComplete="email" className={campo} /></label>
          <label className="block text-sm">¿En qué te ayudamos?<textarea name="mensaje" maxLength={1000} rows={4} className={campo} /></label>
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />
          <label className="flex items-start gap-2 text-xs text-zinc-600"><input type="checkbox" name="acepto" value="si" className="mt-0.5" />{textoConsentimiento(e.nombre)}</label>
          <button type="submit" className="w-full rounded-lg bg-[#0d0d14] py-3 text-sm font-semibold text-white">Enviar</button>
        </form>
      </>}
      <p className="mt-8 text-xs text-zinc-500">Tus datos los recibe {e.nombre} a través de Nasus Assistant. <Link href={`/f/${clave}/privacidad`} className="underline">Aviso de privacidad</Link>.</p>
    </div>
  </main>;
}
