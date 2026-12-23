import { calcularSaldos, calcularStock, fmtCantidad, fmtMonto } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";
import { leerPerfil } from "@/lib/asistente/perfil";
import { moduloActivo } from "@/lib/asistente/modulos";
import { agruparConversaciones } from "@/lib/asistente/whatsapp-propio";
import { cuentaDe, listarMensajes } from "@/lib/asistente/whatsapp-propio-store";
import { contarLeadsNuevos } from "@/lib/asistente/leads-store";
import InstalarApp from "./InstalarApp";
import Shell from "./_tablero/Shell";
import { Arranque } from "./_tablero/Datos";
import { abrirTablero } from "./_tablero/abrir";
import { AbrirAyuda } from "./_tablero/Ayuda";
import { Seccion, Tarjeta, Vacio, fecha } from "./_tablero/ui";

export const dynamic = "force-dynamic";

const DIA = 86_400_000;
/** Salidas de los últimos 7 días (fuera del render: Date.now no es puro). */
const ventasRecientes = <T extends { anulado_at: string | null; tipo: string; created_at: string }>(movs: T[], ahora = Date.now()) =>
  movs.filter((m) => !m.anulado_at && m.tipo === "salida" && new Date(m.created_at).getTime() >= ahora - 7 * DIA);

/** Inicio del tablero: lo importante de un vistazo, según los módulos que el negocio tiene encendidos. */
export default async function Inicio({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const frases = leerPerfil(espacio.perfil)?.frases;
  const on = (id: Parameters<typeof moduloActivo>[2]) => moduloActivo(espacio.plan, espacio.modulos, id);
  const conInventario = on("inventario"), conCobros = on("cobros"), conRecordatorios = on("recordatorios"), conWhatsapp = on("whatsapp_propio");

  const conLeads = moduloActivo(espacio.plan, espacio.modulos, "leads");
  const [productos, movs, pagos, recordatorios, cuentaWa, leadsNuevos] = await Promise.all([
    conInventario ? store.listarProductos(espacio.id) : Promise.resolve([]),
    conInventario || conCobros ? store.listarMovimientos(espacio.id) : Promise.resolve([]),
    conCobros ? store.listarPagos(espacio.id) : Promise.resolve([]),
    conRecordatorios ? store.listarRecordatorios(espacio.id).catch(() => []) : Promise.resolve([]),
    conWhatsapp ? cuentaDe(espacio.id).catch(() => null) : Promise.resolve(null),
    conLeads ? contarLeadsNuevos(espacio.id).catch(() => null) : Promise.resolve(null),
  ]);
  const sinResponder = cuentaWa && cuentaWa.estado !== "desconectada" ? agruparConversaciones(await listarMensajes(espacio.id).catch(() => [])).filter((c) => c.sinResponder > 0).length : null;

  const ventas = ventasRecientes(movs);
  const vendido = ventas.reduce((s, m) => s + (m.monto ?? 0), 0);
  const stock = conInventario ? calcularStock(productos, movs) : [];
  const porSurtir = stock.filter((f) => f.bajo || f.stock <= 0);
  const saldos = conCobros ? calcularSaldos(movs, pagos) : [];
  const porCobrar = saldos.reduce((s, x) => s + x.saldo, 0);
  const nombre = new Map(productos.map((p) => [p.id, p.nombre]));
  const base = `/asistente/${token}`;

  return <Shell {...t} activo="inicio" titulo="Inicio" subtitulo="Lo importante de tu negocio, al día."
    acciones={<>
      <AbrirAyuda className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold text-[#f6f3ec] hover:border-[#00f2ff]/60">⚡ Pregúntale a tu asistente</AbrirAyuda>
      <InstalarApp conClave={!!espacio.tablero_clave_hash} />
      <a href={`/api/asistente/${token}/excel`} className="rounded-lg bg-[#c4a882] px-4 py-2 text-sm font-semibold text-black">Excel</a>
      <a href={`/api/asistente/${token}/pdf`} className="rounded-lg border border-[#c4a882] px-4 py-2 text-sm font-semibold text-[#c4a882]">PDF</a>
    </>}>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {conInventario && <Tarjeta etiqueta="Ventas · 7 días" valor={fmtMonto(vendido)} detalle={`${ventas.length} ${ventas.length === 1 ? "salida" : "salidas"}`} href={`${base}/inventario`} />}
      {conCobros && <Tarjeta etiqueta="Por cobrar" valor={fmtMonto(porCobrar)} detalle={`${saldos.length} ${saldos.length === 1 ? "persona" : "personas"}`} href={`${base}/cobros`} />}
      {conInventario && <Tarjeta etiqueta="Por surtir" valor={porSurtir.length} detalle={porSurtir.length ? porSurtir.slice(0, 3).map((f) => f.producto.nombre).join(", ") : "Todo en orden"} href={`${base}/inventario`} alerta={porSurtir.length > 0} />}
      {conRecordatorios && <Tarjeta etiqueta="Recordatorios" valor={recordatorios.length} detalle={recordatorios[0] ? `Próximo: ${fecha(recordatorios[0].vence_at)}` : "Sin pendientes"} href={`${base}/recordatorios`} />}
      {leadsNuevos != null && <Tarjeta etiqueta="Leads nuevos" valor={leadsNuevos} detalle="Desde tu página o tus redes" href={`${base}/leads`} alerta={leadsNuevos > 0} />}
      {sinResponder != null && <Tarjeta etiqueta="WhatsApp sin responder" valor={sinResponder} href={`${base}/whatsapp`} alerta={sinResponder > 0} />}
    </div>

    {conInventario && !productos.length && !movs.length && <Arranque t={t} titulo="Empieza aquí: trae lo que ya tienes" ejemplo={frases?.[0] ?? "Tengo 200 kg de azúcar y 48 refrescos"} />}

    {conInventario && <Seccion titulo="Últimos movimientos">
      {movs.length === 0 ? <Vacio>Todavía no hay movimientos. Escríbele a tu asistente, por ejemplo: «Vendí 3 cajas de refresco a Don Juan en $450».</Vacio>
        : <ul className="divide-y divide-white/5 rounded-lg border border-white/10 text-sm">{movs.slice(0, 6).map((m) => <li key={m.id} className={`flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 ${m.anulado_at ? "text-zinc-600 line-through" : ""}`}>
          <span>{m.tipo === "entrada" ? "📥" : "📤"} {fmtCantidad(m.cantidad)} {nombre.get(m.producto_id) ?? ""}{m.contraparte ? <span className="text-zinc-400"> · {m.contraparte}</span> : null}</span>
          <span className="font-mono text-zinc-400">{m.monto != null ? fmtMonto(m.monto) : ""} <span className="text-xs">{fecha(m.created_at)}</span></span>
        </li>)}</ul>}
    </Seccion>}

    <Seccion titulo="Pídeselo a tu asistente" nota="Por WhatsApp o con el botón de ayuda, abajo a la derecha.">
      <ul className="grid gap-2 text-sm text-zinc-300 sm:grid-cols-2">
        {frases ? frases.map((f) => <li key={f} className="rounded-lg border border-white/10 p-3">«{f}»</li>) : <>
          {conInventario && <li className="rounded-lg border border-white/10 p-3">«Me llegaron 20 kg de azúcar»</li>}
          {conInventario && <li className="rounded-lg border border-white/10 p-3">«¿Qué me falta?»</li>}
          {conCobros && <li className="rounded-lg border border-white/10 p-3">«¿Quién me debe?»</li>}
          {conRecordatorios && <li className="rounded-lg border border-white/10 p-3">«Recuérdame cobrarle a Don Juan el viernes»</li>}
        </>}
        <li className="rounded-lg border border-white/10 p-3">«Agrega a Juan 33 1234 5678» (para tu equipo)</li>
        <li className="rounded-lg border border-white/10 p-3">DESHACER anula lo último que registraste</li>
        <li className="rounded-lg border border-white/10 p-3">📎 Mándale tu Excel o CSV y lo carga solo</li>
      </ul>
    </Seccion>

    <p className="text-xs text-zinc-500">Para salir de todos tus dispositivos, escríbele CERRAR SESIONES a tu asistente.</p>
  </Shell>;
}
