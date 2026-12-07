import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { calcularSaldos, calcularStock, evaluarPrueba, fmtCantidad, fmtMonto } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";
import { cookies } from "next/headers";
import { accesoTablero, cookieTablero } from "@/lib/asistente/clave";
import { cargarEsquema } from "@/lib/asistente/esquema-store";
import { camposActivos, mostrarValor, type EsquemaNegocio } from "@/lib/asistente/esquema";
import { DIAS_ANUNCIOS, NOMBRE_PLATAFORMA, desdeHace, fmtGasto, resumirAnuncios, textoResultados } from "@/lib/asistente/anuncios";
import { listarMetricas } from "@/lib/asistente/anuncios-sync";
import { moduloActivo } from "@/lib/asistente/modulos";
import { agruparConversaciones } from "@/lib/asistente/whatsapp-propio";
import { cuentaDe, listarMensajes, whatsappPropioListo } from "@/lib/asistente/whatsapp-propio-store";
import ConectarWhatsapp from "./ConectarWhatsapp";
import InstalarApp from "./InstalarApp";
import { COLOR_APP, nombreCorto } from "@/lib/asistente/app";
import { PLANES } from "@/lib/asistente/planes";
import { calcularFichas, filasDirectorio } from "@/lib/asistente/directorio";
import { filasAvanzadas, fmtPorcentaje } from "@/lib/asistente/inventario-avanzado";

export const viewport: Viewport = { themeColor: COLOR_APP };

/** El manifiesto hace instalable el tablero (ícono en el celular, abre en pantalla completa). */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const valido = /^[0-9a-f]{64}$/.test(token);
  const espacio = valido ? await store.getEspacioPorToken(token).catch(() => null) : null;
  return {
    title: "Tu tablero · Nasus Assistant",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
    ...(espacio ? {
      manifest: `/asistente/${token}/manifest.webmanifest`,
      icons: { apple: "/asistente/apple-touch-icon.png" },
      appleWebApp: { capable: true, title: nombreCorto(espacio.nombre), statusBarStyle: "black-translucent" as const },
    } : {}),
  };
}
export const dynamic = "force-dynamic";

const fecha = (iso: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(iso));

