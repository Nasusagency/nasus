import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { ARTICULOS_MES } from "@/lib/asistente/articulos";
import { enlacePublico, enlaceVista, listarArticulos } from "@/lib/asistente/articulos-store";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Tabla, Td, Th, Vacio, fecha } from "../_tablero/ui";

export const dynamic = "force-dynamic";

const ESTADO: Record<string, string> = { generando: "✍️ Redactando", borrador: "👀 Por revisar", publicado: "✅ Publicado", error: "⚠️ No se pudo redactar" };

export default async function Articulos({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "seo");
  if (estado !== "activo") return <Shell {...t} activo="articulos" titulo="Artículos"><NoDisponible estado={estado} token={token} nombre="Artículos" /></Shell>;
  const { articulos, negocio } = await listarArticulos(espacio.id).catch(() => ({ articulos: [], negocio: null }));

  return <Shell {...t} activo="articulos" titulo="Artículos" subtitulo={`Para que te encuentren en Google. Hasta ${ARTICULOS_MES} al mes; nada se publica sin tu SÍ.`}>
    {articulos.length === 0 ? <Vacio>Pídele uno a tu asistente: «Escribe un artículo sobre cómo elegir el mejor café para tu cafetería». Te manda la vista previa y respondes PUBLICAR o DESCARTAR.</Vacio>
      : <Tabla cabeza={<><Th>Artículo</Th><Th>Estado</Th><Th>Fecha</Th><Th /></>}>
        {articulos.map((a) => <tr key={a.id} className="border-t border-white/5">
          <Td>{a.titulo ?? a.tema}</Td><Td className="whitespace-nowrap">{ESTADO[a.estado] ?? a.estado}</Td>
          <Td className="whitespace-nowrap">{fecha(a.publicado_at ?? a.created_at)}</Td>
          <Td className="whitespace-nowrap">{a.estado === "publicado" && negocio && a.slug ? <a href={enlacePublico(negocio, a.slug)} target="_blank" rel="noopener" className="text-[#c4a882] underline">Ver</a>
            : a.estado === "borrador" ? <a href={enlaceVista(a.id)} target="_blank" rel="noopener noreferrer" className="text-[#c4a882] underline">Revisar</a> : null}</Td>
        </tr>)}
      </Tabla>}
    {negocio && <p className="text-xs text-zinc-500">Tus artículos publicados viven en nasus.mx/n/{negocio}.</p>}
  </Shell>;
}
