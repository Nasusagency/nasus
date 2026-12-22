import Link from "next/link";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { puede } from "@/lib/asistente/roles";
import { SERVICIOS, enmascararCuenta, estadoConexion } from "@/lib/asistente/conexiones";
import { cuentasAnunciosDe, solicitudesDe } from "@/lib/asistente/conexiones-store";
import { botonDetectado, correoRespuesta, formClave, leerFormClave, siteUrl } from "@/lib/asistente/leads-store";
import { revisarDominio } from "@/lib/asistente/correo-dominio";
import { cuentaDe } from "@/lib/asistente/whatsapp-propio-store";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { Seccion, fecha } from "../_tablero/ui";
import Servicio from "./Servicio";
import Asistido from "./Asistido";
import Privacidad from "./Privacidad";
import { llamadasActivas } from "@/lib/asistente/llamadas-negocio";
import { SERVICIOS_NEGOCIO, esServicioNegocio } from "@/lib/asistente/conexiones";
import { ERRORES_REDES, REDES, redIncluida, servicioRed } from "@/lib/asistente/redes";
import { configurado } from "@/lib/asistente/redes-oauth";
import { cuentasRedesDe } from "@/lib/asistente/redes-store";
import { PLANES } from "@/lib/asistente/planes";
import Redes, { type RedVista } from "./Redes";
import AnunciosMeta from "./AnunciosMeta";
import MercadoPago from "./MercadoPago";
import Facturama from "./Facturama";
import Telefono from "./Telefono";
import VozSitio from "./VozSitio";
import { incluyeVoz, topesVoz } from "@/lib/asistente/voz-sitio";
import { configVoz, minutosVozMes, vozSitioLista } from "@/lib/asistente/voz-sitio-store";
import { cuentaTelDe, telefonoDisponible } from "@/lib/asistente/telefono-store";
import { cuentaFacturamaDe, facturasDisponibles } from "@/lib/asistente/facturas-store";
import { cuentaMpDe, mpNegocioConfigurado } from "@/lib/asistente/mercadopago-negocio";
import { anunciosConfigurado, cuentasAnunciosMetaDe } from "@/lib/asistente/anuncios-cuentas";
import { ERRORES_ANUNCIOS, textoEstadoCuenta } from "@/lib/asistente/anuncios-crear";

export const dynamic = "force-dynamic";

function Fila({ nombre, descripcion, estado, accion }: { nombre: string; descripcion: string; estado: "activo" | "apagado" | "no_incluido" | "conectada" | "sin_conectar"; accion: React.ReactNode }) {
  const etiqueta = estado === "conectada" ? ["Conectado", "bg-emerald-500/15 text-emerald-300"] : estado === "no_incluido" ? ["🔒 Plan superior", "bg-white/10 text-zinc-400"] : estado === "apagado" ? ["Apagado", "bg-white/10 text-zinc-400"] : ["Sin conectar", "bg-white/10 text-zinc-400"];
  return <li className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 p-4 text-sm">
    <div className="min-w-0"><p className="font-semibold">{nombre}</p><p className="text-xs text-zinc-400">{descripcion}</p></div>
    <div className="flex items-center gap-3"><span className={`rounded-full px-2 py-0.5 text-[11px] ${etiqueta[1]}`}>{etiqueta[0]}</span>{accion}</div>
  </li>;
}

