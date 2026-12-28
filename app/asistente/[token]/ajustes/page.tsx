import Link from "next/link";
import * as store from "@/lib/asistente/store";
import { MODULOS, incluido, moduloActivo } from "@/lib/asistente/modulos";
import { PLANES } from "@/lib/asistente/planes";
import { confirmarCambio } from "@/lib/asistente/suscripcion";
import { estadoMembresia, opcionesMembresia } from "@/lib/asistente/membresia-store";
import { administrado, vigenteHasta } from "@/lib/asistente/membresia";
import { permitirUso } from "@/lib/seguridad/limites";
import InstalarApp from "../InstalarApp";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { Seccion, fecha } from "../_tablero/ui";
import { BarraDatos, opcionesImport } from "../_tablero/Datos";
import { DeshacerImport } from "../_tablero/Importar";
import { listarImportaciones } from "@/lib/asistente/importar-store";
import { PLANTILLAS } from "@/lib/asistente/importar";
import Clave from "./Clave";
import Modulos from "./Modulos";
import Membresia from "./Membresia";
import TuFactura from "./TuFactura";
import { leerDatosFiscales, misPagos } from "@/lib/facturacion/datos-cliente";
import { facturacionLista } from "@/lib/facturacion/motor";
import Equipo from "./Equipo";
import { NOMBRE_ROL, puede, rolesAsignables } from "@/lib/asistente/roles";

export const dynamic = "force-dynamic";
const ahoraMs = () => Date.now();

