import { after } from "next/server";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { PERSONAS_PUBLICO, limpiarEntrada } from "@/lib/simulador/core";
import { MENSAJE_ERROR, esSemilla, flujo, mismoOrigen } from "@/lib/simulador/flujo";
import { simular } from "@/lib/simulador/motor";
import { borrarSueltas, guardarSimulacion, publicoPrevio } from "@/lib/simulador/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DIA = 86_400_000;
/** Tope de simulaciones gratis al día en todo el sitio: el gasto nunca se sale de lo que se decidió. */
const topeDia = () => { const n = Number(process.env.SIMULADOR_DIA); return Number.isInteger(n) && n >= 0 ? n : 300; };
const no = (mensaje: string, status: number) => Response.json({ mensaje }, { status });

/** Simulador público (`/simulador`). Sin cuenta: 6 al día por red. Solo llamadas desde el propio sitio. */
export async function POST(req: Request) {
  if (!mismoOrigen(req)) return no("No disponible.", 403);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const entrada = limpiarEntrada(b);
  if (!entrada) return no("Escribe qué vendes y, si quieres, su precio en pesos.", 400);
  if (!(await permitirUso("simulador", ipDe(req.headers), 6, DIA))) return no("Ya usaste tus simulaciones de hoy. Mañana tienes más, o sigue en Nasus Assistant.", 429);
  if (!(await permitirUso("simulador-total", "todos", topeDia(), DIA))) return no("Hoy se acabaron las simulaciones gratis. Vuelve mañana.", 429);
  after(async () => { if (await permitirUso("simulador-limpieza", "todos", 1, DIA)) await borrarSueltas().catch(() => {}); });
  const semilla = esSemilla(b?.semilla) ? b.semilla : crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return flujo(req.signal, async (emitir, cortar) => {
    const previa = await publicoPrevio(b?.anterior, entrada, null);
    const r = await simular({ entrada, previa, n: PERSONAS_PUBLICO, semilla, feature: "simulador_publico", emitir, cortar });
    if (!r.ok) return emitir({ t: "error", mensaje: MENSAJE_ERROR[r.error] });
    const codigo = await guardarSimulacion({ origen: "publico", a: entrada, b: null, resultado: r.resultado });
    emitir({ t: "fin", codigo, semilla, resultado: r.resultado });
  });
}
