import * as store from "@/lib/asistente/store";
import { cargarEsquema } from "@/lib/asistente/esquema-store";
import { camposActivos, mostrarValor, type EsquemaNegocio } from "@/lib/asistente/esquema";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { Seccion, Tabla, Td, Th, Vacio, fecha } from "../_tablero/ui";

export const dynamic = "force-dynamic";

/** Tablas propias que el dueño creó con su asistente (Pro). */
export default async function Tablas({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { espacio } = t;
  const [tablas, esquema] = await Promise.all([
    store.listarObjetosConRegistros(espacio.id, 200).catch(() => []),
    cargarEsquema(espacio.id).catch((): EsquemaNegocio => ({ objetos: [], campos: [] })),
  ]);

  return <Shell {...t} activo="tablas" titulo="Mis tablas" subtitulo="Las que armaste con tu asistente.">
    {tablas.length === 0 ? <Vacio>Aún no tienes tablas propias. Pídele a tu asistente, por ejemplo: «Quiero llevar mis pedidos con cliente, fecha de entrega y anticipo».</Vacio>
      : tablas.map((tb) => {
        const cols = camposActivos(esquema.campos, `o:${tb.clave}`);
        return <Seccion key={tb.id} titulo={tb.nombre}>
          {tb.registros.length === 0 ? <Vacio>Sin registros todavía. Díselo a tu asistente: «guarda en {tb.nombre.toLowerCase()} …».</Vacio>
            : <Tabla cabeza={<><Th>Fecha</Th>{cols.map((c) => <Th key={c.clave}>{c.nombre}</Th>)}</>}>
              {tb.registros.map((r) => <tr key={r.id} className="border-t border-white/5"><Td className="whitespace-nowrap">{fecha(r.created_at)}</Td>{cols.map((c) => <Td key={c.clave}>{mostrarValor(c, r.datos[c.clave])}</Td>)}</tr>)}
            </Tabla>}
        </Seccion>;
      })}
  </Shell>;
}
