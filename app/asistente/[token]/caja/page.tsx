import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { datosCaja } from "@/lib/asistente/caja-store";
import { cuentaMpDe, mpNegocioConfigurado } from "@/lib/asistente/mercadopago-negocio";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible } from "../_tablero/ui";
import Caja from "./Caja";

export const dynamic = "force-dynamic";

export default async function CajaPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "caja");
  if (estado !== "activo") return <Shell {...t} activo="caja" titulo="Caja"><NoDisponible estado={estado} token={token} nombre="Caja" /></Shell>;
  const [{ productos, clientes }, mp] = await Promise.all([datosCaja(espacio), mpNegocioConfigurado() ? cuentaMpDe(espacio.id).catch(() => null) : Promise.resolve(null)]);
  return <Shell {...t} activo="caja" titulo="Caja" subtitulo="Cobra con tus productos y clientes. Cada venta queda en tu inventario y en cobros, igual que por WhatsApp.">
    <Caja token={token} negocio={espacio.nombre} productos={productos} clientes={clientes} soloLectura={t.soporte} puedeLigar={!t.soporte && t.identidad.rol !== "equipo"} mp={mp ? (mp.estado === "conectada" ? "conectada" : "con_error") : null} rol={t.identidad.rol} />
  </Shell>;
}
