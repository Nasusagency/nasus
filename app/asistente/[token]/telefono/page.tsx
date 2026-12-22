import Link from "next/link";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { duracionTexto } from "@/lib/asistente/telefono";
import { cuentaTelDe, listarLlamadas, telefonoDisponible } from "@/lib/asistente/telefono-store";
import { ETIQUETA_ESTADO } from "@/lib/telefono/twilio-core";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import LlamarTel from "../_tablero/LlamarTel";
import { NoDisponible, Seccion, Vacio, fecha } from "../_tablero/ui";
import Marcador from "./Marcador";
import Nota from "./Nota";

export const dynamic = "force-dynamic";

/** Llamadas por teléfono con el número del negocio (su cuenta de Twilio): marcar, historial y notas. */
export default async function Telefono({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio, identidad } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "directorio");
  if (estado !== "activo") return <Shell {...t} activo="telefono" titulo="Llamadas"><NoDisponible estado={estado} token={token} nombre="Llamadas por teléfono" /></Shell>;
  const cuenta = telefonoDisponible() ? await cuentaTelDe(espacio.id).catch(() => null) : null;
  const llamadas = cuenta ? await listarLlamadas(espacio.id) : [];
  const puedeLlamar = !!cuenta && !t.soporte && identidad.via !== "soporte";
  return <Shell {...t} activo="telefono" titulo="Llamadas" subtitulo={cuenta ? `Con el número de tu negocio: ${cuenta.numero}. Suena tu celular, contestas y te comunicamos.` : "Llama a tus clientes con un número de tu negocio, sin dar tu celular."}>
    {!cuenta ? <div className="rounded-2xl border border-white/[.08] bg-white/[.02] p-6 text-sm text-zinc-300">
      <p>{telefonoDisponible() ? "Falta conectar tu cuenta de Twilio, el servicio que pone el número y las llamadas. Si no tienes, te la abrimos nosotros." : "Las llamadas por teléfono llegan pronto."}</p>
      {telefonoDisponible() && <Link href={`/asistente/${token}/conexiones#telefono`} className="mi-press mt-3 inline-block rounded-lg bg-[#c4a882] px-4 py-2 font-semibold text-black">Conectar</Link>}
    </div> : <>
      {cuenta.estado !== "conectada" && <p role="alert" className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-200">Twilio dejó de aceptar tus datos. <Link href={`/asistente/${token}/conexiones#telefono`} className="underline">Vuelve a conectar</Link>.</p>}
      {puedeLlamar && <Seccion titulo="Marcar"><Marcador token={token} /></Seccion>}
      <Seccion titulo="Historial">
        {llamadas.length === 0 ? <Vacio>Aquí queda cada llamada, con quién fue, cuánto duró y tu nota. También puedes llamar desde «Clientes» y «Leads de tu web».</Vacio>
          : <ul className="divide-y divide-white/5 rounded-2xl border border-white/10">{llamadas.map((l) => <li key={l.id} className="space-y-1.5 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span aria-label={l.direccion === "entrante" ? "Entrante" : "Saliente"} className={l.direccion === "entrante" && l.estado !== "terminada" ? "text-red-400" : "text-[#c4a882]"}>{l.direccion === "entrante" ? "↙" : "↗"}</span>
              <span className="min-w-0 flex-1 truncate"><b>{l.nombre ?? (l.numero === "oculto" ? "Número oculto" : l.numero)}</b>{l.nombre ? <span className="text-zinc-500"> · {l.numero}</span> : null}</span>
              <span className="text-xs text-zinc-500">{fecha(l.created_at)} · {l.direccion === "entrante" && l.estado !== "terminada" ? "Perdida" : ETIQUETA_ESTADO[l.estado]}{l.duracion_seg ? ` · ${duracionTexto(l.duracion_seg)}` : ""}</span>
              {puedeLlamar && l.numero !== "oculto" && <LlamarTel token={token} numero={l.numero} nombre={l.nombre}>Volver a llamar</LlamarTel>}
            </div>
            <Nota token={token} id={l.id} nota={l.nota} puede={puedeLlamar} />
          </li>)}</ul>}
      </Seccion>
    </>}
  </Shell>;
}
