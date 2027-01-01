import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import Escena from "@/app/_ui/Escena";
import { ACADEMY, comoSeLlama, type NumNivel } from "@/lib/academia/niveles";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import { Rotulo, display, tarjeta } from "./_ui/Piezas";

export const metadata: Metadata = { title: ACADEMY, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Juego = { href: string; nombre: string; dice: string; dibujo: Parameters<typeof Escena>[0]["dibujo"] };
/** Qué hay en cada nivel, para qué es y cuánto dura. */
const NIVELES: { n: NumNivel; titulo: string; dice: string; juegos: Juego[] }[] = [
  { n: 1, titulo: "Un juego de mesa para una tarde", dice: "Todos frente a la misma pantalla. No se guarda nada ni se mide a nadie: es para jugar y discutir.", juegos: [
    { href: "/academia/futbol", nombre: "El club", dice: "Un club en último lugar y una temporada para salvarlo. De 3 a 8 personas.", dibujo: "balon" },
    { href: "/academia/canal", nombre: "El canal", dice: "Una broma que salió mal y seis videos para que la gente regrese. De 3 a 8 personas.", dibujo: "camara" },
  ] },
  { n: 2, titulo: "Una empresa completa, en equipo", dice: "De una a tres semanas, hora y media al día. Cada quien desde su celular, con lo que sabe y lo que calla.", juegos: [
    { href: "/academia/semana", nombre: "Las partidas", dice: "Crear una, ver cómo van y mandar los resultados. Un club o la empresa que escojas.", dibujo: "telefono" },
  ] },
  { n: 3, titulo: "Un caso difícil y alguien que modera", dice: "Para mayores de edad. Deciden a solas, lo discuten, cambia algo y deciden otra vez. De una a ocho personas, en menos de dos horas.", juegos: [
    { href: "/academia/criterio", nombre: "Las sesiones", dice: "Crear una, moderarla y evaluar lo que hizo cada quien.", dibujo: "silla" },
  ] },
];

export default async function Page() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token || !(await verifyAdminToken(token))) notFound();
  return <main className="mx-auto min-h-dvh w-full max-w-5xl px-5 py-12 text-[#f6f3ec]"><h1 className={`${display} text-4xl font-bold sm:text-6xl`}>{ACADEMY}</h1>
    {NIVELES.map(({ n, titulo, dice, juegos }) => <section key={n} className="mt-14"><Rotulo>{comoSeLlama(n)}</Rotulo><h2 className={`${display} mt-1 text-2xl font-bold sm:text-3xl`}>{titulo}</h2><p className="mt-2 max-w-2xl text-lg leading-relaxed text-zinc-300">{dice}</p>
      <ul className="mt-6 grid gap-6 md:grid-cols-2">{juegos.map((j) => <li key={j.href}><Link href={j.href} className={`group ${tarjeta} mi-press block overflow-hidden transition-colors hover:border-[#00f2ff]`}><Escena dibujo={j.dibujo} className="aspect-video w-full" /><span className="block p-6"><span className={`${display} block text-2xl font-bold`}>{j.nombre}</span><span className="mt-2 block text-base leading-relaxed text-zinc-300">{j.dice}</span></span></Link></li>)}</ul></section>)}
    <Link href="/admin" className="mt-12 inline-flex min-h-11 items-center text-sm text-zinc-400 hover:text-white">← Panel</Link></main>;
}
