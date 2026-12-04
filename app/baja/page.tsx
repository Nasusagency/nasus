import type { Metadata } from "next";
import { enmascararCorreo, verificarBaja } from "@/lib/email/core";

export const metadata: Metadata = { title: "Baja de correos", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function BajaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const token = typeof q.t === "string" ? q.t : "";
  const listo = q.listo === "1";
  const secreto = process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.ADMIN_JWT_SECRET || "";
  const datos = token ? verificarBaja(token, secreto) : null;

  return <main className="min-h-screen bg-[#050508] text-[#f6f3ec] flex items-center justify-center px-4">
    <div className="max-w-md w-full text-center">
      <h1 className="text-2xl font-bold mb-4">{listo ? "Listo, ya no te escribiremos" : "Baja de correos"}</h1>
      {listo && <p className="text-sm text-zinc-400">Dejaste de recibir novedades de Nasus por correo. Si nos escribes, te seguimos atendiendo con gusto.</p>}
      {!listo && datos && <>
        <p className="text-sm text-zinc-400 mb-6">¿Quieres dejar de recibir novedades de Nasus en <strong className="text-[#f6f3ec]">{enmascararCorreo(datos.correo)}</strong>?</p>
        <form method="post" action={`/api/email/baja?t=${encodeURIComponent(token)}`}>
          <button className="rounded-lg bg-[#c4a882] text-black px-6 py-3 text-sm font-semibold">Sí, darme de baja</button>
        </form>
      </>}
      {!listo && !datos && <p className="text-sm text-zinc-400">Este enlace no es válido. Escríbenos a nasusagency@gmail.com y te damos de baja.</p>}
    </div>
  </main>;
}
