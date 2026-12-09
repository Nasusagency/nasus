import { DIAS_ANUNCIOS, NOMBRE_PLATAFORMA, desdeHace, fmtGasto, resumirAnuncios, textoResultados } from "@/lib/asistente/anuncios";
import { listarMetricas } from "@/lib/asistente/anuncios-sync";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Tabla, Td, Th, Vacio } from "../_tablero/ui";

export const dynamic = "force-dynamic";

export default async function Anuncios({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "anuncios");
  if (estado !== "activo") return <Shell {...t} activo="anuncios" titulo="Anuncios"><NoDisponible estado={estado} token={token} nombre="Anuncios" /></Shell>;
  const metricas = await listarMetricas(espacio.id, desdeHace(DIAS_ANUNCIOS)).catch(() => null);
  const a = metricas ? resumirAnuncios(metricas, desdeHace(DIAS_ANUNCIOS)) : null;

  return <Shell {...t} activo="anuncios" titulo="Anuncios" subtitulo={`Google y Meta · últimos ${DIAS_ANUNCIOS} días`}>
    {!a ? <Vacio>No pudimos leer tus anuncios ahora. Intenta en un rato.</Vacio>
      : a.campanas.length === 0 ? <Vacio>Aún no hay datos. Nuestro equipo conecta tus cuentas de Meta y Google Ads contigo; después se actualizan solas cada día.</Vacio> : <>
        <div className="grid gap-3 sm:grid-cols-2">{a.porPlataforma.map((p) => <div key={p.plataforma} className="rounded-xl border border-white/10 p-4">
          <p className="text-xs text-zinc-400">{NOMBRE_PLATAFORMA[p.plataforma]}</p>
          <p className="mt-1 font-mono text-2xl">{fmtGasto(p.gasto, p.moneda)}</p>
          <p className="text-xs text-zinc-400">{p.impresiones.toLocaleString("es-MX")} impresiones · {p.clics.toLocaleString("es-MX")} clics{p.cpc != null ? ` · ${fmtGasto(p.cpc, p.moneda)} por clic` : ""}{textoResultados(p, p.moneda)}</p>
        </div>)}</div>
        <Tabla cabeza={<><Th>Campaña</Th><Th>Dónde</Th><Th derecha>Gasto</Th><Th derecha>Impresiones</Th><Th derecha>Clics</Th><Th derecha>Por clic</Th>{a.conResultados && <><Th derecha>Resultados</Th><Th derecha>Costo c/u</Th></>}</>}>
          {a.campanas.map((c) => <tr key={`${c.plataforma}:${c.campana}`} className="border-t border-white/5">
            <Td>{c.campana}</Td><Td className="text-zinc-400">{c.plataforma === "meta" ? "Meta" : "Google"}</Td>
            <Td derecha mono className="whitespace-nowrap">{fmtGasto(c.gasto, c.moneda)}</Td><Td derecha mono>{c.impresiones.toLocaleString("es-MX")}</Td>
            <Td derecha mono>{c.clics.toLocaleString("es-MX")}</Td><Td derecha mono className="whitespace-nowrap">{c.cpc != null ? fmtGasto(c.cpc, c.moneda) : "—"}</Td>
            {a.conResultados && <><Td derecha mono>{(c.resultados + c.conversaciones).toLocaleString("es-MX")}</Td><Td derecha mono className="whitespace-nowrap">{c.costoResultado != null ? fmtGasto(c.costoResultado, c.moneda) : "—"}</Td></>}
          </tr>)}
        </Tabla>
        {!a.conResultados && <p className="text-xs text-zinc-500">Para ver cuántos clientes te trae cada anuncio hay que conectar el pixel a tu sitio web. Nuestro equipo lo hace contigo.</p>}
      </>}
  </Shell>;
}
