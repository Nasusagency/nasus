import * as espacios from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { limpiarLanzamiento } from "@/lib/asistente/lanzamiento";
import { estudiarLanzamiento } from "@/lib/asistente/lanzamiento-store";
import { hayPresupuesto, listarOpiniones, opinionVigente } from "@/lib/asistente/opinion-store";
import { permitirUso } from "@/lib/seguridad/limites";
import { MENSAJE_ERROR, esSemilla, flujo, mismoOrigen } from "@/lib/simulador/flujo";
import { SIMULACIONES_MES } from "@/lib/simulador/planes";
import { guardarLanzamiento, simulacionesMes } from "@/lib/simulador/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const no = (mensaje: string, status: number) => Response.json({ mensaje }, { status });

/** Estudio de lanzamiento (Pro Max, módulo «opinion»). Dueño o encargado; el soporte de Nasus solo mira. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!mismoOrigen(req)) return no("No disponible.", 403);
  if (!/^[0-9a-f]{64}$/.test(token)) return new Response(null, { status: 404 });
  const espacio = await espacios.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new Response(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return no("Vuelve a entrar a tu tablero.", 401);
  if (quien.via === "soporte" || quien.rol === "equipo") return no("Solo el dueño o un encargado puede hacerlo.", 403);
  if (!opinionVigente(espacio)) return no("El estudio de lanzamiento no está disponible en tu plan ahora.", 403);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null, l = limpiarLanzamiento(b);
  if (!l) return no("Escribe qué quieres lanzar y revisa el precio.", 400);
  try {
    const [usadas, hay, filas] = await Promise.all([simulacionesMes(espacio.id).catch(() => Infinity), hayPresupuesto(espacio), listarOpiniones(espacio.id, 400)]);
    if (usadas >= SIMULACIONES_MES[espacio.plan]) return no("Ya usaste las simulaciones de este mes en tu plan.", 429);
    if (!hay) return no("Este mes ya usaste casi toda la IA de tu plan. Se reanuda el día 1.", 429);
    if (!(await permitirUso("simulador-tablero", espacio.id, 1, 20_000))) return no("Espera a que termine el anterior.", 429);
    if (!(await permitirUso("lanzamiento", espacio.id, 10, 86_400_000))) return no("Llegaste al tope de 10 estudios por hoy.", 429);
    return flujo(req.signal, async (emitir, cortar) => {
      const r = await estudiarLanzamiento({ espacio, lanzamiento: l, filas, semilla: esSemilla(b?.semilla) ? b.semilla : espacio.id.replace(/-/g, "").slice(0, 16), emitir, cortar });
      if (!r.ok) return emitir({ t: "error", mensaje: MENSAJE_ERROR[r.error] });
      await guardarLanzamiento(espacio.id, l, r.resultado);
      emitir({ t: "fin", resultado: r.resultado });
    });
  } catch (err) {
    console.error("[asistente/lanzamiento]", err instanceof Error ? err.message.slice(0, 40) : "error");
    return no("No se pudo. Intenta otra vez.", 500);
  }
}
