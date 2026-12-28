import type { Metadata } from "next";
import { notFound } from "next/navigation";
import * as store from "@/lib/asistente/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Entrar · Nasus Assistant", robots: { index: false, follow: false }, referrer: "same-origin" };

/**
 * Página del enlace de acceso. No canjea nada al abrirse: la vista previa de WhatsApp (y otros robots) también abre
 * el enlace, así que se entra con el botón (POST), que sí gasta el código.
 */
export default async function Entrar({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ c?: string; a?: string }> }) {
  const { token } = await params;
  const { c, a } = await searchParams;
  if (!/^[0-9a-f]{64}$/.test(token)) notFound();
  const espacio = await store.getEspacioPorToken(token);
  if (!espacio) notFound();
  const codigo = typeof c === "string" && /^[a-f0-9]{48}$/.test(c) ? c : null;
  return <main className="flex min-h-screen items-center justify-center bg-[#050508] px-4 text-[#f6f3ec]">
    <form method="post" action={`/api/asistente/${token}/entrar`} className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 p-6 text-center">
      <p className="text-xs uppercase tracking-widest text-[#c4a882]">Nasus Assistant</p>
      <h1 className="text-xl font-bold">{espacio.nombre}</h1>
      {codigo ? <>
        <input type="hidden" name="c" value={codigo} />
        {a === "membresia" && <input type="hidden" name="a" value="membresia" />}
        <button className="w-full rounded-lg bg-[#c4a882] px-4 py-3 font-semibold text-black">{a === "membresia" ? "Ver planes y pagar" : "Entrar a mi tablero"}</button>
        <p className="text-xs text-zinc-500">Quedarás dentro en este dispositivo. Para salir de todos, escríbele CERRAR SESIONES a tu asistente.</p>
      </> : <p className="text-sm text-zinc-400">Este enlace no es válido. Pide otro escribiendo TABLERO a tu asistente.</p>}
    </form>
  </main>;
}
