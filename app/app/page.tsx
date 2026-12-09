import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import * as store from "@/lib/asistente/store";
import { identificar } from "@/lib/asistente/sesion";
import { COLOR_APP, prefijosDeCookies } from "@/lib/asistente/app";
import { WA_ASISTENTE_NUMERO } from "@/lib/asistente/giro";

export const metadata: Metadata = { title: "Nasus Assistant", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const viewport: Viewport = { themeColor: COLOR_APP };
export const dynamic = "force-dynamic";

/**
 * Entrada de la app de Android (y de quien guarde nasus.mx/app): si el navegador ya tiene sesión en un
 * tablero, va directo; con varios, los lista; sin ninguno, «Entrar con WhatsApp». Nunca muestra tokens
 * de espacios sin acceso (cada cookie se vuelve a validar con identificar()).
 */
export default async function Lanzador() {
  const jar = await cookies();
  const prefijos = prefijosDeCookies(jar.getAll().map((c) => c.name));
  const candidatos = prefijos.length ? await store.espaciosPorPrefijo(prefijos).catch(() => []) : [];
  const conAcceso: store.Espacio[] = [];
  for (const e of candidatos) if (await identificar(e.token, e, jar).catch(() => null)) conAcceso.push(e);
  if (conAcceso.length === 1) redirect(`/asistente/${conAcceso[0].token}`);

  return <main className="flex min-h-[100dvh] items-center justify-center bg-[#050508] px-5 text-[#f6f3ec]">
    <div className="w-full max-w-sm text-center">
      <p className="font-pixel text-[10px] tracking-[.2em] text-[#c4a882]">NASUS ASSISTANT</p>
      {conAcceso.length > 1 ? <>
        <h1 className="mt-3 text-2xl font-bold">¿Qué negocio abres?</h1>
        <ul className="mt-6 space-y-2">{conAcceso.map((e) => <li key={e.id}>
          <Link href={`/asistente/${e.token}`} className="block rounded-xl border border-white/10 px-4 py-3 text-left hover:border-[#c4a882]">{e.nombre}</Link>
        </li>)}</ul>
      </> : <>
        <h1 className="mt-3 text-2xl font-bold">Tu negocio, en un mensaje.</h1>
        <p className="mt-3 text-sm text-zinc-400">Para entrar, escríbele ENTRAR a tu asistente por WhatsApp y toca el enlace que te manda. Queda abierto en este teléfono.</p>
        <a href={`https://wa.me/${WA_ASISTENTE_NUMERO}?text=ENTRAR`} className="mt-6 block rounded-xl bg-[#25d366] px-4 py-3 font-semibold text-[#050508]">💬 Entrar con WhatsApp</a>
        <Link href="/asistente" className="mt-3 block rounded-xl border border-white/15 px-4 py-3 text-sm">¿Aún no lo usas? Pruébalo gratis</Link>
      </>}
      <p className="mt-8 text-[11px] text-zinc-600"><Link href="/privacidad#asistente" className="underline">Privacidad</Link></p>
    </div>
  </main>;
}