/** Tablero de demo: el enlace secreto (64 hex) es el acceso. Roles y login llegan con el plan de pago. */
export default async function Tablero({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const { token } = await params;
  const espacio = await store.getEspacioPorToken(token);
  if (!espacio) notFound();
  if (!accesoTablero(token, espacio.tablero_clave_hash, (await cookies()).get(cookieTablero(token))?.value)) {
    const { e } = await searchParams;
    return <Candado token={token} nombre={espacio.nombre} error={e === "1" ? "Contraseña incorrecta." : e === "limite" ? "Demasiados intentos. Espera 15 minutos." : e === "config" ? "No pudimos validar el acceso. Escríbenos." : null} />;
  }

  const [productos, movs, pagos, usados, esquema, tablas, contactos, metricas] = await Promise.all([
    store.listarProductos(espacio.id), store.listarMovimientos(espacio.id), store.listarPagos(espacio.id), store.contarMovimientos(espacio.id),
    cargarEsquema(espacio.id).catch((): EsquemaNegocio => ({ objetos: [], campos: [] })),
    store.listarObjetosConRegistros(espacio.id, 40).catch(() => []),
    moduloActivo(espacio.plan, espacio.modulos, "directorio") || moduloActivo(espacio.plan, espacio.modulos, "inventario_avanzado") ? store.listarContactos(espacio.id).catch(() => []) : null,
    moduloActivo(espacio.plan, espacio.modulos, "anuncios") ? listarMetricas(espacio.id, desdeHace(DIAS_ANUNCIOS)).catch(() => null) : null,
  ]);
  const avanzado = moduloActivo(espacio.plan, espacio.modulos, "inventario_avanzado");
  const conDirectorio = moduloActivo(espacio.plan, espacio.modulos, "directorio");
  // Campos propios del negocio: columnas extra en inventario y movimientos.
  const colsProd = camposActivos(esquema.campos, "productos");
  const colsMov = camposActivos(esquema.campos, "movimientos");
  const stock = calcularStock(productos, movs);
  const saldos = calcularSaldos(movs, pagos);
  const prueba = evaluarPrueba(espacio, usados);
  const nombreProducto = new Map(productos.map((p) => [p.id, p]));
  const total = saldos.reduce((s, x) => s + x.saldo, 0);
  const fichas = contactos ? calcularFichas(contactos, movs, pagos, productos) : [];
  const directorio = conDirectorio && contactos ? filasDirectorio(fichas) : null;
  const avanzadas = avanzado ? filasAvanzadas(productos, movs, fichas) : null;
  const conAnuncios = moduloActivo(espacio.plan, espacio.modulos, "anuncios");
  const conWhatsapp = moduloActivo(espacio.plan, espacio.modulos, "whatsapp_propio");
  const cuentaWa = conWhatsapp ? await cuentaDe(espacio.id).catch(() => null) : null;
  const sinResponder = cuentaWa ? agruparConversaciones(await listarMensajes(espacio.id).catch(() => [])).filter((c) => c.sinResponder > 0).length : 0;
  const anuncios = metricas ? resumirAnuncios(metricas, desdeHace(DIAS_ANUNCIOS)) : null;

  return <main className="min-h-screen bg-[#050508] text-[#f6f3ec] px-4 py-8">
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#c4a882]">Nasus Assistant · {PLANES.find((p) => p.id === espacio.plan)?.nombre ?? "Básica"}</p>
          <h1 className="text-2xl font-bold">{espacio.nombre}</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {espacio.estado === "activo" ? "Plan activo" : prueba.motivo === "vencida" ? "Prueba terminada: tus datos siguen aquí" : `Prueba: ${prueba.diasRestantes} ${prueba.diasRestantes === 1 ? "día" : "días"}${Number.isFinite(prueba.restantes) ? ` y ${prueba.restantes} movimientos restantes` : ""}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <InstalarApp conClave={!!espacio.tablero_clave_hash} />
          <a href={`/api/asistente/${token}/excel`} className="rounded-lg bg-[#c4a882] px-5 py-3 text-sm font-semibold text-black">Descargar Excel</a>
          <a href={`/api/asistente/${token}/pdf`} className="rounded-lg border border-[#c4a882] px-5 py-3 text-sm font-semibold text-[#c4a882]">Descargar PDF</a>
        </div>
      </header>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Inventario</h2>
        {stock.length === 0 ? <p className="text-sm text-zinc-400">Aún no hay productos. Escríbele al asistente: «Tengo 200 kg de azúcar».</p> : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-left text-zinc-400"><tr><th className="px-3 py-2">Producto</th><th className="px-3 py-2 text-right">Hay</th><th className="px-3 py-2">Unidad</th>{colsProd.map((c) => <th key={c.clave} className="px-3 py-2">{c.nombre}</th>)}<th className="px-3 py-2"></th></tr></thead>
              <tbody>{stock.map((f) => <tr key={f.producto.id} className="border-t border-white/5">
                <td className="px-3 py-2">{f.producto.nombre}</td>
                <td className="px-3 py-2 text-right font-mono">{fmtCantidad(f.stock)}</td>
                <td className="px-3 py-2 text-zinc-400">{f.producto.unidad}</td>
                {colsProd.map((c) => <td key={c.clave} className="px-3 py-2">{mostrarValor(c, f.producto.extra?.[c.clave])}</td>)}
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
              <thead className="bg-white/5 text-left text-zinc-400"><tr><th className="px-3 py-2">Fecha</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Producto</th><th className="px-3 py-2 text-right">Cant.</th><th className="px-3 py-2">Con</th><th className="px-3 py-2 text-right">Monto</th>{colsMov.map((c) => <th key={c.clave} className="px-3 py-2">{c.nombre}</th>)}</tr></thead>
              <tbody>{movs.slice(0, 40).map((m) => <tr key={m.id} className={`border-t border-white/5 ${m.anulado_at ? "text-zinc-600 line-through" : ""}`}>
                <td className="whitespace-nowrap px-3 py-2">{fecha(m.created_at)}</td>
                <td className="px-3 py-2">{m.tipo === "entrada" ? "📥 Entrada" : "📤 Salida"}</td>
                <td className="px-3 py-2">{nombreProducto.get(m.producto_id)?.nombre ?? "—"}</td>
                <td className="px-3 py-2 text-right font-mono">{fmtCantidad(m.cantidad)}</td>
                <td className="px-3 py-2">{m.contraparte ?? ""}</td>
                <td className="px-3 py-2 text-right font-mono">{m.monto != null ? `${fmtMonto(m.monto)}${m.fiado ? " (a deber)" : ""}` : ""}</td>
                {colsMov.map((c) => <td key={c.clave} className="px-3 py-2">{mostrarValor(c, m.extra?.[c.clave])}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      {avanzadas && <section>
        <h2 className="mb-3 text-lg font-semibold">Reorden y márgenes <span className="text-sm font-normal text-zinc-400">· últimos 30 días</span></h2>
        {avanzadas.length === 0 ? <p className="text-sm text-zinc-400">Aún no hay productos.</p> : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-left text-zinc-400"><tr><th className="px-3 py-2">Producto</th><th className="px-3 py-2">SKU</th><th className="px-3 py-2 text-right">Costo</th><th className="px-3 py-2 text-right">Precio</th><th className="px-3 py-2 text-right">Margen</th><th className="px-3 py-2 text-right">Vendido</th><th className="px-3 py-2 text-right">Ganancia</th><th className="px-3 py-2 text-right">Mínimo</th><th className="px-3 py-2 text-right">Alcanza</th><th className="px-3 py-2 text-right">Pedir</th><th className="px-3 py-2">Proveedor</th></tr></thead>
              <tbody>{avanzadas.map((f) => <tr key={f.producto} className="border-t border-white/5">
                <td className="px-3 py-2">{f.producto}</td>
                <td className="px-3 py-2 font-mono text-zinc-400">{f.sku}</td>
                <td className="px-3 py-2 text-right font-mono">{f.costo != null ? fmtMonto(f.costo) : ""}</td>
                <td className="px-3 py-2 text-right font-mono">{f.precio != null ? fmtMonto(f.precio) : ""}</td>
                <td className={`px-3 py-2 text-right font-mono ${f.margen != null && f.margen < 0 ? "text-red-400" : ""}`}>{fmtPorcentaje(f.margen)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-mono">{f.vendido ? `${fmtCantidad(f.vendido)} ${f.unidad}` : ""}</td>
                <td className="px-3 py-2 text-right font-mono">{f.utilidad != null && f.vendido ? fmtMonto(f.utilidad) : ""}</td>
                <td className="px-3 py-2 text-right font-mono" title={f.minimoSugerido ? "Sugerido por lo que vendes al día" : undefined}>{f.minimo != null ? `${fmtCantidad(f.minimo)}${f.minimoSugerido ? "*" : ""}` : ""}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">{f.alcanza != null ? `${f.alcanza} d` : ""}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-amber-400">{f.pedir ? `${fmtCantidad(f.pedir)} ${f.unidad}` : ""}</td>
                <td className="px-3 py-2">{f.proveedor}</td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-zinc-500">* Mínimo sugerido con lo que vendes al día y 7 días de surtido. «Pedir» cubre 14 días.</p>
      </section>}

      {conWhatsapp && <section>
        <h2 className="mb-3 text-lg font-semibold">Tu WhatsApp del negocio</h2>
        {cuentaWa && cuentaWa.estado !== "desconectada" ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 p-3">
          <p className="text-sm">{cuentaWa.nombre_verificado ?? "Número conectado"} <span className="font-mono text-zinc-400">{cuentaWa.numero_visible}</span>{cuentaWa.estado === "error" && <span className="ml-2 text-amber-400">hay que reconectar</span>}</p>
          <a href={`/asistente/${token}/whatsapp`} className="rounded-lg bg-[#25D366] px-4 py-2 text-sm font-semibold text-[#050508]">Abrir bandeja{sinResponder ? ` (${sinResponder})` : ""}</a>
        </div> : !whatsappPropioListo() ? <p className="text-sm text-zinc-400">Muy pronto podrás conectar aquí el número de WhatsApp de tu negocio. Te avisamos.</p>
          : !espacio.tablero_clave_hash ? <p className="text-sm text-zinc-400">Para conectar tu número, primero protege tu tablero: escríbele a tu asistente <b>CONTRASEÑA</b> seguido de la clave que quieras.</p>
          : <div className="space-y-2 rounded-lg border border-white/10 p-3 text-sm text-zinc-300">
            <p>Conecta el número de tu negocio: tus clientes te escriben ahí y tú respondes desde aquí, con todo tu equipo.</p>
            <p className="text-xs text-zinc-500">Importante: el número deja de funcionar en la app de WhatsApp del teléfono (se usa desde aquí). Usa un número dedicado al negocio. Meta te pedirá agregar una tarjeta para sus tarifas de mensajes.</p>
            <ConectarWhatsapp token={token} appId={process.env.NEXT_PUBLIC_META_APP_ID ?? ""} configId={process.env.NEXT_PUBLIC_META_ES_CONFIG_ID ?? ""} />
          </div>}
      </section>}

      {conAnuncios && <section>
        <h2 className="mb-3 text-lg font-semibold">Anuncios <span className="text-sm font-normal text-zinc-400">· últimos {DIAS_ANUNCIOS} días</span></h2>
        {!anuncios ? <p className="text-sm text-zinc-400">No pudimos leer tus anuncios ahora.</p> : anuncios.campanas.length === 0 ? <p className="text-sm text-zinc-400">Aún no hay datos. Nuestro equipo conecta tus cuentas de Meta y Google Ads contigo; después se actualizan solas cada día.</p> : <>
          <div className="mb-3 grid gap-3 sm:grid-cols-2">{anuncios.porPlataforma.map((p) => <div key={p.plataforma} className="rounded-lg border border-white/10 p-3">
            <p className="text-xs text-zinc-400">{NOMBRE_PLATAFORMA[p.plataforma]}</p>
            <p className="mt-1 font-mono text-xl">{fmtGasto(p.gasto, p.moneda)}</p>
            <p className="text-xs text-zinc-400">{p.impresiones.toLocaleString("es-MX")} impresiones · {p.clics.toLocaleString("es-MX")} clics{p.cpc != null ? ` · ${fmtGasto(p.cpc, p.moneda)} por clic` : ""}{textoResultados(p, p.moneda)}</p>
          </div>)}</div>
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-left text-zinc-400"><tr><th className="px-3 py-2">Campaña</th><th className="px-3 py-2">Dónde</th><th className="px-3 py-2 text-right">Gasto</th><th className="px-3 py-2 text-right">Impresiones</th><th className="px-3 py-2 text-right">Clics</th><th className="px-3 py-2 text-right">Por clic</th>{anuncios.conResultados && <><th className="px-3 py-2 text-right">Resultados</th><th className="px-3 py-2 text-right">Costo c/u</th></>}</tr></thead>
              <tbody>{anuncios.campanas.map((c) => <tr key={`${c.plataforma}:${c.campana}`} className="border-t border-white/5">
                <td className="px-3 py-2">{c.campana}</td>
                <td className="px-3 py-2 text-zinc-400">{c.plataforma === "meta" ? "Meta" : "Google"}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-mono">{fmtGasto(c.gasto, c.moneda)}</td>
                <td className="px-3 py-2 text-right font-mono">{c.impresiones.toLocaleString("es-MX")}</td>
                <td className="px-3 py-2 text-right font-mono">{c.clics.toLocaleString("es-MX")}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-mono">{c.cpc != null ? fmtGasto(c.cpc, c.moneda) : "—"}</td>
                {anuncios.conResultados && <><td className="px-3 py-2 text-right font-mono">{(c.resultados + c.conversaciones).toLocaleString("es-MX")}</td><td className="whitespace-nowrap px-3 py-2 text-right font-mono">{c.costoResultado != null ? fmtGasto(c.costoResultado, c.moneda) : "—"}</td></>}
              </tr>)}</tbody>
            </table>
          </div>
          {!anuncios.conResultados && <p className="mt-2 text-xs text-zinc-500">Para ver cuántos clientes te trae cada anuncio hay que conectar el pixel a tu sitio web. Nuestro equipo lo hace contigo.</p>}
        </>}
      </section>}

      {directorio && <section>
        <h2 className="mb-3 text-lg font-semibold">Clientes y proveedores</h2>
        {directorio.length === 0 ? <p className="text-sm text-zinc-400">Se agregan solos cuando registras con quién fue, por ejemplo: «Le vendí 3 cajas a Don Juan».</p> : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-left text-zinc-400"><tr><th className="px-3 py-2">Nombre</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Teléfono</th><th className="px-3 py-2">Productos</th><th className="px-3 py-2 text-right">Vendido</th><th className="px-3 py-2 text-right">Comprado</th><th className="px-3 py-2 text-right">Debe</th><th className="px-3 py-2">Última vez</th></tr></thead>
              <tbody>{directorio.slice(0, 100).map((f) => <tr key={f.nombre} className="border-t border-white/5">
                <td className="px-3 py-2">{f.nombre}{f.nota && <span className="block text-xs text-zinc-500">{f.nota}</span>}</td>
                <td className="px-3 py-2 text-zinc-400">{f.tipo}</td>
                <td className="whitespace-nowrap px-3 py-2 font-mono">{f.telefono}</td>
                <td className="px-3 py-2">{f.productos}</td>
                <td className="px-3 py-2 text-right font-mono">{f.vendido ? fmtMonto(f.vendido) : ""}</td>
                <td className="px-3 py-2 text-right font-mono">{f.comprado ? fmtMonto(f.comprado) : ""}</td>
                <td className="px-3 py-2 text-right font-mono">{f.debe > 0 ? fmtMonto(f.debe) : ""}</td>
                <td className="whitespace-nowrap px-3 py-2">{f.ultima ? fecha(f.ultima) : ""}</td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
      </section>}

      {tablas.map((t) => {
        const cols = camposActivos(esquema.campos, `o:${t.clave}`);
        return <section key={t.id}>
          <h2 className="mb-3 text-lg font-semibold">{t.nombre}</h2>
          {t.registros.length === 0 ? <p className="text-sm text-zinc-400">Sin registros todavía. Díselo al asistente, por ejemplo: «guarda en {t.nombre.toLowerCase()} …».</p> : (
            <div className="overflow-x-auto rounded-lg border border-white/10">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-left text-zinc-400"><tr><th className="px-3 py-2">Fecha</th>{cols.map((c) => <th key={c.clave} className="px-3 py-2">{c.nombre}</th>)}</tr></thead>
                <tbody>{t.registros.map((r) => <tr key={r.id} className="border-t border-white/5">
                  <td className="whitespace-nowrap px-3 py-2">{fecha(r.created_at)}</td>
                  {cols.map((c) => <td key={c.clave} className="px-3 py-2">{mostrarValor(c, r.datos[c.clave])}</td>)}
                </tr>)}</tbody>
              </table>
            </div>
          )}
        </section>;
      })}

      <p className="text-xs text-zinc-500">Para corregir algo, escríbele al asistente (DESHACER anula lo último). Este enlace es privado: no lo compartas.</p>
    </div>
  </main>;
}

function Candado({ token, nombre, error }: { token: string; nombre: string; error: string | null }) {
  return <main className="flex min-h-screen items-center justify-center bg-[#050508] px-4 text-[#f6f3ec]">
    <form method="post" action={`/api/asistente/${token}/acceso`} className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 p-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-[#c4a882]">Nasus Assistant</p>
        <h1 className="mt-1 text-xl font-bold">{nombre}</h1>
        <p className="mt-2 text-sm text-zinc-400">Este tablero tiene contraseña. En este dispositivo solo la pones una vez.</p>
      </div>
      <input name="clave" type="password" required autoFocus autoComplete="current-password" maxLength={128} aria-label="Contraseña" placeholder="Contraseña"
        className="w-full rounded-lg border border-white/20 bg-transparent px-3 py-3 text-base focus:border-[#00f2ff] focus:outline-none" />
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      <button className="w-full rounded-lg bg-[#c4a882] px-4 py-3 font-semibold text-black">Entrar</button>
      <p className="text-xs text-zinc-500">¿La olvidaste? El dueño puede cambiarla por WhatsApp escribiendo CONTRASEÑA y la nueva clave.</p>
    </form>
  </main>;
}