export default async function Conexiones({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string; redes?: string; n?: string; redes_error?: string; anuncios?: string; anuncios_error?: string; mp?: string; mp_error?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  const sp = await searchParams;
  if ("candado" in t) return t.candado;
  const { token, espacio, identidad } = t;
  const base = `/asistente/${token}`;
  const [eWa, eLeads, eAnuncios] = [estadoModulo(espacio.plan, espacio.modulos, "whatsapp_propio"), estadoModulo(espacio.plan, espacio.modulos, "leads"), estadoModulo(espacio.plan, espacio.modulos, "anuncios")];
  const eCorreos = estadoModulo(espacio.plan, espacio.modulos, "correos");
  const eRedes = estadoModulo(espacio.plan, espacio.modulos, "redes");
  const gestiona = puede(identidad.rol, "modulos");
  const [wa, clave, solicitudes, cuentas, detectado, dominio, correoContacto, cuentasRedes, cuentasAds] = await Promise.all([
    eWa === "activo" ? cuentaDe(espacio.id).catch(() => null) : Promise.resolve(null),
    // Con leads encendido la clave se crea al abrir (idempotente): así la línea para pegar siempre está lista.
    eLeads === "activo" && puede(identidad.rol, "modulos") ? formClave(espacio.id).catch(() => null) : Promise.resolve(null),
    solicitudesDe(espacio.id).catch(() => []),
    cuentasAnunciosDe(espacio.id).catch(() => null),
    botonDetectado(espacio.id).catch(() => null),
    eCorreos === "activo" && gestiona ? revisarDominio(espacio.id).catch(() => null) : Promise.resolve(null),
    eLeads === "activo" && gestiona ? correoRespuesta(espacio.id).catch(() => null) : Promise.resolve(null),
    eRedes === "activo" ? cuentasRedesDe(espacio.id).catch(() => []) : Promise.resolve([]),
    eAnuncios === "activo" ? cuentasAnunciosMetaDe(espacio.id).catch(() => []) : Promise.resolve([]),
  ]);
  const eCaja = estadoModulo(espacio.plan, espacio.modulos, "caja");
  const mpDisponible = mpNegocioConfigurado();
  const cuentaMp = eCaja === "activo" ? await cuentaMpDe(espacio.id).catch(() => null) : null;
  const factOn = eCaja === "activo" && facturasDisponibles();
  const cuentaFact = factOn ? await cuentaFacturamaDe(espacio.id).catch(() => null) : null;
  const telOn = telefonoDisponible() && estadoModulo(espacio.plan, espacio.modulos, "directorio") === "activo";
  const cuentaTel = telOn ? await cuentaTelDe(espacio.id).catch(() => null) : null;
  const vozOn = vozSitioLista() && incluyeVoz(espacio.plan);
  const voz = vozOn ? await Promise.all([configVoz(espacio.id), minutosVozMes(espacio.id), leerFormClave(espacio.id)]).catch(() => null) : null;
  const pedidoDe = (servicio: string) => { const x = solicitudes.find((y) => y.servicio === servicio); return { pedido: x?.estado === "solicitada" || x?.estado === "rechazada" ? x.estado : null, motivo: x?.motivo }; };
  const ERRORES_MP: Record<string, string> = { cancelado: "No se conectó: cancelaste en Mercado Pago.", sin_permiso: "Solo el dueño puede conectar Mercado Pago.", no_incluido: "La caja está apagada o tu plan venció.", no_disponible: "Todavía no está disponible.", fallo: "Mercado Pago no respondió. Intenta de nuevo." };
  const avisoMp = sp.mp_error && ERRORES_MP[sp.mp_error] ? { ok: false, txt: ERRORES_MP[sp.mp_error] } : sp.mp === "conectado" ? { ok: true, txt: "Listo: ya puedes cobrar con enlace desde la Caja." } : null;
  const redes: RedVista[] = REDES.map((r) => ({
    id: r.id, nombre: r.nombre, icono: r.icono, descripcion: r.descripcion, requisito: r.requisito, proveedor: r.proveedor,
    bloqueadaDesde: redIncluida(espacio.plan, r.id) ? null : PLANES.find((p) => p.id === r.desde)?.nombre ?? "Plan superior",
    disponible: configurado(r.proveedor),
    avisame: solicitudes.some((x) => x.servicio === servicioRed(r.id) && x.estado === "solicitada"),
    cuentas: cuentasRedes.filter((c) => c.red === r.id).map((c) => ({ id: c.id, nombre: c.nombre, estado: c.estado, vence: c.token_expira_at })),
  }));
  const avisoRedes = sp.redes_error && ERRORES_REDES[sp.redes_error] ? { ok: false, txt: ERRORES_REDES[sp.redes_error] }
    : sp.redes ? { ok: true, txt: `Listo: conectamos ${Number(sp.n) > 1 ? `${Number(sp.n)} cuentas` : "tu cuenta"}.` } : null;
  const avisoAnuncios = sp.anuncios_error && ERRORES_ANUNCIOS[sp.anuncios_error] ? { ok: false, txt: ERRORES_ANUNCIOS[sp.anuncios_error] }
    : sp.anuncios ? { ok: true, txt: `Listo: conectamos ${Number(sp.n) > 1 ? `${Number(sp.n)} cuentas publicitarias` : "tu cuenta publicitaria"}.` } : null;
  const vistaAds = cuentasAds.map((c) => { const e = textoEstadoCuenta(c.estado_meta); return { id: c.id, nombre: c.nombre, cuenta: enmascararCuenta(c.cuenta_id), moneda: c.moneda, estado: e.txt, ok: e.ok, conError: c.estado === "con_error" }; });
  const puedePedir = puede(identidad.rol, "modulos") && !t.soporte && eAnuncios === "activo";
  const puedePedirNegocio = puede(identidad.rol, "modulos") && !t.soporte;
  const waActiva = !!wa && wa.estado === "activa";
  const llamadasOn = waActiva ? await llamadasActivas(espacio.id).catch(() => false) : false;
  const sitio = siteUrl();
  const snippet = clave ? `<script src="${sitio}/api/f/${clave}/boton" async></script>` : null;
  const enlace = (href: string, txt: string) => <Link href={href} className="text-xs text-[#c4a882] underline">{txt}</Link>;
  const planes = enlace("/asistente/planes", "Ver planes");

  return <Shell {...t} activo="conexiones" titulo="Tus cuentas" subtitulo="Vincula tu WhatsApp, tu página, tus redes sociales y tus cuentas de anuncios. Sin programar: tú lo pides y nosotros lo dejamos listo.">
    <Seccion titulo="Tu negocio" nota="Tú eliges y nosotros lo dejamos listo: sin programadores ni trámites. Te escribimos por WhatsApp si hace falta algo.">
      <ul className="space-y-3">
        {SERVICIOS_NEGOCIO.map((id) => {
          if (id === "facturacion" || id === "telefono") return null; // tienen su propia tarjeta, abajo
          const sol = solicitudes.find((x) => x.servicio === id) ?? null;
          const conectado = (id === "whatsapp" && !!wa && wa.estado !== "desconectada") || (id === "pagina_web" && !!detectado) || (id === "llamadas" && llamadasOn)
            || (id === "correo" && dominio?.estado === "verificado");
          const estado = conectado || sol?.estado === "atendida" ? "conectada" : sol?.estado === "solicitada" || sol?.estado === "rechazada" ? sol.estado : "sin_conectar";
          return esServicioNegocio(id) && <Asistido key={id} token={token} servicio={id} estado={estado} motivo={sol?.motivo} puedePedir={puedePedirNegocio}
            conectarYo={id === "whatsapp" && eWa === "activo" ? `${base}/whatsapp` : null}
            snippet={id === "pagina_web" ? snippet : null} formulario={id === "pagina_web" && clave ? `${sitio}/f/${clave}` : null}
            detectado={id === "pagina_web" ? detectado?.dominio ?? null : null}
            pluginWp={id === "pagina_web" && clave ? `/api/asistente/${token}/plugin-wordpress` : null}
            correoInvitar={process.env.ASISTENTE_SOPORTE_CORREO || null}
            llamadas={id === "llamadas" ? (llamadasOn ? "activas" : waActiva ? "lista" : eWa === "activo" ? "sin_whatsapp" : "plan") : null}
            bandeja={`${base}/whatsapp`}
            dominio={id === "correo" ? dominio : null} puedeDominio={id === "correo" && eCorreos === "activo" && puedePedirNegocio} />;
        })}
        {eCaja === "activo" && (mpDisponible || cuentaMp) && <MercadoPago token={token} disponible={mpDisponible} cuenta={cuentaMp ? { nombre: cuentaMp.nombre, conError: cuentaMp.estado !== "conectada" } : null} esDueno={identidad.rol === "dueno" && !t.soporte} aviso={avisoMp} />}
        {factOn && <Facturama token={token} puedePedir={puedePedirNegocio} {...pedidoDe("facturacion")} esDueno={identidad.rol === "dueno" && !t.soporte} cuenta={cuentaFact ? { rfc: cuentaFact.rfc, razon: cuentaFact.razon_social, regimen: cuentaFact.regimen_fiscal, cp: cuentaFact.codigo_postal, serie: cuentaFact.serie, iva: cuentaFact.iva, produccion: cuentaFact.produccion, conError: cuentaFact.estado !== "conectada" } : null} />}
        {telOn && <Telefono token={token} esDueno={identidad.rol === "dueno" && !t.soporte} puedePedir={puedePedirNegocio} {...pedidoDe("telefono")} cuenta={cuentaTel ? { numero: cuentaTel.numero, desvio: cuentaTel.desvio, conError: cuentaTel.estado !== "conectada" } : null} />}
        {voz && <VozSitio token={token} config={voz[0]} minutos={voz[1]} tope={topesVoz().mesSeg / 60} enlace={voz[2] ? `${sitio}/f/${voz[2]}/voz` : null} puede={gestiona} enBoton={!!detectado} />}
        {clave && <Privacidad aviso={`${sitio}/f/${clave}/privacidad`} correoListo={!!correoContacto} correos={eCorreos === "activo" ? `${base}/correos` : null} />}
        <Fila nombre="Formulario para tus redes" descripcion="Un enlace para tu bio de Instagram o Facebook: cada contacto cae en tu tablero."
          estado={eLeads !== "activo" ? eLeads : clave ? "conectada" : "sin_conectar"} accion={eLeads === "no_incluido" ? planes : eLeads === "apagado" ? enlace(`${base}/ajustes`, "Encender") : enlace(`${base}/leads`, "Ver")} />
      </ul>
    </Seccion>
    <div id="redes" className="scroll-mt-20">
    <Seccion titulo="Redes sociales" nota={eRedes === "activo" ? "Conecta tus cuentas con el inicio de sesión de cada red: nunca vemos tu contraseña. Nada se publica sin que tú digas SÍ." : undefined}>
      {avisoRedes && <p role="status" className={`mb-3 rounded-lg px-3 py-2 text-xs ${avisoRedes.ok ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-300"}`}>{avisoRedes.txt}</p>}
      {eRedes !== "activo" ? <p className="rounded-xl border border-white/10 p-4 text-sm text-zinc-300">{eRedes === "no_incluido" ? <>Conectar tus redes y programar publicaciones viene desde Pro. {planes}</> : <>El módulo de redes sociales está apagado. {enlace(`${base}/ajustes`, "Encenderlo en Ajustes")}</>}</p>
        : <Redes token={token} redes={redes} puedeConectar={gestiona && !t.soporte} />}
    </Seccion>
    </div>
    <div id="anuncios" className="scroll-mt-20">
    <Seccion titulo="Anuncios" nota={eAnuncios === "activo" ? "Reportes: cada cuenta la revisa el equipo de Nasus antes de vincularla y solo tiene permiso de ver. Lanzar anuncios usa tu propio permiso de Meta y nada se enciende sin que respondas ANUNCIAR." : undefined}>
      {avisoAnuncios && <p role="status" className={`mb-3 rounded-lg px-3 py-2 text-xs ${avisoAnuncios.ok ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-300"}`}>{avisoAnuncios.txt}</p>}
      {eAnuncios !== "activo" ? <p className="rounded-xl border border-white/10 p-4 text-sm text-zinc-300">{eAnuncios === "no_incluido" ? <>Ver tus anuncios de Meta, Google, TikTok y ChatGPT viene en Pro Max. {planes}</> : <>El módulo de anuncios está apagado. {enlace(`${base}/ajustes`, "Encenderlo en Ajustes")}</>}</p>
        : <ul className="space-y-3">{SERVICIOS.map((s) => {
          const sol = solicitudes.find((x) => x.servicio === s.id) ?? null;
          const estado = estadoConexion(s.id, cuentas ?? {}, sol);
          const cuenta = s.id === "meta_ads" ? cuentas?.meta_ad_account_id : s.id === "google_ads" ? cuentas?.google_ads_customer_id : null;
          const detalle = estado === "conectada" && cuenta ? `Cuenta ${enmascararCuenta(cuenta)}${cuentas?.anuncios_sync_at ? ` · actualizado ${fecha(cuentas.anuncios_sync_at)}` : ""}`
            : estado === "con_error" ? "No pudimos leer la cuenta en la última actualización. Revisa que Nasus siga con acceso o escríbenos."
            : estado === "solicitada" ? "Lo estamos revisando; te escribimos por WhatsApp para terminar."
            : estado === "rechazada" ? `No se pudo vincular${sol?.motivo ? `: ${sol.motivo}` : ""}. Puedes intentarlo de nuevo.` : null;
          return <Servicio key={s.id} token={token} servicio={s.id} nombre={s.nombre} descripcion={s.descripcion} pasos={s.pasos} dato={s.dato} estado={estado} detalle={detalle} puedePedir={puedePedir} />;
        })}
        {(anunciosConfigurado() || vistaAds.length > 0) && <AnunciosMeta token={token} disponible={anunciosConfigurado()} cuentas={vistaAds} puedeConectar={gestiona && !t.soporte} />}
        </ul>}
      {eAnuncios === "activo" && cuentas && (cuentas.meta_ad_account_id || cuentas.google_ads_customer_id) && <p className="mt-3 text-xs">{enlace(`${base}/anuncios`, "Ver tus anuncios →")}</p>}
      <p className="mt-4 text-xs text-zinc-500">¿Dudas? {enlace("/asistente/manual#cuentas", "Cómo vincular tus cuentas, paso a paso")}</p>
    </Seccion>
    </div>
  </Shell>;
}
