import "server-only";
import type { ReactNode } from "react";
import * as store from "@/lib/asistente/store";
import { evaluarPrueba } from "@/lib/asistente/core";
import { PLANES } from "@/lib/asistente/planes";
import { menuTablero, type ItemMenu, type SeccionId } from "@/lib/asistente/menu-tablero";
import { WA_ASISTENTE_NUMERO } from "@/lib/asistente/giro";
import { moduloActivo } from "@/lib/asistente/modulos";
import { funcionesListas } from "@/lib/asistente/disponibilidad";
import { facturasDisponibles } from "@/lib/asistente/facturas-store";
import { telefonoDisponible } from "@/lib/asistente/telefono-store";
import { MANUAL_RUTA } from "@/lib/asistente/manual";
import MenuMovil from "./MenuMovil";
import Ayuda from "./Ayuda";
import { LlamadasEntrantes } from "./Llamadas";
import { llamadasActivas } from "@/lib/asistente/llamadas-negocio";
import Rayo from "../../_ui/Rayo";
import Escena from "@/app/_ui/Escena";
import { ESCENA_SECCION } from "@/lib/asistente/escenas";
import type { Identidad } from "@/lib/asistente/sesion";
import { NOMBRE_ROL, puedeVer } from "@/lib/asistente/roles";

const NOMBRE_PLAN = (id: string) => PLANES.find((p) => p.id === id)?.nombre ?? "Básica";

