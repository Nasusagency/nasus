import Link from "next/link";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { puede } from "@/lib/asistente/roles";
import { redInfo } from "@/lib/asistente/redes";
import { cuentasRedesDe } from "@/lib/asistente/redes-store";
import { NOMBRE_ESTADO, PUBLICACIONES_MES, REDES_PUBLICABLES, horarioSugerido, textoError } from "@/lib/asistente/publicaciones";
import { listar, usadasMes } from "@/lib/asistente/publicaciones-store";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Seccion, fecha } from "../_tablero/ui";
import Publicar, { CancelarPublicacion } from "./Publicar";

export const dynamic = "force-dynamic";

const COLOR: Record<string, string> = {
  programada: "bg-sky-500/15 text-sky-300", publicando: "bg-sky-500/15 text-sky-300", publicada: "bg-emerald-500/15 text-emerald-300",
  parcial: "bg-amber-500/15 text-amber-300", error: "bg-red-500/15 text-red-300", cancelada: "bg-white/10 text-zinc-400",
};

export default async function Publicaciones({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "redes");
  if (estado !== "activo") return <Shell {...t} activo="publicaciones" titulo="Publicaciones"><NoDisponible estado={estado} token={token} nombre="Publicaciones en redes" /></Shell>;
  const [cuentas, lista, usadas] = await Promise.all([cuentasRedesDe(espacio.id).catch(() => []), listar(espacio.id).catch(() => []), usadasMes(espacio.id).catch(() => 0)]);
  const publicables = cuentas.filter((c) => REDES_PUBLICABLES.includes(c.red) && c.estado === "conectada").map((c) => ({ id: c.id, red: c.red, nombre: c.nombre ?? redInfo(c.red).nombre, icono: redInfo(c.red).icono }));
  const puedePublicar = puede(t.identidad.rol, "modulos") && !t.soporte;
  const tope = PUBLICACIONES_MES[espacio.plan];

  return <Shell {...t} activo="publicaciones" titulo="Publicaciones" subtitulo={`Sube una foto o un video una vez y elige en qué redes y cuándo sale. ${usadas} de ${tope} este mes.`}>
    {!puedePublicar ? <p className="text-sm text-zinc-400">{t.soporte ? "Vista de soporte: Nasus no publica a nombre del negocio." : "Las publicaciones las programa el dueño o un encargado."}</p>
      : !publicables.length ? <p className="rounded-xl border border-white/10 p-4 text-sm text-zinc-300">Primero conecta tus redes. <Link href={`/asistente/${token}/conexiones#redes`} className="text-[#c4a882] underline">Ir a «Tus cuentas»</Link></p>
      : usadas >= tope ? <p className="rounded-xl border border-white/10 p-4 text-sm text-zinc-300">Ya usaste tus {tope} publicaciones de este mes. {espacio.plan === "pro" && <Link href="/asistente/planes" className="text-[#c4a882] underline">Pro Max trae 60</Link>}</p>
      : <Publicar token={token} cuentas={publicables} sugerido={horarioSugerido()} />}

    {lista.length > 0 && <Seccion titulo="Tus publicaciones">
      <ul className="space-y-2">{lista.map((p) => <li key={p.id} className="rounded-xl border border-white/10 p-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-zinc-400">{p.tipo === "video" ? "🎬 Video" : "🖼️ Foto"} · {fecha(p.publicada_at ?? p.programada_at ?? p.created_at)}</span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] ${COLOR[p.estado] ?? "bg-white/10 text-zinc-400"}`}>{NOMBRE_ESTADO[p.estado]}</span>
        </div>
        {p.texto && <p className="mt-1.5 line-clamp-2 whitespace-pre-line text-zinc-200">{p.texto}</p>}
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">{p.destinos.map((d) => <li key={d.cuenta} className="text-zinc-400">
          {redInfo(d.red).icono} {d.nombre ?? redInfo(d.red).nombre}{" "}
          {d.estado === "publicada" ? d.red === "tiktok" ? "✓ en tu bandeja de TikTok" : (d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-[#c4a882] underline">ver</a> : "✓")
            : d.estado === "error" ? <span className="text-red-300" title={textoError(d.error)}>✗ {textoError(d.error)}</span>
            : d.estado === "procesando" ? "procesando…" : null}
        </li>)}</ul>
        {p.estado === "programada" && puedePublicar && <CancelarPublicacion token={token} id={p.id} />}
      </li>)}</ul>
    </Seccion>}
  </Shell>;
}
