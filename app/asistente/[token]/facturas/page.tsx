import Link from "next/link";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { cuentaFacturamaDe, facturasDisponibles } from "@/lib/asistente/facturas-store";
import { vistaFacturas } from "@/lib/asistente/facturas-auto";
import { listarFiscales } from "@/lib/asistente/factura-enlace";
import { nombreMes } from "@/lib/facturacion/reglas";
import { fmtMonto } from "@/lib/asistente/core";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Seccion, Tarjeta, Vacio, fecha } from "../_tablero/ui";
import { DetalleFactura } from "../caja/Factura";
import Automatico from "./Automatico";
import Clientes from "./Clientes";
import Productos from "./Productos";
import Global from "./Global";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const QUIEN = { cliente: "la pidió el cliente", auto: "sola", equipo: "en la caja" } as const;

/** Facturas del negocio con su propia cuenta de Facturama: qué se hace solo, qué falta y todo lo emitido. */
export default async function Facturas({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio, identidad } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "caja");
  if (estado !== "activo") return <Shell {...t} activo="facturas" titulo="Facturas"><NoDisponible estado={estado} token={token} nombre="Facturas" /></Shell>;
  const cuenta = facturasDisponibles() ? await cuentaFacturamaDe(espacio.id).catch(() => null) : null;
  if (!cuenta) return <Shell {...t} activo="facturas" titulo="Facturas" subtitulo="Conecta tu cuenta de Facturama y tus facturas salen solas.">
    <ol className="grid gap-3 sm:grid-cols-3">
      {[["1", "Conecta", "En «Tus cuentas» elige si ya tienes Facturama o si te la abrimos nosotros."], ["2", "Enciende", "Tu cliente pide su factura desde el ticket y le llega a su correo."], ["3", "Olvídate", "El día 1 sale sola la factura global con todo lo que nadie pidió."]].map(([n, h, p]) =>
        <li key={n} className="rounded-2xl border border-white/[.08] bg-white/[.02] p-5"><span className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#c4a882]">{n}</span><p className="mt-2 font-semibold">{h}</p><p className="mt-1 text-sm text-zinc-400">{p}</p></li>)}
    </ol>
    <Link href={`/asistente/${token}/conexiones#facturama`} className="mi-press inline-block rounded-xl bg-[#c4a882] px-5 py-3 text-sm font-bold text-[#050508]">Conectar mi facturación</Link>
  </Shell>;

  const [v, fiscales] = await Promise.all([vistaFacturas(espacio.id, cuenta), listarFiscales(espacio.id)]);
  const esDueno = identidad.rol === "dueno" && !t.soporte, gestiona = identidad.rol !== "equipo" && !t.soporte;
  const hechas = v.facturas.filter((f) => f.estado === "timbrada");
  return <Shell {...t} activo="facturas" titulo="Facturas" subtitulo={cuenta.produccion ? "Con tu cuenta de Facturama. Lo encendido trabaja solo." : "Modo de prueba: estas facturas no valen ante el SAT. Cuando estés listo, cambia a facturas reales en «Tus cuentas»."}>
    {cuenta.estado !== "conectada" && <p role="alert" className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-200">Facturama dejó de aceptar tu usuario o contraseña. <Link href={`/asistente/${token}/conexiones#facturama`} className="underline">Vuelve a conectarla</Link> para seguir facturando.</p>}
    <div className="grid gap-3 sm:grid-cols-3">
      <Tarjeta etiqueta={`Por facturar · ${nombreMes(v.mes)}`} valor={fmtMonto(v.actual.monto)} detalle={`${v.actual.ventas} ventas de la caja sin factura`} />
      <Tarjeta etiqueta="Últimas emitidas" valor={hechas.length} detalle={hechas.length ? `por ${fmtMonto(hechas.reduce((s, f) => s + (f.total ?? 0), 0))}` : "todavía ninguna"} />
      <Tarjeta etiqueta={`Pendiente · ${nombreMes(v.anterior)}`} valor={fmtMonto(v.previo.monto)} detalle={v.previo.ventas ? `${v.previo.ventas} ventas sin factura` : "nada pendiente"} alerta={v.previo.ventas > 0} />
    </div>
    {gestiona && v.previo.ventas > 0 && <Global token={token} mes={v.anterior} nombre={nombreMes(v.anterior)} ventas={v.previo.ventas} monto={fmtMonto(v.previo.monto)} />}
    {v.actual.fuera.ventas > 0 && <p className="text-xs text-zinc-500">No entran en la global {v.actual.fuera.ventas} ventas de este mes ({fmtMonto(v.actual.fuera.monto)}) que registraste por WhatsApp, a crédito o sin precio: el sistema no sabe cómo se pagaron. Revísalas con tu contador o cóbralas en la Caja.</p>}

    <Seccion titulo="Qué se hace solo">
      <Automatico token={token} puede={esDueno} estado={{ enlace: cuenta.enlace, auto_clientes: cuenta.auto_clientes, auto_global: cuenta.auto_global }} frecuentes={fiscales.filter((f) => f.siempre).length} />
    </Seccion>

    <Seccion titulo="Clientes con factura" nota="El nombre debe ser el mismo que usas al cobrarle en la Caja.">
      <Clientes token={token} puede={gestiona} clientes={fiscales} />
    </Seccion>

    <Seccion titulo="Productos con otro IVA" nota={`Todo lleva ${Math.round(cuenta.iva * 100)} % salvo lo que cambies aquí (p. ej. alimentos básicos al 0 %). Si tienes duda, pregúntale a tu contador.`}>
      <Productos token={token} puede={gestiona} productos={v.productos} ivaCuenta={cuenta.iva} />
    </Seccion>

    <Seccion titulo="Tus facturas">
      {v.facturas.length === 0 ? <Vacio>Aquí aparece cada factura, la pida tu cliente, salga sola o la hagas en la Caja.</Vacio>
        : <ul className="divide-y divide-white/5 rounded-2xl border border-white/10">{v.facturas.map((f) => <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
          <span className="text-xs text-zinc-500">{fecha(f.creada)}</span>
          <span className="min-w-0 flex-1 truncate">{f.tipo === "global" ? `Global de ${nombreMes(f.mes ?? v.anterior)} · ${f.ventas ?? 0} ventas` : f.razon}{f.folioVenta ? <span className="text-zinc-500"> · folio {f.folioVenta}</span> : null}</span>
          <span className="text-xs text-zinc-500">{QUIEN[f.quien]}</span>
          {f.total != null && <span className="font-mono">{fmtMonto(f.total)}</span>}
          {f.estado === "error" ? <p className="w-full text-xs text-amber-300">No se timbró. {f.tipo === "global" ? "Sus ventas siguen pendientes arriba." : "Se puede volver a pedir."}</p>
            : <DetalleFactura token={token} rol={t.soporte ? "equipo" : identidad.rol} factura={{ id: f.id, ventaId: "", estado: f.estado, uuid: f.uuid, total: f.total, rfc: f.rfc, folioVenta: f.folioVenta, creada: f.creada }} />}
        </li>)}</ul>}
    </Seccion>
  </Shell>;
}
