import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { moduloActivo } from "@/lib/asistente/modulos";
import { puede } from "@/lib/asistente/roles";
import { contarSuscritos, correoRespuesta, historialCorreos, usoCorreos } from "@/lib/asistente/leads-store";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Seccion, Tabla, Tarjeta, Td, Th, Vacio, fecha } from "../_tablero/ui";
import { Campana, CorreoRespuesta } from "./Correos";

export const dynamic = "force-dynamic";

export default async function CorreosPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio, identidad } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "correos");
  if (estado !== "activo") return <Shell {...t} activo="correos" titulo="Correos"><NoDisponible estado={estado} token={token} nombre="Correos" /></Shell>;
  const leads = moduloActivo(espacio.plan, espacio.modulos, "leads");
  const [respuesta, uso, suscritos, historial] = await Promise.all([correoRespuesta(espacio.id), usoCorreos(espacio.id), contarSuscritos(espacio.id), historialCorreos(espacio.id)]);
  const cupo = Math.max(0, Math.min(uso.topeDia - uso.hoy, uso.topeMes - uso.mes));
  const admin = puede(identidad.rol, "modulos") && !t.soporte;

  return <Shell {...t} activo="correos" titulo="Correos" subtitulo="Responde a tus contactos y manda novedades solo a quien aceptó recibirlas.">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Tarjeta etiqueta="Suscritos" valor={suscritos} detalle="Aceptaron novedades" />
      <Tarjeta etiqueta="Enviados hoy" valor={`${uso.hoy}/${uso.topeDia}`} alerta={cupo === 0} />
      <Tarjeta etiqueta="Últimos 30 días" valor={`${uso.mes}/${uso.topeMes}`} />
      <Tarjeta etiqueta="Respuestas enviadas" valor={historial.respuestas} />
    </div>
    <Seccion titulo="Correo de respuesta"><CorreoRespuesta token={token} actual={respuesta} puedeCambiar={admin} /></Seccion>
    {!leads ? <Vacio>Enciende «Leads de tu web» en Ajustes: de ahí salen tus contactos.</Vacio>
      : admin ? <Seccion titulo="Mandar novedades">{respuesta ? <Campana token={token} suscritos={suscritos} cupo={cupo} negocio={espacio.nombre} /> : <Vacio>Guarda primero tu correo de respuesta.</Vacio>}</Seccion>
      : <Vacio>Las campañas las manda el dueño o un encargado. Tú puedes responder a cada contacto desde «Leads de tu web».</Vacio>}
    <Seccion titulo="Campañas enviadas">
      {historial.campanas.length === 0 ? <Vacio>Aún no mandas campañas.</Vacio>
        : <Tabla cabeza={<><Th>Fecha</Th><Th>Asunto</Th><Th derecha>Enviados</Th></>}>{historial.campanas.map((c) => <tr key={c.campana_id} className="border-t border-white/5"><Td className="whitespace-nowrap">{fecha(c.fecha)}</Td><Td>{c.asunto}</Td><Td derecha mono>{c.enviados}</Td></tr>)}</Tabla>}
    </Seccion>
  </Shell>;
}
