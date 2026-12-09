import "server-only";
import type { ReactNode } from "react";
import * as store from "@/lib/asistente/store";
import { evaluarPrueba } from "@/lib/asistente/core";
import { PLANES } from "@/lib/asistente/planes";
import { menuTablero, type ItemMenu, type SeccionId } from "@/lib/asistente/menu-tablero";
import { WA_ASISTENTE_NUMERO } from "@/lib/asistente/giro";
import MenuMovil from "./MenuMovil";
import type { Identidad } from "@/lib/asistente/sesion";
import { NOMBRE_ROL, puedeVer } from "@/lib/asistente/roles";

const NOMBRE_PLAN = (id: string) => PLANES.find((p) => p.id === id)?.nombre ?? "Básica";

function Enlaces({ items, activo }: { items: ItemMenu[]; activo: SeccionId }) {
  const bloqueados = items.filter((i) => i.bloqueado);
  return <nav className="space-y-1 text-sm" aria-label="Secciones">
    {items.filter((i) => !i.bloqueado).map((i) => <a key={i.id} href={i.href} aria-current={i.id === activo ? "page" : undefined}
      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 ${i.id === activo ? "bg-[#c4a882]/15 text-[#f6f3ec]" : "text-zinc-400 hover:bg-white/5 hover:text-[#f6f3ec]"}`}>
      <span aria-hidden>{i.icono}</span>{i.nombre}
    </a>)}
    {bloqueados.length > 0 && <>
      <p className="px-3 pb-1 pt-4 text-[10px] uppercase tracking-widest text-zinc-600">Con otro plan</p>
      {bloqueados.map((i) => <a key={i.id} href={i.href} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-600 hover:bg-white/5 hover:text-zinc-400">
        <span aria-hidden>🔒</span>{i.nombre}<span className="ml-auto rounded border border-zinc-700 px-1.5 text-[10px]">{NOMBRE_PLAN(i.desde ?? "pro")}</span>
      </a>)}
    </>}
  </nav>;
}

/** Marco del tablero: menú lateral (compu) o desplegable (celular), estado del plan y la sección. */
export default async function Shell({ token, espacio, identidad, soporte = false, activo, titulo, subtitulo, acciones, children }: {
  token: string; espacio: store.Espacio; identidad: Identidad; soporte?: boolean; activo: SeccionId; titulo: string; subtitulo?: ReactNode; acciones?: ReactNode; children: ReactNode;
}) {
  const [tablas, usados] = await Promise.all([store.hayTablas(espacio.id).catch(() => false), espacio.estado === "prueba" ? store.contarMovimientos(espacio.id).catch(() => 0) : Promise.resolve(0)]);
  const items = menuTablero(token, espacio.plan, espacio.modulos, { tablas, rol: identidad.rol });
  const permitido = puedeVer(identidad.rol, activo);
  const prueba = evaluarPrueba(espacio, usados);
  const estado = espacio.estado === "activo" ? `Plan ${NOMBRE_PLAN(espacio.plan)}`
    : prueba.motivo === "vencida" ? "Prueba terminada: tus datos siguen aquí"
    : `Prueba ${NOMBRE_PLAN(espacio.plan)} · ${prueba.diasRestantes} ${prueba.diasRestantes === 1 ? "día" : "días"}${Number.isFinite(prueba.restantes) ? ` · ${prueba.restantes} movimientos` : ""}`;
  const marca = <div>
    <p className="text-[10px] uppercase tracking-widest text-[#c4a882]">Nasus Assistant</p>
    <p className="mt-0.5 truncate font-semibold">{espacio.nombre}</p>
    <p className="text-xs text-zinc-500">{estado}</p>
  </div>;
  const quien = <form method="post" action={`/api/asistente/${token}/salir`} className="flex items-center justify-between gap-2 text-xs text-zinc-500">
    <span className="truncate">{identidad.via === "soporte" ? "Soporte Nasus" : `${identidad.nombre ?? (identidad.via === "clave" ? "Con contraseña" : "Tú")} · ${NOMBRE_ROL[identidad.rol]}`}</span>
    {identidad.via !== "soporte" && <button className="shrink-0 underline-offset-2 hover:underline">Salir</button>}
  </form>;
  const asistente = <a href={`https://wa.me/${WA_ASISTENTE_NUMERO}`} target="_blank" rel="noopener noreferrer"
    className="block rounded-lg bg-[#25D366] px-3 py-2 text-center text-sm font-semibold text-[#050508]">💬 Hablar con tu asistente</a>;

  return <div className="min-h-screen bg-[#050508] text-[#f6f3ec] lg:flex">
    <aside className="hidden w-64 shrink-0 flex-col gap-6 border-r border-white/10 p-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:overflow-y-auto">
      {marca}
      <Enlaces items={items} activo={activo} />
      <div className="mt-auto space-y-3">{asistente}{quien}</div>
    </aside>
    <MenuMovil marca={marca} pie={<div className="space-y-3">{asistente}{quien}</div>}><Enlaces items={items} activo={activo} /></MenuMovil>
    <main className="min-w-0 flex-1 px-4 pb-12 pt-6 lg:px-8 lg:pt-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {soporte && <p className="rounded-lg border border-[#00f2ff]/30 px-3 py-2 text-xs text-[#00f2ff]">Vista de soporte de Nasus: entraste con tu sesión de admin, sin la contraseña del negocio.</p>}
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{titulo}</h1>
            {subtitulo && <p className="mt-1 text-sm text-zinc-400">{subtitulo}</p>}
          </div>
          {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
        </header>
        {permitido ? children : <p className="rounded-xl border border-white/10 p-6 text-sm text-zinc-300">Tu rol no tiene acceso a esta sección. Pídeselo al dueño del negocio.</p>}
      </div>
    </main>
  </div>;
}
