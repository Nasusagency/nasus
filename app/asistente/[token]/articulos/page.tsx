import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { ARTICULOS_MES, TEMA_AUTO, redactandoAhora } from "@/lib/asistente/articulos";
import { enlacePublico, enlaceVista, listarArticulos } from "@/lib/asistente/articulos-store";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Tabla, Td, Th, fecha } from "../_tablero/ui";
import { PedirArticulo, RevisarArticulo } from "./UnClic";

export const dynamic = "force-dynamic";

const ESTADO: Record<string, string> = { generando: "✍️ Redactando", borrador: "👀 Por revisar", publicado: "✅ Publicado", error: "⚠️ No se pudo redactar" };

export default async function Articulos({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "seo");
  if (estado !== "activo") return <Shell {...t} activo="articulos" titulo="Artículos"><NoDisponible estado={estado} token={token} nombre="Artículos" /></Shell>;
  const { articulos, negocio } = await listarArticulos(espacio.id).catch(() => ({ articulos: [], negocio: null }));
  const esDueno = t.identidad.rol === "dueno" && !t.soporte;
  const enCurso = redactandoAhora(articulos);

  return <Shell {...t} activo="articulos" titulo="Artículos" subtitulo={`Para que te encuentren en Google. Hasta ${ARTICULOS_MES} al mes; nada se publica sin tu SÍ.`}>
    {esDueno ? <PedirArticulo token={token} ocupado={enCurso} /> : <p className="text-sm text-zinc-400">Los artículos los pide y aprueba el dueño.</p>}
    {articulos.length > 0 && <Tabla cabeza={<><Th>Artículo</Th><Th>Estado</Th><Th>Fecha</Th><Th /></>}>
        {articulos.map((a) => <tr key={a.id} className="border-t border-white/5">
          <Td>{a.titulo ?? (a.tema === TEMA_AUTO ? "Eligiendo tema…" : a.tema)}</Td><Td className="whitespace-nowrap">{ESTADO[a.estado] ?? a.estado}</Td>
          <Td className="whitespace-nowrap">{fecha(a.publicado_at ?? a.created_at)}</Td>
          <Td className="whitespace-nowrap">{a.estado === "publicado" && negocio && a.slug ? <a href={enlacePublico(negocio, a.slug)} target="_blank" rel="noopener" className="text-[#c4a882] underline">Ver</a>
            : a.estado === "borrador" ? <span className="inline-flex flex-wrap items-center gap-3"><a href={enlaceVista(a.id)} target="_blank" rel="noopener noreferrer" className="text-[#c4a882] underline">Leer</a>{esDueno && <RevisarArticulo token={token} id={a.id} />}</span> : null}</Td>
        </tr>)}
      </Tabla>}
    {negocio && <p className="text-xs text-zinc-500">Tus artículos publicados viven en nasus.mx/n/{negocio}.</p>}
  </Shell>;
}
