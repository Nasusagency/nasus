import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { calcularSaldos, calcularStock, evaluarPrueba, fmtCantidad, fmtMonto } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";

export const metadata: Metadata = { title: "Tu tablero · Nasus Assistant", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

const fecha = (iso: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(iso));

/** Tablero de demo: el enlace secreto (64 hex) es el acceso. Roles y login llegan con el plan de pago. */
export default async function Tablero({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const espacio = await store.getEspacioPorToken(token);
  if (!espacio) notFound();

  const [productos, movs, pagos, usados] = await Promise.all([
    store.listarProductos(espacio.id), store.listarMovimientos(espacio.id), store.listarPagos(espacio.id), store.contarMovimientos(espacio.id),
  ]);
  const stock = calcularStock(productos, movs);
  const saldos = calcularSaldos(movs, pagos);
  const prueba = evaluarPrueba(espacio, usados);
  const nombreProducto = new Map(productos.map((p) => [p.id, p]));
  const total = saldos.reduce((s, x) => s + x.saldo, 0);

  return <main className="min-h-screen bg-[#050508] text-[#f6f3ec] px-4 py-8">
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#c4a882]">Nasus Assistant · Básica</p>
          <h1 className="text-2xl font-bold">{espacio.nombre}</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {espacio.estado === "activo" ? "Plan activo" : prueba.motivo === "vencida" ? "Prueba terminada: tus datos siguen aquí" : `Prueba: ${prueba.diasRestantes} ${prueba.diasRestantes === 1 ? "día" : "días"} y ${prueba.restantes} movimientos restantes`}
          </p>
        </div>
        <a href={`/api/asistente/${token}/excel`} className="rounded-lg bg-[#c4a882] px-5 py-3 text-sm font-semibold text-black">Descargar Excel</a>
      </header>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Inventario</h2>
        {stock.length === 0 ? <p className="text-sm text-zinc-400">Aún no hay productos. Escríbele al asistente: «Tengo 200 kg de azúcar».</p> : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-left text-zinc-400"><tr><th className="px-3 py-2">Producto</th><th className="px-3 py-2 text-right">Hay</th><th className="px-3 py-2">Unidad</th><th className="px-3 py-2"></th></tr></thead>
              <tbody>{stock.map((f) => <tr key={f.producto.id} className="border-t border-white/5">
                <td className="px-3 py-2">{f.producto.nombre}</td>
                <td className="px-3 py-2 text-right font-mono">{fmtCantidad(f.stock)}</td>
                <td className="px-3 py-2 text-zinc-400">{f.producto.unidad}</td>
                <td className="px-3 py-2 text-amber-400">{f.bajo ? "⚠️ bajo" : ""}</td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Por cobrar {saldos.length > 0 && <span className="text-sm font-normal text-zinc-400">· {fmtMonto(total)}</span>}</h2>
        {saldos.length === 0 ? <p className="text-sm text-zinc-400">Nadie te debe nada por ahora.</p> : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-sm"><tbody>{saldos.map((s) => <tr key={s.contraparte} className="border-t border-white/5 first:border-t-0">
              <td className="px-3 py-2">{s.contraparte}</td><td className="px-3 py-2 text-right font-mono">{fmtMonto(s.saldo)}</td>
            </tr>)}</tbody></table>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Últimos movimientos</h2>
        {movs.length === 0 ? <p className="text-sm text-zinc-400">Todavía no hay movimientos.</p> : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-left text-zinc-400"><tr><th className="px-3 py-2">Fecha</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Producto</th><th className="px-3 py-2 text-right">Cant.</th><th className="px-3 py-2">Con</th><th className="px-3 py-2 text-right">Monto</th></tr></thead>
              <tbody>{movs.slice(0, 40).map((m) => <tr key={m.id} className={`border-t border-white/5 ${m.anulado_at ? "text-zinc-600 line-through" : ""}`}>
                <td className="whitespace-nowrap px-3 py-2">{fecha(m.created_at)}</td>
                <td className="px-3 py-2">{m.tipo === "entrada" ? "📥 Entrada" : "📤 Salida"}</td>
                <td className="px-3 py-2">{nombreProducto.get(m.producto_id)?.nombre ?? "—"}</td>
                <td className="px-3 py-2 text-right font-mono">{fmtCantidad(m.cantidad)}</td>
                <td className="px-3 py-2">{m.contraparte ?? ""}</td>
                <td className="px-3 py-2 text-right font-mono">{m.monto != null ? `${fmtMonto(m.monto)}${m.fiado ? " (a deber)" : ""}` : ""}</td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-xs text-zinc-500">Para corregir algo, escríbele al asistente (DESHACER anula lo último). Este enlace es privado: no lo compartas.</p>
    </div>
  </main>;
}
