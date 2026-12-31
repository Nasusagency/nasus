import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { nombreDia } from "@/lib/academia/dias";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { guionDe } from "@/lib/academia/guion";
import { ACADEMY } from "@/lib/academia/niveles";
import { claveFamilia, entrega } from "@/lib/academia/resultado-store";
import { esCodigo } from "@/lib/academia/semana-store";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import Resultado from "../../../_ui/Resultado";
import Compartir from "./Compartir";
import Revisar from "./Revisar";

export const metadata: Metadata = { title: `Resultado · ${ACADEMY}`, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** El resultado completo de cada quien, para quien guía: solo sesión de admin (404 sin ella). Se puede ver desde el primer día. */
export default async function Page({ params }: { params: Promise<{ codigo: string; puesto: string }> }) {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value, { codigo, puesto } = await params;
  if (!token || !(await verifyAdminToken(token)) || !esCodigo(codigo) || !LISTA_PUESTOS.includes(puesto as Puesto)) notFound();
  const p = puesto as Puesto, r = await entrega(codigo, () => p, "su"); if (!r) notFound();
  // A media partida nadie más lo ve: «antes de platicarlo» todavía no aplica.
  const { e } = r, hoja = e.fase === "final" ? r.hoja : { ...r.hoja, casa: [] }, gente = LISTA_PUESTOS.filter((q) => e.jugadores[q]), puestos = guionDe(e).puestos;
  return <main className="mx-auto min-h-dvh w-full max-w-5xl px-5 py-10 text-[#f6f3ec]" style={{ "--club": hoja.club.color } as CSSProperties}>
    <Link href="/academia/semana" className="inline-flex min-h-11 items-center text-sm text-zinc-400">← Partidas</Link>
    <nav aria-label="De quién" className="mt-2 flex flex-wrap gap-2">{gente.map((q) => <Link key={q} href={`/academia/resultado/${codigo}/${q}`} aria-current={q === p ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-lg border-2 px-4 text-sm ${q === p ? "border-[var(--club)] font-bold" : "border-white/15 text-zinc-300"}`}>{e.jugadores[q]!.apodo}<span className="sr-only">, {puestos[q].nombre}</span></Link>)}</nav>
    <Compartir key={p} codigo={codigo} puesto={p} apodo={hoja.apodo} clave={claveFamilia(codigo, e, p)} adulto={!!e.adulto?.[p]} va={e.fase === "final" ? "" : e.dia ? nombreDia(e.dia).toLowerCase() : "principio"} />
    <Revisar key={`r${p}`} codigo={codigo} puesto={p} apodo={hoja.apodo} nota={hoja.nota} falto={r.falto.map((x) => ({ ...x, nombre: nombreDia(x.dia) }))} />
    <div className="mt-10"><Resultado h={hoja} numeros /></div></main>;
}
