import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { moduloActivo } from "@/lib/asistente/modulos";
import { puede } from "@/lib/asistente/roles";
import { codigoFormulario, numeroWa } from "@/lib/asistente/leads";
import { leerFormClave, listarLeads, siteUrl } from "@/lib/asistente/leads-store";
import { cuentaTelDe, telefonoDisponible } from "@/lib/asistente/telefono-store";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Seccion, Vacio, fecha } from "../_tablero/ui";
import Formulario from "./Formulario";
import ListaLeads, { type LeadVista } from "./ListaLeads";

export const dynamic = "force-dynamic";

export default async function Leads({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio, identidad } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "leads");
  if (estado !== "activo") return <Shell {...t} activo="leads" titulo="Leads de tu web"><NoDisponible estado={estado} token={token} nombre="Leads de tu web" /></Shell>;
  const [clave, leads] = await Promise.all([leerFormClave(espacio.id), listarLeads(espacio.id)]);
  const llama = !t.soporte && telefonoDisponible() && moduloActivo(espacio.plan, espacio.modulos, "directorio") && !!(await cuentaTelDe(espacio.id).catch(() => null));
  const base = siteUrl();
  const vista: LeadVista[] = leads.map((l) => ({
    id: l.id, nombre: l.nombre, telefono: l.telefono, wa: numeroWa(l.telefono), correo: l.correo, mensaje: l.mensaje,
    origen: l.origen === "enlace" ? "enlace directo" : l.pagina ? `formulario en ${l.pagina}` : "formulario",
    fecha: fecha(l.created_at), estado: l.estado, acepta: l.acepta_correos && !l.baja_at, baja: !!l.baja_at,
  }));

  return <Shell {...t} activo="leads" titulo="Leads de tu web" subtitulo="Quién te escribió desde tu página o tus redes. Te avisamos por WhatsApp cuando llega alguien.">
    <Seccion titulo="Tu formulario">
      <Formulario token={token} base={base} clave={clave} codigo={clave ? codigoFormulario(base, clave, espacio.nombre) : null} puedeCambiar={puede(identidad.rol, "modulos") && !t.soporte} negocio={espacio.nombre} />
    </Seccion>
    <Seccion titulo="Contactos" nota="Solo aparece «acepta novedades» si la persona marcó la casilla; a los demás solo se les responde lo que pidieron.">
      {vista.length === 0 ? <Vacio>Todavía no llega nadie. Comparte tu enlace en tu bio o pega el código en tu página.</Vacio>
        : <ListaLeads token={token} leads={vista} correos={moduloActivo(espacio.plan, espacio.modulos, "correos")} soloLectura={t.soporte} llama={llama} negocio={espacio.nombre} />}
    </Seccion>
  </Shell>;
}
