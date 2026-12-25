import * as store from "@/lib/asistente/store";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { PERSONAS_TABLERO, PUBLICO_TODOS, muestra, palabrasDe, pesos } from "@/lib/simulador/core";
import { POBLACION } from "@/lib/simulador/motor";
import { SIMULACIONES_MES } from "@/lib/simulador/planes";
import { listarSimulaciones, simulacionesMes } from "@/lib/simulador/store";
import Simulador from "@/app/simulador/Simulador";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Seccion, Tabla, Td, Th, Vacio, fecha } from "../_tablero/ui";
import QuePaso from "./QuePaso";

export const dynamic = "force-dynamic";

const GANO = { a: "Ganó A", b: "Ganó B", empate: "Empate" } as const;

export default async function PaginaSimulador({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "simulador");
  if (estado !== "activo") return <Shell {...t} activo="simulador" titulo="Simulador"><NoDisponible estado={estado} token={token} nombre="El simulador" /></Shell>;
  const [productos, hechas, usadas] = await Promise.all([
    store.listarProductos(espacio.id).catch(() => []), listarSimulaciones(espacio.id).catch(() => null), simulacionesMes(espacio.id).catch(() => 0),
  ]);
  const puede = !t.soporte && t.identidad.rol !== "equipo";
  return <Shell {...t} activo="simulador" titulo="Simulador" subtitulo="Prueba una idea, un precio o dos versiones con 200 personas simuladas antes de gastar.">
    {puede ? <Simulador gente={muestra(POBLACION, PUBLICO_TODOS, PERSONAS_TABLERO, "tablero")} tablero={{ token, restantes: Math.max(0, SIMULACIONES_MES[espacio.plan] - usadas), productos: productos.slice(0, 200).map((p) => ({ nombre: p.nombre, precio: p.precio ?? null })) }} />
      : <Vacio>Las simulaciones las corre el dueño o un encargado.</Vacio>}
    <Seccion titulo="Tus simulaciones" nota="Cuando lo pruebes de verdad, anota qué pasó: así sabes qué tanto le atina con tu negocio.">
      {!hechas ? <Vacio>No se pudieron leer. Recarga la página.</Vacio> : !hechas.length ? <Vacio>Todavía no hay. La primera aparece aquí en cuanto termine.</Vacio>
        : <Tabla cabeza={<><Th>Idea</Th><Th>Resultado</Th><Th>Fecha</Th><Th>¿Qué pasó de verdad?</Th></>}>
          {hechas.map((s) => <tr key={s.id} className="border-t border-white/5 align-top">
            <Td><b className="text-[#f6f3ec]">{s.entrada.a.producto}</b>{s.entrada.a.precio !== null && ` · ${pesos(s.entrada.a.precio)}`}{s.entrada.b && <><br /><span className="text-zinc-500">contra</span> {s.entrada.b.producto}{s.entrada.b.precio !== null && ` · ${pesos(s.entrada.b.precio)}`}</>}{s.resultado.resumen && <p className="mt-1 text-xs text-zinc-400">{s.resultado.resumen.titular}</p>}</Td>
            <Td className="whitespace-nowrap">{s.resultado.gana ? GANO[s.resultado.gana] : `${s.resultado.conteos.compra ?? 0} de ${s.resultado.personas} ${palabrasDe(s.resultado).harian}`}</Td>
            <Td className="whitespace-nowrap">{fecha(s.created_at)}</Td>
            <Td><QuePaso token={token} id={s.id} dos={!!s.entrada.b} real={s.real} bloqueado={!puede} /></Td>
          </tr>)}
        </Tabla>}
    </Seccion>
  </Shell>;
}
