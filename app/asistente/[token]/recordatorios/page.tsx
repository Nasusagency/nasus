import * as store from "@/lib/asistente/store";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Tabla, Td, Th, Vacio, fecha } from "../_tablero/ui";

export const dynamic = "force-dynamic";

export default async function Recordatorios({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "recordatorios");
  if (estado !== "activo") return <Shell {...t} activo="recordatorios" titulo="Recordatorios"><NoDisponible estado={estado} token={token} nombre="Recordatorios" /></Shell>;
  const lista = await store.listarRecordatorios(espacio.id);

  return <Shell {...t} activo="recordatorios" titulo="Recordatorios" subtitulo="Te llegan por WhatsApp a la hora que pediste.">
    {lista.length === 0 ? <Vacio>No hay pendientes. Pídele a tu asistente: «Recuérdame pagarle al proveedor el lunes a las 10».</Vacio>
      : <Tabla cabeza={<><Th>Cuándo</Th><Th>Qué</Th></>}>{lista.map((r) => <tr key={r.id} className="border-t border-white/5"><Td className="whitespace-nowrap">{fecha(r.vence_at)}</Td><Td>{r.texto}</Td></tr>)}</Tabla>}
    <p className="text-xs text-zinc-500">Para cancelar uno: «Cancela el recordatorio de pagarle al proveedor».</p>
  </Shell>;
}
