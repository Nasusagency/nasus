import { after } from "next/server";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { esEtapa, etapaDe, sugerirPlan } from "@/lib/asistente/perfil";
import { perfilar } from "@/lib/asistente/perfil-ia";
import { PERSONAS_PUBLICO, limpiarEntrada } from "@/lib/simulador/core";
import { MENSAJE_ERROR, esSemilla, flujo, mismoOrigen } from "@/lib/simulador/flujo";
import { interpretar, simular } from "@/lib/simulador/motor";
import { borrarSueltas, guardarSimulacion, publicoPrevio, simulacionSuelta } from "@/lib/simulador/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DIA = 86_400_000;
/** Tope de simulaciones gratis al día en todo el sitio: el gasto nunca se sale de lo que se decidió. */
const topeDia = () => { const n = Number(process.env.SIMULADOR_DIA); return Number.isInteger(n) && n >= 0 ? n : 300; };
const no = (mensaje: string, status: number) => Response.json({ mensaje }, { status });

/**
 * Entrada de /asistente: la persona cuenta su negocio, 100 personas simuladas opinan y sale el perfil con el plan que le
 * toca. Sin cuenta: 6 simulaciones al día por red. Sin cupo, el perfil sale igual (cuesta una sola llamada). Solo desde el
 * propio sitio.
 */
export async function POST(req: Request) {
  if (!mismoOrigen(req)) return no("No disponible.", 403);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const entrada = limpiarEntrada(b);
  if (!entrada) return no("Escribe de qué es tu negocio y, si quieres, su precio en pesos.", 400);
  const etapa = etapaDe(esEtapa(b?.etapa) ? b.etapa : "vendo", entrada.detalle), ip = ipDe(req.headers);
  if (!(await permitirUso("simulador-perfil", ip, 15, DIA)) || !(await permitirUso("simulador-perfil-total", "todos", topeDia() * 4, DIA))) return no("Ya probaste varias veces hoy. Sigue directo en WhatsApp.", 429);
  after(async () => { if (await permitirUso("simulador-limpieza", "todos", 1, DIA)) await borrarSueltas().catch(() => {}); });
  const semilla = esSemilla(b?.semilla) ? b.semilla : crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return flujo(req.signal, async (emitir, cortar) => {
    const previa = await publicoPrevio(b?.anterior, entrada, null);
    const antes = previa ? (await simulacionSuelta(b!.anterior as string).catch(() => null))?.resultado.perfil : null;
    const pideLectura = previa ? Promise.resolve(previa) : interpretar({ entrada, feature: "simulador_publico", cortar });
    const pidePerfil = antes ? Promise.resolve(antes) : perfilar(entrada, "asistente_perfil_web", { cortar });
    // Lo que no se puede simular, o trae dos cosas distintas, no gasta una de las gratis.
    const lectura = await pideLectura;
    if (cortar.aborted) return;
    if (!lectura) return emitir({ t: "error", mensaje: MENSAJE_ERROR.ia });
    if (!lectura.valida) return emitir({ t: "error", mensaje: MENSAJE_ERROR.no_valida });
    if (lectura.otraCosa && b?.junto !== true) return emitir({ t: "mezcla", a: lectura.nombre, b: lectura.otraCosa });
    const cupo = (await permitirUso("simulador", ip, 6, DIA)) && (await permitirUso("simulador-total", "todos", topeDia(), DIA));
    if (!cupo) {
      const perfil = await pidePerfil;
      return emitir(perfil ? { t: "sin_simulacion", perfil, plan: sugerirPlan(perfil, etapa), etapa } : { t: "error", mensaje: MENSAJE_ERROR.no_valida });
    }
    const [r, perfil] = await Promise.all([simular({ entrada, previa: lectura, n: PERSONAS_PUBLICO, semilla, feature: "simulador_publico", emitir, cortar }), pidePerfil]);
    if (!r.ok) return emitir({ t: "error", mensaje: MENSAJE_ERROR[r.error] });
    const resultado = { ...r.resultado, etapa, perfil, plan: perfil ? sugerirPlan(perfil, etapa) : null };
    const codigo = await guardarSimulacion({ origen: "publico", a: r.entrada, b: null, resultado });
    emitir({ t: "fin", codigo, semilla, resultado });
  });
}