export default async function Ajustes({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string; pago?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token } = t;
  // Vuelve de pagar: se confirma con el proveedor antes de pintar, sin esperar su aviso.
  const regreso = (await searchParams).pago === "ok" && t.identidad.rol === "dueno" && !t.soporte;
  if (regreso && t.espacio.cambio_id && await permitirUso("asistente-regreso", t.espacio.id, 20, 3_600_000).catch(() => false) && await confirmarCambio(t.espacio)) t.espacio = await store.getEspacio(t.espacio.id);
  const espacio = t.espacio;
  const puedeImportar = opcionesImport(t).length > 0;
  // Datos fiscales y pagos: solo el dueño, nunca el soporte. Si la base falla, la sección no sale.
  const veFactura = t.identidad.rol === "dueno" && t.identidad.via !== "soporte" && !t.soporte;
  const [miembros, importaciones, factura] = await Promise.all([
    store.listarMiembros(espacio.id).catch(() => []),
    puedeImportar ? listarImportaciones(espacio.id, 10).catch(() => []) : Promise.resolve([]),
    veFactura ? Promise.all([leerDatosFiscales({ espacioId: espacio.id }), misPagos(espacio.id), facturacionLista()]).catch(() => null) : null,
  ]);
  const plan = PLANES.find((p) => p.id === espacio.plan);
  const modulos = MODULOS.map((m) => ({ id: m.id, nombre: m.nombre, descripcion: m.descripcion, incluido: incluido(espacio.plan, m.id), encendido: moduloActivo(espacio.plan, espacio.modulos, m.id), desde: PLANES.find((p) => p.id === m.desde)?.nombre ?? "" }));

  const veMembresia = t.identidad.rol === "dueno" && t.identidad.via !== "soporte" && !t.soporte;
  const opciones = veMembresia ? opcionesMembresia(espacio) : [];
  const enPrueba = espacio.estado === "prueba" && vigenteHasta(espacio, ahoraMs()) > 0;

  return <Shell {...t} activo="ajustes" titulo="Ajustes">
    <Seccion titulo="Tu plan">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4 text-sm">
        <p><b>{plan?.nombre ?? "Básica"}</b> <span className="text-zinc-400">· {espacio.estado === "activo" ? "activo" : espacio.estado === "prueba" ? "en prueba" : "terminado"}</span></p>
        <Link href="/asistente/planes" className="rounded-lg border border-[#c4a882] px-4 py-2 font-semibold text-[#c4a882]">Ver planes</Link>
      </div>
    </Seccion>

    {veMembresia && <div id="membresia" className="scroll-mt-6"><Seccion titulo="Membresía">
      <Membresia token={token} estado={estadoMembresia(espacio)} opciones={opciones} inicial={espacio.plan_siguiente ?? espacio.plan} puedeProbar={enPrueba && espacio.mp_estado !== "authorized"}
        puedeCancelar={!administrado(espacio) && (espacio.mp_estado === "authorized" || espacio.mp_estado === "paused")}
        aviso={!regreso ? null : espacio.mp_estado === "authorized" && !espacio.cambio_id ? "ok" : "espera"} />
    </Seccion></div>}

    {t.identidad.rol === "dueno" && !t.soporte && <Seccion titulo="Contraseña" nota="Opcional. Siempre puedes entrar sin ella escribiéndole TABLERO a tu asistente.">
      <Clave token={token} tiene={!!espacio.tablero_clave_hash} entroConClave={t.identidad.via === "clave"} />
    </Seccion>}

    {factura && (factura[2] || factura[0] || factura[1].length > 0) && <Seccion titulo="Tu factura">
      <TuFactura token={token} datos={factura[0]} pagos={factura[1]} lista={factura[2]} />
    </Seccion>}

    <Seccion titulo="Módulos" nota="Lo que apagas desaparece del menú y tu asistente deja de ofrecerlo. Tus datos no se borran.">
      <Modulos token={token} modulos={modulos} protegido={puede(t.identidad.rol, "modulos") && !t.soporte} />
    </Seccion>

    <Seccion titulo="Tu equipo" nota={<>Para agregar a alguien, escríbele a tu asistente: «Agrega a Juan 33 1234 5678». Cada quien entra escribiendo TABLERO desde su número.{espacio.plan === "basica" ? " Encargados (pueden casi todo menos el equipo) desde Pro." : ""}</>}>
      <Equipo token={token} roles={rolesAsignables(espacio.plan)} nombres={NOMBRE_ROL} esDueno={puede(t.identidad.rol, "equipo") && !t.soporte} puedeCerrarPropia={t.identidad.via === "sesion"}
        personas={miembros.map((m) => ({ id: m.id, nombre: m.nombre, numero: m.numero.slice(-4), rol: m.rol, yo: m.id === t.identidad.miembroId }))} />
    </Seccion>

    {puedeImportar && <Seccion titulo="Importar desde Excel" nota="Lo importado no cuenta para el límite de la prueba. Deshacer anula sus movimientos y pagos; los productos y contactos se quedan.">
      <div className="space-y-3">
        <BarraDatos t={t} />
        {importaciones.length > 0 && <ul className="divide-y divide-white/5 rounded-xl border border-white/10 text-sm">
          {importaciones.map((i) => <li key={i.id} className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 ${i.deshecha_at ? "text-zinc-600" : ""}`}>
            <span>{PLANTILLAS[i.tipo].nombre} <span className="text-xs text-zinc-500">· {fecha(i.created_at)} · {i.origen === "whatsapp" ? "por WhatsApp" : i.origen === "soporte" ? "por soporte Nasus" : "desde el tablero"}</span></span>
            <span className="flex items-center gap-3 text-xs text-zinc-400">
              {i.movimientos + i.creados + i.actualizados} registros{i.errores ? ` · ${i.errores} saltadas` : ""}
              {i.deshecha_at ? <span>deshecha</span> : i.tipo !== "contactos" && <DeshacerImport token={token} id={i.id} />}
            </span>
          </li>)}
        </ul>}
      </div>
    </Seccion>}

    <Seccion titulo="Acceso y descargas">
      <div className="space-y-3 rounded-xl border border-white/10 p-4 text-sm text-zinc-300">
        <p>Cada persona entra escribiéndole TABLERO a su asistente: le llega un enlace de un solo uso. CERRAR SESIONES la saca de todos sus dispositivos. {espacio.tablero_clave_hash ? "También hay contraseña del dueño (para la app en iPhone o una compu compartida); el dueño la cambia arriba, en «Contraseña»." : "Si instalas la app en iPhone, el dueño pone antes una contraseña arriba, en «Contraseña»: la app no recibe enlaces."}</p>
        <div className="flex flex-wrap gap-2">
          <InstalarApp conClave={!!espacio.tablero_clave_hash} />
          <a href={`/api/asistente/${token}/excel`} className="rounded-lg bg-[#c4a882] px-4 py-2 font-semibold text-black">Descargar Excel</a>
          <a href={`/api/asistente/${token}/pdf`} className="rounded-lg border border-[#c4a882] px-4 py-2 font-semibold text-[#c4a882]">Descargar PDF</a>
        </div>
        <p className="text-xs text-zinc-500">Para pagar, cambiar de plan o cancelar, el dueño también puede escribirle PAGAR o CANCELAR MEMBRESÍA a su asistente.</p>
      </div>
    </Seccion>
  </Shell>;
}
