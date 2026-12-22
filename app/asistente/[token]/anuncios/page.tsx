import { DIAS_ANUNCIOS, NOMBRE_PLATAFORMA, desdeHace, fmtGasto, resumirAnuncios, textoResultados } from "@/lib/asistente/anuncios";
import { listarMetricas } from "@/lib/asistente/anuncios-sync";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import SinLigar from "./ClientesAnuncio";
import * as store from "@/lib/asistente/store";
import { fmtMonto } from "@/lib/asistente/core";
import { clientesPorAnuncio } from "@/lib/asistente/anuncios-clientes";
import { listarOrigenes } from "@/lib/asistente/anuncios-clientes-store";
import { NoDisponible, Seccion, Tabla, Td, Th, Vacio } from "../_tablero/ui";
import Promocionar, { PausarTodo, type CampanaVista } from "./Promocionar";
import { anunciosConfigurado, cuentasAnunciosMetaDe } from "@/lib/asistente/anuncios-cuentas";
import { listarCampanas, revisarCampanas, type Campana } from "@/lib/asistente/anuncios-campanas";
import { ERRORES_CAMPANA, MIN_DIARIO_MXN, OBJETIVOS_ANUNCIO, TEXTO_ESTADO_CAMPANA, TOPES_ANUNCIOS, fmtMXN, textoEstadoCuenta, textoResumenCampana } from "@/lib/asistente/anuncios-crear";
import { cuentasRedesDe } from "@/lib/asistente/redes-store";

const fecha = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" }) : null;
const vistaCampana = (c: Campana): CampanaVista => ({
  id: c.id, nombre: c.nombre, objetivo: OBJETIVOS_ANUNCIO[c.objetivo].nombre, zona: c.zona, resumen: textoResumenCampana(c), estado: c.estado,
  estadoTxt: TEXTO_ESTADO_CAMPANA[c.estado], error: c.error, gasto: c.gasto != null ? fmtMXN(Number(c.gasto)) : null,
  impresiones: c.impresiones != null ? Number(c.impresiones) : null, clics: c.clics != null ? Number(c.clics) : null, fin: c.estado === "activa" ? fecha(c.fin_at) : null,
});

/** Campañas creadas desde Nasus (fase 2). Revisa en Meta las encendidas, con tope de tiempo para no frenar la página. */
async function promocion(espacioId: string) {
  let campanas = await listarCampanas(espacioId);
  const revisar = revisarCampanas(espacioId, campanas).catch(() => false);
  const cambio = await Promise.race([revisar, new Promise<boolean>((ok) => setTimeout(() => ok(false), 6000))]);
  if (cambio) campanas = await listarCampanas(espacioId);
  const [cuentas, redes] = await Promise.all([cuentasAnunciosMetaDe(espacioId), cuentasRedesDe(espacioId).catch(() => [])]);
  return { campanas, cuentas, hayPagina: redes.some((r) => r.red === "facebook" && r.estado === "conectada") };
}

export const dynamic = "force-dynamic";

export default async function Anuncios({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "anuncios");
  if (estado !== "activo") {
    // Sin el módulo igual se muestra «Pausar todos» si algo de Nasus sigue encendido en Meta.
    const encendidas = t.identidad.rol !== "equipo" ? (await listarCampanas(espacio.id).catch(() => [])).filter((c) => c.estado === "activa" || c.estado === "activando") : [];
    return <Shell {...t} activo="anuncios" titulo="Anuncios">
      {encendidas.length > 0 && <PausarTodo token={token} n={encendidas.length} />}
      <NoDisponible estado={estado} token={token} nombre="Anuncios" />
    </Shell>;
  }
  const promo = anunciosConfigurado() || t.identidad.rol !== "equipo" ? await promocion(espacio.id).catch(() => null) : null;
  const topes = TOPES_ANUNCIOS[espacio.plan];
  const verPromo = !!promo && !!topes && (anunciosConfigurado() || promo.campanas.length > 0);
  const metricas = await listarMetricas(espacio.id, desdeHace(DIAS_ANUNCIOS)).catch(() => null);
  // Clientes por anuncio: quién escribió a su WhatsApp desde un anuncio y qué compró después.
  const origenes = await listarOrigenes(espacio.id, `${desdeHace(DIAS_ANUNCIOS)}T00:00:00Z`).catch(() => []);
  const porAnuncio = origenes.length ? await Promise.all([store.listarContactos(espacio.id), store.listarMovimientos(espacio.id)])
    .then(([c, m]) => clientesPorAnuncio(origenes, c, m, metricas ?? [], desdeHace(DIAS_ANUNCIOS))).catch(() => null) : null;
  const a = metricas ? resumirAnuncios(metricas, desdeHace(DIAS_ANUNCIOS)) : null;

  return <Shell {...t} activo="anuncios" titulo="Anuncios" subtitulo={`Google y Meta · últimos ${DIAS_ANUNCIOS} días`}>
    {verPromo && promo && topes && <Promocionar token={token} topes={{ ...topes, minDiario: MIN_DIARIO_MXN }} errores={ERRORES_CAMPANA} hayPagina={promo.hayPagina}
      esDueno={t.identidad.rol === "dueno" && !t.soporte && anunciosConfigurado()} campanas={promo.campanas.map(vistaCampana)}
      cuentas={anunciosConfigurado() ? promo.cuentas.map((c) => { const e = textoEstadoCuenta(c.estado_meta); const ok = c.estado === "conectada" && e.ok && c.moneda === "MXN"; return { id: c.cuenta_id, nombre: c.nombre ?? "Cuenta publicitaria", ok, motivo: ok ? null : c.estado !== "conectada" ? "vuelve a conectarla" : c.moneda !== "MXN" ? "por ahora solo cuentas en pesos (MXN)" : e.txt.toLowerCase() }; }) : []} />}
    {porAnuncio && <Seccion titulo="Clientes por anuncio" nota={`Personas que escribieron a tu WhatsApp desde un anuncio en los últimos ${DIAS_ANUNCIOS} días y lo que han comprado desde entonces.`}>
      <Tabla cabeza={<><Th>Anuncio o campaña</Th><Th derecha>Escribieron</Th><Th derecha>Compraron</Th><Th derecha>Vendiste</Th><Th derecha>Gasto</Th><Th derecha>Costo por cliente</Th></>}>
        {porAnuncio.filas.map((f) => <tr key={f.clave} className="border-t border-white/5"><Td>{f.nombre}</Td><Td derecha mono>{f.personas}</Td><Td derecha mono>{f.clientes}</Td><Td derecha mono className="whitespace-nowrap">{f.ventas ? fmtMonto(f.ventas) : "—"}</Td>
          <Td derecha mono className="whitespace-nowrap">{f.gasto != null ? fmtGasto(f.gasto, f.moneda) : "—"}</Td><Td derecha mono className="whitespace-nowrap">{f.costoCliente != null ? fmtGasto(f.costoCliente, f.moneda) : "—"}</Td></tr>)}
      </Tabla>
      {porAnuncio.sinLigar.length > 0 && t.identidad.rol !== "equipo" && !t.soporte && <div className="mt-3"><SinLigar token={token} gente={porAnuncio.sinLigar} /></div>}
    </Seccion>}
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
