import { cookies } from "next/headers";
import { after } from "next/server";
import { ESQUEMA_CORREO, MIN_TEXTO, PROMPT_CORREO, leerLectura, limpiarTexto, mensajeCorreo } from "@/lib/academia/correo-ia";
import { alertar, mandarEscrito, vista } from "@/lib/academia/semana";
import { guionDe } from "@/lib/academia/guion";
import { ACADEMY } from "@/lib/academia/niveles";
import { conSemana, esCodigo, galleta, quienEs } from "@/lib/academia/semana-store";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { mismoOrigen } from "@/lib/simulador/flujo";
import { Gasto, pedirJson } from "@/lib/simulador/motor";
import { SITIO } from "@/lib/articulos/core";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const DIA = 86_400_000;
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });

/** Escribir un correo del juego: contesta el personaje. Lo escrito no se guarda; sin IA, la persona revisa su propio correo. */
export async function POST(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  if (!esCodigo(codigo)) return json({ error: "Esa partida no existe." }, 404);
  if (!mismoOrigen(req)) return json({ error: "origen" }, 403);
  const b = await req.json().catch(() => null) as { texto?: unknown } | null, texto = limpiarTexto(b?.texto), c = (await cookies()).get(galleta(codigo))?.value;
  if (texto.length < MIN_TEXTO) return json({ error: "Está muy corto: cuéntale un poco más." }, 400);
  try {
    const antes = await conSemana(codigo), p = antes && quienEs(antes.e, c);
    // Sin una cookie buena puede ser alguien adivinando códigos: se cuenta igual que al entrar.
    if (!antes || !p) return (await permitirUso("academia-codigo", ipDe(req.headers), 1_500, 3_600_000)) ? json({ error: "Entra otra vez a la partida." }, 401) : json({ error: "Demasiados intentos. Espera un rato." }, 429);
    // Se revisa antes de gastar en la IA: que sea su turno, que le toque escribir y que le alcancen las horas.
    const prueba = mandarEscrito(antes.e, p, []);
    if (prueba.error) return json({ error: prueba.error, dentro: true, vista: vista(antes.e, p, Date.now()) }, 409);
    const t = guionDe(antes.e).turnos[p][antes.e.dia - 1].tarea;
    let l = null;
    if ((await permitirUso("academia-semana-correo", codigo, 60, DIA)) && (await permitirUso("academia-correo", "todos", 300, DIA))) {
      const gasto = new Gasto();
      l = leerLectura(await pedirJson({ system: PROMPT_CORREO, user: mensajeCorreo(t, texto, antes.e.club.nombre), schema: ESQUEMA_CORREO, gasto, max: 400, cortar: AbortSignal.any([req.signal, AbortSignal.timeout(18_000)]) }));
      gasto.registrar("academia_correo");
    }
    if (l?.pausa) {
      // Quien guía lo ve en su panel; si preocupa, además le llega un mensaje (uno al día por persona). Nunca lo que escribió, y aquí no se menciona.
      const clase = l.cuidado ? "cuidado" as const : "tono" as const, club = antes.e.club.nombre, enlace = `${SITIO}/academia/semana`; let nueva = false;
      const a = await conSemana(codigo, (e) => { const x = alertar(e, p, clase, Date.now()); nueva = x !== e; return { e: x }; });
      if (l.cuidado && nueva) after(() => avisarAdmin(`${ACADEMY}: alguien de «${club}» escribió algo que conviene platicar hoy, en persona y con calma. Mira quién en tu panel:\n${enlace}`, { motivo: "Academia: conviene platicar hoy", contacto: club, enlace }).catch(() => undefined));
      return json({ pausa: clase, dentro: true, vista: vista(a?.e ?? antes.e, p, Date.now()) });
    }
    const dia = antes.e.dia, r = await conSemana(codigo, (e) => e.dia === dia ? mandarEscrito(e, p, l?.cumple ?? null) : { e, error: "El día ya cerró." });
    if (!r) return json({ error: "Esa partida ya no existe." }, 404);
    return json({ dentro: true, vista: vista(r.e, p, Date.now()), ...(r.error ? { error: r.error } : l ? { lectura: { ...l, trae: t.escribe!.trae } } : {}) }, r.error ? 409 : 200);
  } catch (err) { console.error("[academia] correo", err instanceof Error ? err.message.slice(0, 40) : "error"); return json({ error: "Se cortó la conexión. Intenta otra vez." }, 502); }
}
