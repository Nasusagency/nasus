import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import Escena from "@/app/_ui/Escena";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import { Rotulo, display, tarjeta } from "./_ui/Piezas";

export const metadata: Metadata = { title: "Academia", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
const JUEGOS = [
  { href: "/academia/semana", nombre: "En equipo", dice: "Un club o la empresa que inventen, de una a tres semanas. Cada quien desde su celular, con lo que sabe y lo que calla.", dibujo: "telefono" },
  { href: "/academia/futbol", nombre: "El club, en una mesa", dice: "Una temporada completa en una tarde, todos frente a la misma pantalla.", dibujo: "balon" },
] as const;

export default async function Page() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token || !(await verifyAdminToken(token))) notFound();
  return <main className="mx-auto min-h-dvh w-full max-w-5xl px-5 py-12 text-[#f6f3ec]"><Rotulo>Academia Nasus</Rotulo><h1 className={`${display} mt-2 text-4xl font-bold sm:text-6xl`}>¿Qué vamos a jugar?</h1>
    <ul className="mt-10 grid gap-6 md:grid-cols-2">{JUEGOS.map((j) => <li key={j.href}><Link href={j.href} className={`group ${tarjeta} mi-press block overflow-hidden transition-colors hover:border-[#00f2ff]`}><Escena dibujo={j.dibujo} className="aspect-video w-full" /><span className="block p-6"><span className={`${display} block text-2xl font-bold`}>{j.nombre}</span><span className="mt-2 block text-base leading-relaxed text-zinc-300">{j.dice}</span></span></Link></li>)}</ul>
    <Link href="/admin" className="mt-10 inline-flex min-h-11 items-center text-sm text-zinc-400 hover:text-white">← Panel</Link></main>;
}