function Enlaces({ items, activo }: { items: ItemMenu[]; activo: SeccionId }) {
  const bloqueados = items.filter((i) => i.bloqueado);
  return <nav className="space-y-0.5 text-sm" aria-label="Secciones">
    {items.filter((i) => !i.bloqueado).map((i) => <a key={i.id} href={i.href} aria-current={i.id === activo ? "page" : undefined}
      className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors ${i.id === activo ? "bg-white/[.06] font-semibold text-[#f6f3ec] before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-[#c4a882]" : "text-zinc-400 hover:bg-white/[.04] hover:text-[#f6f3ec]"}`}>
      <span aria-hidden className="w-5 text-center text-base">{i.icono}</span>{i.nombre}
    </a>)}
    {bloqueados.length > 0 && <>
      <p className="px-3 pb-1 pt-5 font-[family-name:var(--font-display)] text-[10px] font-semibold uppercase tracking-[.25em] text-zinc-600">Con otro plan</p>
      {bloqueados.map((i) => <a key={i.id} href={i.href} className="flex items-center gap-3 rounded-lg px-3 py-2 text-zinc-600 transition-colors hover:bg-white/[.04] hover:text-zinc-400">
        <span aria-hidden className="w-5 text-center">🔒</span>{i.nombre}<span className="ml-auto rounded-full border border-zinc-700 px-2 text-[10px]">{NOMBRE_PLAN(i.desde ?? "pro")}</span>
      </a>)}
    </>}
  </nav>;
}

/** Marco del tablero: menú lateral (compu) o desplegable (celular), estado del plan y la sección. */
export default async function Shell({ token, espacio, identidad, soporte = false, activo, titulo, subtitulo, acciones, children }: {
  token: string; espacio: store.Espacio; identidad: Identidad; soporte?: boolean; activo: SeccionId; titulo: string; subtitulo?: ReactNode; acciones?: ReactNode; children: ReactNode;
}) {
  // Las entrantes al número del negocio suenan en todo el tablero (no en la vista de soporte).
  const conLlamadas = !soporte && identidad.via !== "soporte" && puedeVer(identidad.rol, "whatsapp") && moduloActivo(espacio.plan, espacio.modulos, "whatsapp_propio");
  const [tablas, usados, llamadas, listas] = await Promise.all([
    store.hayTablas(espacio.id).catch(() => false),
    espacio.estado === "prueba" ? store.contarMovimientos(espacio.id).catch(() => 0) : Promise.resolve(0),
    conLlamadas ? llamadasActivas(espacio.id).catch(() => false) : Promise.resolve(false),
    funcionesListas(),
  ]);
  const items = menuTablero(token, espacio.plan, espacio.modulos, { tablas, facturas: facturasDisponibles(), telefono: telefonoDisponible(), rol: identidad.rol });
  // El dueño paga o cambia de plan ahí mismo; los candados de otros planes también lo llevan a su Membresía.
  const pagaAqui = identidad.rol === "dueno" && identidad.via !== "soporte" && !soporte;
  const membresia = `/asistente/${token}/ajustes#membresia`;
  if (pagaAqui) for (const i of items) if (i.bloqueado) i.href = membresia;
  const permitido = puedeVer(identidad.rol, activo);
  const prueba = evaluarPrueba(espacio, usados);
  const estado = espacio.estado === "activo" ? `Plan ${NOMBRE_PLAN(espacio.plan)}`
    : prueba.motivo === "vencida" ? "Prueba terminada: tus datos siguen aquí"
    : `Prueba ${NOMBRE_PLAN(espacio.plan)} · ${prueba.diasRestantes} ${prueba.diasRestantes === 1 ? "día" : "días"}${Number.isFinite(prueba.restantes) ? ` · ${prueba.restantes} movimientos` : ""}`;
  const enPrueba = espacio.estado !== "activo";
  const marca = <div className="min-w-0">
    <p className="flex items-center gap-1.5 font-[family-name:var(--font-display)] text-[11px] font-bold uppercase tracking-[.22em] text-[#c4a882]"><Rayo className="h-3.5 w-3.5 text-[#00f2ff]" />Nasus Assistant</p>
    <p className="mt-1 truncate font-[family-name:var(--font-display)] text-lg font-bold leading-tight">{espacio.nombre}</p>
    <p className={`mt-1 inline-flex max-w-full items-center gap-1.5 truncate rounded-full px-2 py-0.5 text-[11px] ${enPrueba ? "bg-amber-400/10 text-amber-200" : "bg-emerald-400/10 text-emerald-200"}`}><span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${enPrueba ? "bg-amber-300" : "bg-emerald-300"}`} />{estado}</p>
    {pagaAqui && (espacio.mp_estado === "paused" || (enPrueba && espacio.mp_estado !== "authorized")) && <a href={membresia} className="mt-2 block text-xs font-semibold text-[#c4a882] underline underline-offset-2">{espacio.mp_estado === "paused" ? "No pasó tu pago: arréglalo aquí" : "Activar mi plan"}</a>}
  </div>;
  const quien = <form method="post" action={`/api/asistente/${token}/salir`} className="flex items-center justify-between gap-2 text-xs text-zinc-500">
    <span className="truncate">{identidad.via === "soporte" ? "Soporte Nasus" : `${identidad.nombre ?? (identidad.via === "clave" ? "Con contraseña" : "Tú")} · ${NOMBRE_ROL[identidad.rol]}`}</span>
    {identidad.via !== "soporte" && <button className="shrink-0 underline-offset-2 hover:underline">Salir</button>}
  </form>;
  const asistente = <div className="grid grid-cols-2 gap-2 text-xs">
    <a href={`https://wa.me/${WA_ASISTENTE_NUMERO}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-[#25D366]/40 px-2 py-2 text-center font-semibold text-[#7be3a1] transition-colors hover:bg-[#25D366]/10">WhatsApp</a>
    <a href={MANUAL_RUTA} target="_blank" rel="noopener" className="rounded-lg border border-white/10 px-2 py-2 text-center font-semibold text-zinc-300 transition-colors hover:border-[#c4a882]/60">Manual</a>
  </div>;
  const on = (id: Parameters<typeof moduloActivo>[2]) => moduloActivo(espacio.plan, espacio.modulos, id);
  const dueno = identidad.rol === "dueno";
  const sugerencias = [
    on("inventario") && "¿Qué me falta?",
    on("inventario") && "Entraron 20 kg de azúcar",
    on("cobros") && "¿Quién me debe?",
    "Resumen de la semana",
    on("recordatorios") && "Recuérdame pagarle al proveedor el lunes a las 10",
    dueno && "Agrega un campo de caducidad a mis productos",
    dueno && "¿Qué tengo personalizado?",
  ].filter((x): x is string => typeof x === "string");

  return <div className="min-h-screen bg-[#050508] text-[#f6f3ec] lg:flex">
    <aside className="hidden w-64 shrink-0 flex-col gap-6 border-r border-white/[.07] bg-[#07070c] p-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:overflow-y-auto">
      {marca}
      <Enlaces items={items} activo={activo} />
      <div className="mt-auto space-y-3">{asistente}{quien}</div>
    </aside>
    <MenuMovil marca={marca} pie={<div className="space-y-3">{asistente}{quien}</div>}><Enlaces items={items} activo={activo} /></MenuMovil>
    <main className="min-w-0 flex-1 px-4 pb-28 pt-6 lg:px-10 lg:pt-10">
      <div className="nt-entra mx-auto max-w-5xl space-y-7">
        {soporte && <p className="rounded-lg border border-[#00f2ff]/30 px-3 py-2 text-xs text-[#00f2ff]">Vista de soporte de Nasus: entraste con tu sesión de admin, sin la contraseña del negocio.</p>}
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="group flex min-w-0 items-center gap-4">
            <Escena dibujo={ESCENA_SECCION[activo]} clave={activo} className="h-14 w-14 shrink-0 rounded-xl sm:h-16 sm:w-16" />
            <div className="min-w-0">
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight sm:text-3xl">{titulo}</h1>
            {subtitulo && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-zinc-400">{subtitulo}</p>}
            </div>
          </div>
          {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
        </header>
        {permitido ? children : <p className="rounded-xl border border-white/10 p-6 text-sm text-zinc-300">Tu rol no tiene acceso a esta sección. Pídeselo al dueño del negocio.</p>}
      </div>
    </main>
    <Ayuda token={token} seccion={activo} sugerencias={sugerencias} puedeEscribir={!soporte} listas={[...listas]} />
    {llamadas && <LlamadasEntrantes token={token} />}
  </div>;
}
