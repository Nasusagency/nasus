import "server-only";
import { conversar } from "@/lib/admin/ia/agente";
import { esSaludo } from "./identidad";
import { runConfiguredMasterAgent } from "./master-agent";

/**
 * Consola del administrador por WhatsApp. Registrar o cambiar algo del CRM lo hace el Master Agent (con sus
 * confirmaciones); lo demás (pendientes, leads, anuncios, gasto) lo contesta Nasus IA, la misma de /admin/ia.
 */
export const SALUDO_CONSOLA = `Hola 👋 Aquí te reconozco como administrador, no como prospecto.
Pregúntame, por ejemplo:
• ¿Quién escribió hoy?
• ¿Qué tengo pendiente?
• ¿Cómo van los anuncios esta semana?
• Registra a Ana, 33 1234 5678, quiere un sitio web

Si tienes una prueba o plan de Nasus Assistant vigente, tus mensajes van a tu asistente; para hablar conmigo empieza con «admin».`;

const LIMITE_MS = 22_000; // el webhook tiene 30 s

export async function atenderConsola(input: { text: string; conversationId: string; adminNumber: string }): Promise<string> {
  if (!input.text || esSaludo(input.text)) return SALUDO_CONSOLA;
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tarde = new Promise<string>((ok) => { reloj = setTimeout(() => ok("Eso me está tomando más de lo normal. Pregúntamelo de nuevo o ábrelo en nasus.mx/admin/ia"), LIMITE_MS); });
  try {
    return await Promise.race([tarde, runConfiguredMasterAgent({ ...input, general: preguntarNasusIa })]);
  } finally { clearTimeout(reloj); }
}

async function preguntarNasusIa(texto: string): Promise<string> {
  const { texto: r } = await conversar([{ role: "user", content: texto.slice(0, 2000) }]);
  // WhatsApp usa un solo asterisco para negritas y no abre rutas relativas.
  return r.replace(/\*\*(.+?)\*\*/g, "*$1*").replace(/^#+\s*/gm, "").replace(/(^|[\s(])\/admin\//g, "$1https://nasus.mx/admin/").slice(0, 3800);
}
