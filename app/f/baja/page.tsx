import Link from "next/link";
import type { Metadata } from "next";
import { verificarBajaLead } from "@/lib/asistente/leads";
import { nombreNegocioDeLead } from "@/lib/asistente/leads-store";

export const metadata: Metadata = { title: "Baja de correos", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function BajaNegocio({ searchParams }: { searchParams: Promise<{ t?: string; listo?: string }> }) {
  const { t = "", listo } = await searchParams;
  const secreto = process.env.ASISTENTE_TABLERO_SECRET || process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.ADMIN_JWT_SECRET || "";
  const id = t ? verificarBajaLead(t, secreto) : null;
  const negocio = id ? await nombreNegocioDeLead(id).catch(() => null) : null;
  return <main className="flex min-h-screen items-center justify-center bg-[#050508] px-4 text-[#f6f3ec]">
    <div className="w-full max-w-md text-center">
      <h1 className="mb-4 text-2xl font-bold">{listo ? "Listo, ya no te escribirán" : "Baja de correos"}</h1>
      {listo && <p className="text-sm text-zinc-400">Ese negocio ya no te mandará correos.</p>}
      {!listo && id && <>
        <p className="mb-6 text-sm text-zinc-400">¿Quieres dejar de recibir correos de <strong className="text-[#f6f3ec]">{negocio ?? "este negocio"}</strong>?</p>
        <form method="post" action={`/api/f/baja?t=${encodeURIComponent(t)}`}><button className="rounded-lg bg-[#c4a882] px-6 py-3 text-sm font-semibold text-black">Sí, darme de baja</button></form>
      </>}
      {!listo && !id && <p className="text-sm text-zinc-400">Este enlace no es válido. Responde el correo que recibiste y pide que te den de baja.</p>}
      <p className="mt-8 text-xs text-zinc-600">Correos enviados con Nasus Assistant · <Link href="/privacidad#asistente" className="underline">Privacidad</Link></p>
    </div>
  </main>;
}
