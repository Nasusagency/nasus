import Link from "next/link";
import * as store from "@/lib/asistente/store";
import { MODULOS, incluido, moduloActivo } from "@/lib/asistente/modulos";
import { PLANES } from "@/lib/asistente/planes";
import InstalarApp from "../InstalarApp";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { Seccion } from "../_tablero/ui";
import Modulos from "./Modulos";
import Equipo from "./Equipo";
import { NOMBRE_ROL, puede, rolesAsignables } from "@/lib/asistente/roles";

export const dynamic = "force-dynamic";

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
      <Modulos token={token} modulos={modulos} protegido={puede(t.identidad.rol, "modulos") && !t.soporte} />
    </Seccion>

    <Seccion titulo="Tu equipo" nota={<>Para agregar a alguien, escríbele a tu asistente: «Agrega a Juan 33 1234 5678». Cada quien entra escribiendo TABLERO desde su número.{espacio.plan === "basica" ? " Encargados (pueden casi todo menos el equipo) desde Pro." : ""}</>}>
      <Equipo token={token} roles={rolesAsignables(espacio.plan)} nombres={NOMBRE_ROL} esDueno={puede(t.identidad.rol, "equipo") && !t.soporte} puedeCerrarPropia={t.identidad.via === "sesion"}
        personas={miembros.map((m) => ({ id: m.id, nombre: m.nombre, numero: m.numero.slice(-4), rol: m.rol, yo: m.id === t.identidad.miembroId }))} />
    </Seccion>

    <Seccion titulo="Acceso y descargas">
      <div className="space-y-3 rounded-xl border border-white/10 p-4 text-sm text-zinc-300">
        <p>Cada persona entra escribiéndole TABLERO a su asistente: le llega un enlace de un solo uso. CERRAR SESIONES la saca de todos sus dispositivos. {espacio.tablero_clave_hash ? "También hay contraseña del dueño (para la app en iPhone o una compu compartida); se cambia escribiendo CONTRASEÑA y la nueva clave." : "Si instalas la app en iPhone, pon una contraseña escribiéndole CONTRASEÑA y la clave: la app no recibe enlaces."}</p>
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
