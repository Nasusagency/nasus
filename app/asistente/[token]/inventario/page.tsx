import Link from "next/link";
import { calcularStock, fmtCantidad, fmtMonto } from "@/lib/asistente/core";
import { leerPerfil } from "@/lib/asistente/perfil";
import * as store from "@/lib/asistente/store";
import { cargarEsquema } from "@/lib/asistente/esquema-store";
import { camposActivos, mostrarValor, type EsquemaNegocio } from "@/lib/asistente/esquema";
import { moduloActivo } from "@/lib/asistente/modulos";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { calcularFichas } from "@/lib/asistente/directorio";
import { filasAvanzadas, fmtPorcentaje } from "@/lib/asistente/inventario-avanzado";
import Shell from "../_tablero/Shell";
import { Arranque, BarraDatos } from "../_tablero/Datos";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Seccion, Tabla, Td, Th, Vacio, fecha } from "../_tablero/ui";

export const dynamic = "force-dynamic";

export default async function Inventario({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "inventario");
  if (estado !== "activo") return <Shell {...t} activo="inventario" titulo="Inventario"><NoDisponible estado={estado} token={token} nombre="Inventario" /></Shell>;

  const avanzado = moduloActivo(espacio.plan, espacio.modulos, "inventario_avanzado");
  const [productos, movs, esquema, pagos, contactos] = await Promise.all([
    store.listarProductos(espacio.id), store.listarMovimientos(espacio.id),
    cargarEsquema(espacio.id).catch((): EsquemaNegocio => ({ objetos: [], campos: [] })),
    avanzado ? store.listarPagos(espacio.id) : Promise.resolve([]),
    avanzado ? store.listarContactos(espacio.id).catch(() => []) : Promise.resolve([]),
  ]);
  const colsProd = camposActivos(esquema.campos, "productos");
  const colsMov = camposActivos(esquema.campos, "movimientos");
  const stock = calcularStock(productos, movs);
  const nombre = new Map(productos.map((p) => [p.id, p.nombre]));
  const avanzadas = avanzado ? filasAvanzadas(productos, movs, calcularFichas(contactos, movs, pagos, productos)) : null;

  return <Shell {...t} activo="inventario" titulo="Inventario" subtitulo={`${stock.length} ${stock.length === 1 ? "producto" : "productos"}`}
    acciones={stock.length > 0 ? <BarraDatos t={t} hoja="inventario" sugerido="productos" /> : undefined}>
    {stock.length === 0 && <Arranque t={t} titulo="Carga tu inventario" ejemplo={leerPerfil(espacio.perfil)?.frases[0] ?? "Tengo 200 kg de azúcar y 48 refrescos"} sugerido="productos" />}
    <Seccion titulo="Existencias">
      {stock.length === 0 ? <Vacio>Aún no hay productos.</Vacio> : <Tabla cabeza={<><Th>Producto</Th><Th derecha>Hay</Th><Th>Unidad</Th>{colsProd.map((c) => <Th key={c.clave}>{c.nombre}</Th>)}<Th /></>}>
        {stock.map((f) => <tr key={f.producto.id} className="border-t border-white/5">
          <Td>{f.producto.nombre}</Td><Td derecha mono>{fmtCantidad(f.stock)}</Td><Td className="text-zinc-400">{f.producto.unidad}</Td>
          {colsProd.map((c) => <Td key={c.clave}>{mostrarValor(c, f.producto.extra?.[c.clave])}</Td>)}
          <Td className="text-amber-400">{f.stock <= 0 ? "⚠️ agotado" : f.bajo ? "⚠️ bajo" : ""}</Td>
        </tr>)}
      </Tabla>}
    </Seccion>

    {avanzadas ? <Seccion titulo={<>Reorden y márgenes <span className="text-sm font-normal text-zinc-400">· últimos 30 días</span></>} nota="* Mínimo sugerido con lo que vendes al día y 7 días de surtido. «Pedir» cubre 14 días.">
      {avanzadas.length === 0 ? <Vacio>Aún no hay productos.</Vacio> : <Tabla cabeza={<><Th>Producto</Th><Th>SKU</Th><Th derecha>Costo</Th><Th derecha>Precio</Th><Th derecha>Margen</Th><Th derecha>Vendido</Th><Th derecha>Ganancia</Th><Th derecha>Mínimo</Th><Th derecha>Alcanza</Th><Th derecha>Pedir</Th><Th>Proveedor</Th></>}>
        {avanzadas.map((f) => <tr key={f.producto} className="border-t border-white/5">
          <Td>{f.producto}</Td><Td mono className="text-zinc-400">{f.sku}</Td>
          <Td derecha mono>{f.costo != null ? fmtMonto(f.costo) : ""}</Td><Td derecha mono>{f.precio != null ? fmtMonto(f.precio) : ""}</Td>
          <Td derecha mono className={f.margen != null && f.margen < 0 ? "text-red-400" : ""}>{fmtPorcentaje(f.margen)}</Td>
          <Td derecha mono className="whitespace-nowrap">{f.vendido ? `${fmtCantidad(f.vendido)} ${f.unidad}` : ""}</Td>
          <Td derecha mono>{f.utilidad != null && f.vendido ? fmtMonto(f.utilidad) : ""}</Td>
          <Td derecha mono>{f.minimo != null ? `${fmtCantidad(f.minimo)}${f.minimoSugerido ? "*" : ""}` : ""}</Td>
          <Td derecha className="whitespace-nowrap">{f.alcanza != null ? `${f.alcanza} d` : ""}</Td>
          <Td derecha mono className="whitespace-nowrap text-amber-400">{f.pedir ? `${fmtCantidad(f.pedir)} ${f.unidad}` : ""}</Td>
          <Td>{f.proveedor}</Td>
        </tr>)}
      </Tabla>}
    </Seccion> : <p className="text-xs text-zinc-500">¿Quieres costos, márgenes y qué pedir a cada proveedor? Viene en Inventario avanzado (<Link href="/asistente/planes" className="underline">plan Pro</Link>).</p>}

    <Seccion titulo="Movimientos" nota="Para corregir algo, escríbele DESHACER a tu asistente: anula lo último que registraste.">
      {movs.length === 0 ? <Vacio>Todavía no hay movimientos.</Vacio> : <Tabla cabeza={<><Th>Fecha</Th><Th>Tipo</Th><Th>Producto</Th><Th derecha>Cant.</Th><Th>Con</Th><Th derecha>Monto</Th>{colsMov.map((c) => <Th key={c.clave}>{c.nombre}</Th>)}</>}>
        {movs.slice(0, 100).map((m) => <tr key={m.id} className={`border-t border-white/5 ${m.anulado_at ? "text-zinc-600 line-through" : ""}`}>
          <Td className="whitespace-nowrap">{fecha(m.created_at)}</Td><Td>{m.tipo === "entrada" ? "📥 Entrada" : "📤 Salida"}</Td>
          <Td>{nombre.get(m.producto_id) ?? "—"}</Td><Td derecha mono>{fmtCantidad(m.cantidad)}</Td><Td>{m.contraparte ?? ""}</Td>
          <Td derecha mono>{m.monto != null ? `${fmtMonto(m.monto)}${m.fiado ? " (a deber)" : ""}` : ""}</Td>
          {colsMov.map((c) => <Td key={c.clave}>{mostrarValor(c, m.extra?.[c.clave])}</Td>)}
        </tr>)}
      </Tabla>}
      {movs.length > 100 && <p className="mt-2 text-xs text-zinc-500">Mostrando los últimos 100. Todos están en el Excel.</p>}
    </Seccion>
  </Shell>;
}
