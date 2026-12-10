import { calcularSaldos, fmtMonto } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import Shell from "../_tablero/Shell";
import { Arranque, BarraDatos } from "../_tablero/Datos";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Seccion, Tabla, Td, Th, Vacio, fecha } from "../_tablero/ui";

export const dynamic = "force-dynamic";

export default async function Cobros({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "cobros");
  if (estado !== "activo") return <Shell {...t} activo="cobros" titulo="Cobros y fiado"><NoDisponible estado={estado} token={token} nombre="Cobros y fiado" /></Shell>;

  const [movs, pagos] = await Promise.all([store.listarMovimientos(espacio.id), store.listarPagos(espacio.id)]);
  const saldos = calcularSaldos(movs, pagos);
  const total = saldos.reduce((s, x) => s + x.saldo, 0);

  return <Shell {...t} activo="cobros" titulo="Cobros y fiado" subtitulo={saldos.length ? `Te deben ${fmtMonto(total)}` : "Nadie te debe por ahora"}
    acciones={saldos.length || pagos.length ? <BarraDatos t={t} hoja="cobros" sugerido="ventas" /> : undefined}>
    {!saldos.length && !pagos.length && <Arranque t={t} titulo="¿Alguien te debe de antes?" ejemplo="Le fié 2 cajas a Doña Mary en $300" sugerido="ventas" />}
    <Seccion titulo="Quién te debe">
      {saldos.length === 0 ? <Vacio>Cuando vendas a crédito, díselo a tu asistente: «Le fié 2 cajas a Doña Mary en $300».</Vacio>
        : <Tabla cabeza={<><Th>Persona</Th><Th derecha>Debe</Th></>}>{saldos.map((s) => <tr key={s.contraparte} className="border-t border-white/5"><Td>{s.contraparte}</Td><Td derecha mono>{fmtMonto(s.saldo)}</Td></tr>)}</Tabla>}
    </Seccion>
    <Seccion titulo="Pagos recibidos" nota="Para registrar uno: «Doña Mary me pagó $150».">
      {pagos.length === 0 ? <Vacio>Todavía no hay pagos.</Vacio>
        : <Tabla cabeza={<><Th>Fecha</Th><Th>Persona</Th><Th derecha>Monto</Th></>}>{pagos.slice(0, 100).map((p) => <tr key={p.id} className={`border-t border-white/5 ${p.anulado_at ? "text-zinc-600 line-through" : ""}`}><Td className="whitespace-nowrap">{fecha(p.created_at)}</Td><Td>{p.contraparte}</Td><Td derecha mono>{fmtMonto(p.monto)}</Td></tr>)}</Tabla>}
    </Seccion>
  </Shell>;
}
