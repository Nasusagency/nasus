import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { MAX_AUTOMATIZACIONES, describirAccion, describirDisparo } from "@/lib/asistente/automatizaciones";
import { listar } from "@/lib/asistente/automatizaciones-store";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Tabla, Td, Th, Vacio, fecha } from "../_tablero/ui";

export const dynamic = "force-dynamic";

export default async function Automatizaciones({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "automatizaciones");
  if (estado !== "activo") return <Shell {...t} activo="automatizaciones" titulo="Automatizaciones"><NoDisponible estado={estado} token={token} nombre="Automatizaciones" /></Shell>;
  const lista = await listar(espacio.id).catch(() => []);

  return <Shell {...t} activo="automatizaciones" titulo="Automatizaciones" subtitulo={`«Cuando pase esto, haz aquello». Hasta ${MAX_AUTOMATIZACIONES} activas.`}>
    {lista.length === 0 ? <Vacio>Pídeselo a tu asistente, por ejemplo: «Cada lunes a las 9 mándame lo que me falta» o «Avísame cuando alguien me deba más de 15 días».</Vacio>
      : <Tabla cabeza={<><Th>Nombre</Th><Th>Cuándo</Th><Th>Qué hace</Th><Th>Estado</Th><Th>Próxima</Th></>}>
        {lista.map((a) => <tr key={a.id} className="border-t border-white/5">
          <Td>{a.nombre}</Td><Td>{describirDisparo(a.disparo)}</Td><Td>{describirAccion(a.accion)}</Td>
          <Td className="whitespace-nowrap">{a.estado === "activa" ? "▶️ Activa" : "⏸️ Pausada"}</Td>
          <Td className="whitespace-nowrap">{a.proxima_at ? fecha(a.proxima_at) : ""}</Td>
        </tr>)}
      </Tabla>}
    <p className="text-xs text-zinc-500">Para pausar, reanudar o borrar: «Pausa la 2», «Borra la de faltantes».</p>
  </Shell>;
}
