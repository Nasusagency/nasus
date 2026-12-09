import { moduloActivo } from "@/lib/asistente/modulos";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import Chat from "./ChatCliente";

export const dynamic = "force-dynamic";

export default async function ChatAsistente({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio, identidad } = t;
  const activo = (id: Parameters<typeof moduloActivo>[2]) => moduloActivo(espacio.plan, espacio.modulos, id);
  const dueno = identidad.rol === "dueno";
  const sugerencias = [
    activo("inventario") && "¿Qué me falta?",
    activo("inventario") && "Entraron 20 kg de azúcar",
    activo("cobros") && "¿Quién me debe?",
    "Resumen de la semana",
    activo("recordatorios") && "Recuérdame pagarle al proveedor el lunes a las 10",
    dueno && "Agrega un campo de caducidad a mis productos",
    dueno && "¿Qué tengo personalizado?",
  ].filter((s): s is string => typeof s === "string");

  return <Shell {...t} activo="chat" titulo="Tu asistente IA" subtitulo={dueno ? "Registra, consulta y pídele cambios a tu sistema. Los cambios te los propone y tú confirmas con SÍ o NO." : "Registra y consulta como en WhatsApp."}>
    <Chat token={token} sugerencias={sugerencias} puedeEscribir={!t.soporte} />
    <p className="text-xs text-zinc-500">Los artículos y avisos que tarden te llegan por WhatsApp. La conversación se borra al cerrar esta pestaña.</p>
  </Shell>;
}
