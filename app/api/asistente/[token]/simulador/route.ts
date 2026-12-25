import * as espacios from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { moduloActivo } from "@/lib/asistente/modulos";
import { estadoPresupuesto } from "@/lib/asistente/presupuesto";
import { gastoMesMxn } from "@/lib/asistente/esquema-store";
import { permitirUso } from "@/lib/seguridad/limites";
import { PERSONAS_TABLERO, limpiarEntrada } from "@/lib/simulador/core";
import { SIMULACIONES_MES, esReal } from "@/lib/simulador/planes";
import { MENSAJE_ERROR, esSemilla, flujo, mismoOrigen } from "@/lib/simulador/flujo";
import { interpretar, simular } from "@/lib/simulador/motor";
import { anotarReal, guardarSimulacion, publicoPrevio, simulacionesMes } from "@/lib/simulador/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const no = (mensaje: string, status: number) => Response.json({ mensaje }, { status });

/** Simulador del tablero: una idea, o dos versiones frente a frente. Dueño o encargado; el soporte de Nasus solo mira. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!mismoOrigen(req)) return no("No disponible.", 403);
  if (!/^[0-9a-f]{64}$/.test(token)) return new Response(null, { status: 404 });
  const espacio = await espacios.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new Response(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return no("Vuelve a entrar a tu tablero.", 401);
  if (quien.via === "soporte" || quien.rol === "equipo") return no("Solo el dueño o un encargado puede simular.", 403);
  const vencido = espacio.estado === "vencido" || (espacio.estado === "prueba" && espacio.mp_estado !== "authorized" && Date.parse(espacio.prueba_vence_at) <= Date.now());
  if (!moduloActivo(espacio.plan, espacio.modulos, "simulador") || vencido) return no("El simulador no está disponible en tu plan ahora.", 403);

  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (b?.accion === "real") {
    if (typeof b.id !== "string" || !/^[0-9a-f-]{36}$/.test(b.id) || (b.real !== null && !esReal(b.real))) return no("Datos inválidos.", 400);
    return (await anotarReal(espacio.id, b.id, b.real)) ? Response.json({ ok: true }) : no("No se pudo guardar.", 500);
  }
  const a = limpiarEntrada(b?.a), dos = b?.b ? limpiarEntrada(b.b) : null;
  if (!a || (b?.b && !dos)) return no("Escribe qué vendes y revisa el precio.", 400);
  if (dos && JSON.stringify(dos) === JSON.stringify(a)) return no("Las dos versiones son iguales: cambia el precio o el texto de una.", 400);
  const [usadas, gasto] = await Promise.all([simulacionesMes(espacio.id).catch(() => Infinity), gastoMesMxn(espacio.id).catch(() => 0)]);
  if (usadas >= SIMULACIONES_MES[espacio.plan]) return no("Ya usaste las simulaciones de este mes en tu plan.", 429);
  if (estadoPresupuesto(espacio.plan, gasto) === "tope") return no("Llegaste al tope de IA de tu plan este mes.", 429);
  if (!(await permitirUso("simulador-tablero-lee", espacio.id, 12, 60_000))) return no("Espera un momento e intenta otra vez.", 429);
  const semilla = esSemilla(b?.semilla) ? b.semilla : crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return flujo(req.signal, async (emitir, cortar) => {
    const previa = (dos ? null : await publicoPrevio(b?.anterior, a, espacio.id)) ?? await interpretar({ entrada: a, b: dos, feature: "simulador_negocio", espacioId: espacio.id, cortar });
    if (cortar.aborted) return;
    if (!previa) return emitir({ t: "error", mensaje: MENSAJE_ERROR.ia });
    if (previa.valida && previa.otraCosa && !dos && b?.junto !== true) return emitir({ t: "mezcla", a: previa.nombre, b: previa.otraCosa });
    // Una a la vez por negocio: varias pestañas no se brincan el cupo del mes.
    if (!(await permitirUso("simulador-tablero", espacio.id, 1, 20_000))) return emitir({ t: "error", mensaje: "Espera a que termine la anterior." });
    const r = await simular({ entrada: a, b: dos, previa, n: PERSONAS_TABLERO, semilla, feature: "simulador_negocio", espacioId: espacio.id, emitir, cortar });
    if (!r.ok) return emitir({ t: "error", mensaje: MENSAJE_ERROR[r.error] });
    const codigo = await guardarSimulacion({ origen: "tablero", espacioId: espacio.id, a: r.entrada, b: dos, resultado: r.resultado });
    emitir({ t: "fin", codigo, semilla, resultado: r.resultado });
  });
}
