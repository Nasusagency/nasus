import Link from "next/link";
import * as store from "@/lib/asistente/store";
import { MODULOS, incluido, moduloActivo } from "@/lib/asistente/modulos";
import { PLANES } from "@/lib/asistente/planes";
import InstalarApp from "../InstalarApp";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { Seccion } from "../_tablero/ui";
import Modulos from "./Modulos";

export const dynamic = "force-dynamic";

const ocultar = (numero: string) => `•••• ${numero.slice(-4)}`;

export default async function Ajustes({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const miembros = await store.listarMiembros(espacio.id).catch(() => []);
  const plan = PLANES.find((p) => p.id === espacio.plan);
  const modulos = MODULOS.map((m) => ({ id: m.id, nombre: m.nombre, descripcion: m.descripcion, incluido: incluido(espacio.plan, m.id), encendido: moduloActivo(espacio.plan, espacio.modulos, m.id), desde: PLANES.find((p) => p.id === m.desde)?.nombre ?? "" }));

  return <Shell {...t} activo="ajustes" titulo="Ajustes">
    <Seccion titulo="Tu plan">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4 text-sm">
        <p><b>{plan?.nombre ?? "Básica"}</b> <span className="text-zinc-400">· {espacio.estado === "activo" ? "activo" : espacio.estado === "prueba" ? "en prueba" : "terminado"}</span></p>
        <Link href="/asistente/planes" className="rounded-lg border border-[#c4a882] px-4 py-2 font-semibold text-[#c4a882]">Ver planes</Link>
      </div>
    </Seccion>

    <Seccion titulo="Módulos" nota="Lo que apagas desaparece del menú y tu asistente deja de ofrecerlo. Tus datos no se borran.">
      <Modulos token={token} modulos={modulos} protegido={!!espacio.tablero_clave_hash} />
    </Seccion>

    <Seccion titulo="Tu equipo" nota="Para agregar a alguien, escríbele a tu asistente: «Agrega a Juan 33 1234 5678».">
      <ul className="divide-y divide-white/5 rounded-lg border border-white/10 text-sm">{miembros.map((m, i) => <li key={i} className="flex justify-between gap-3 px-3 py-2">
        <span>{m.nombre ?? "Sin nombre"} <span className="font-mono text-zinc-500">{ocultar(m.numero)}</span></span>
        <span className="text-zinc-400">{m.rol === "dueno" ? "Dueño" : "Equipo"}</span>
      </li>)}</ul>
    </Seccion>

    <Seccion titulo="Acceso y descargas">
      <div className="space-y-3 rounded-xl border border-white/10 p-4 text-sm text-zinc-300">
        <p>{espacio.tablero_clave_hash ? "🔒 Tu tablero tiene contraseña. Para cambiarla, escríbele a tu asistente CONTRASEÑA y la nueva clave (cierra la sesión en todos los dispositivos)." : "🔓 Tu tablero se abre solo con el enlace. Protégelo escribiéndole a tu asistente CONTRASEÑA y la clave que quieras."}</p>
        <div className="flex flex-wrap gap-2">
          <InstalarApp conClave={!!espacio.tablero_clave_hash} />
          <a href={`/api/asistente/${token}/excel`} className="rounded-lg bg-[#c4a882] px-4 py-2 font-semibold text-black">Descargar Excel</a>
          <a href={`/api/asistente/${token}/pdf`} className="rounded-lg border border-[#c4a882] px-4 py-2 font-semibold text-[#c4a882]">Descargar PDF</a>
        </div>
        <p className="text-xs text-zinc-500">Para cancelar tu membresía, el dueño escribe CANCELAR MEMBRESÍA a su asistente.</p>
      </div>
    </Seccion>
  </Shell>;
}
