import { isAdminRequest } from "@/lib/admin/require-admin";
import { correo } from "@/lib/academia/futbol";
import { ESQUEMA_CORREO, MIN_TEXTO, PROMPT_CORREO, leerLectura, limpiarTexto, mensajeCorreo } from "@/lib/academia/correo-ia";
import { permitirUso } from "@/lib/seguridad/limites";
import { mismoOrigen } from "@/lib/simulador/flujo";
import { Gasto, pedirJson } from "@/lib/simulador/motor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Academia: el personaje contesta el correo que escribió la mesa. Por ahora solo con sesión de admin (404 sin ella): la
 * laptop de la sesión es de quien guía. No guarda nada; si falla, la mesa revisa su propio correo y el juego sigue.
 */
export async function POST(req: Request) {
  if (!(await isAdminRequest(req))) return new Response("Not found", { status: 404 });
  if (!mismoOrigen(req)) return Response.json({ error: "origen" }, { status: 403 });
  const b = await req.json().catch(() => null) as { id?: unknown; texto?: unknown; club?: unknown } | null;
  const c = typeof b?.id === "string" ? correo(b.id) : null, texto = limpiarTexto(b?.texto);
  if (!c?.escribe || texto.length < MIN_TEXTO) return Response.json({ error: "datos" }, { status: 400 });
  if (!(await permitirUso("academia-correo", "todos", 300, 86_400_000))) return Response.json({ error: "tope" }, { status: 429 });
  const gasto = new Gasto();
  const s = await pedirJson({ system: PROMPT_CORREO, user: mensajeCorreo(c, texto, limpiarTexto(b?.club).slice(0, 24) || "El club"), schema: ESQUEMA_CORREO, gasto, max: 400, cortar: AbortSignal.any([req.signal, AbortSignal.timeout(20_000)]) });
  gasto.registrar("academia_correo");
  const l = leerLectura(s);
  return l ? Response.json(l) : Response.json({ error: "ia" }, { status: 502 });
}
