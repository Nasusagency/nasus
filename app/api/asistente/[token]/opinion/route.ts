import * as espacios from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { gastoMesMxn } from "@/lib/asistente/esquema-store";
import { estadoPresupuesto } from "@/lib/asistente/presupuesto";
import { limpiarMensajes } from "@/lib/asistente/opinion";
import { MIN_CLIENTES, fichasDe, limpiarMensaje } from "@/lib/asistente/opinion-simulador";
import {
  LECTURAS_TOQUE, analizarChat, analizarLlamada, analizarWhatsapp, borrarSubidas, hayPresupuesto, listarOpiniones, marcarAtendida, opinionVigente, ponerTranscribir, simularClientes,
} from "@/lib/asistente/opinion-store";
import { limpiarTranscripcion } from "@/lib/crm/interacciones-core";
import { permitirUso } from "@/lib/seguridad/limites";
import { MENSAJE_ERROR, flujo, mismoOrigen } from "@/lib/simulador/flujo";
import { SIMULACIONES_MES } from "@/lib/simulador/planes";
import { guardarSimulacionClientes, simulacionesMes } from "@/lib/simulador/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const no = (mensaje: string, status: number) => Response.json({ mensaje }, { status });
const TOPE = "Este mes ya usaste casi toda la IA de tu plan. Se reanuda el día 1.";
const DIA = 86_400_000;

/** Opinión de clientes (Pro Max). Dueño o encargado; el soporte de Nasus solo mira. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!mismoOrigen(req)) return no("No disponible.", 403);
  if (!/^[0-9a-f]{64}$/.test(token)) return new Response(null, { status: 404 });
  const espacio = await espacios.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new Response(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return no("Vuelve a entrar a tu tablero.", 401);
  if (quien.via === "soporte" || quien.rol === "equipo") return no("Solo el dueño o un encargado puede hacerlo.", 403);
  if (!opinionVigente(espacio)) return no("Opinión de clientes no está disponible en tu plan ahora.", 403);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;

  try {
    switch (b?.accion) {
      case "atendida":
        if (typeof b.id !== "string" || !/^[0-9a-f-]{36}$/.test(b.id)) return no("Datos inválidos.", 400);
        return (await marcarAtendida(espacio.id, b.id)) ? Response.json({ ok: true }) : no("No se pudo guardar.", 404);
      case "transcribir":
        return (await ponerTranscribir(espacio.id, b.activa === true)) ? Response.json({ ok: true }) : no("Primero conecta el WhatsApp de tu negocio.", 409);
      case "borrar_subidas": {
        const n = await borrarSubidas(espacio.id);
        return n === null ? no("No se pudo borrar.", 500) : Response.json({ ok: true, borradas: n });
      }
      case "analizar": {
        if (!(await hayPresupuesto(espacio))) return no(TOPE, 429);
        if (!(await permitirUso("opinion-analizar", espacio.id, 20, 3_600_000))) return no("Espera un poco antes de volver a analizar.", 429);
        const r = await analizarWhatsapp(espacio.id, { dias: 60, max: LECTURAS_TOQUE, hasta: Date.now() + 90_000 });
        return Response.json({ hechas: r.hechas, restantes: r.restantes });
      }
      case "chat": {
        const mensajes = limpiarMensajes(b.mensajes);
        if (!mensajes?.length || typeof b.huella !== "string" || !/^[0-9a-f]{16}$/.test(b.huella)) return no("No pude leer ese chat.", 400);
        if (!(await permitirUso("opinion-subir", espacio.id, 200, DIA))) return no("Llegaste al tope de 200 archivos por hoy.", 429);
        if (!(await hayPresupuesto(espacio))) return no(TOPE, 429);
        const r = await analizarChat(espacio.id, b.huella, mensajes);
        return r.platicas && !r.hechas ? no("La IA está ocupada. Intenta otra vez en un minuto.", 503) : Response.json(r);
      }
      case "llamada": {
        const texto = typeof b.texto === "string" ? limpiarTranscripcion(b.texto.slice(0, 150_000)) : "";
        const fecha = typeof b.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) ? Date.parse(`${b.fecha}T18:00:00Z`) : Date.now();
        if (texto.length < 80 || !Number.isFinite(fecha) || fecha > Date.now() + DIA || fecha < Date.now() - 400 * DIA) return no("Pega la transcripción completa y revisa la fecha.", 400);
        if (!(await permitirUso("opinion-subir", espacio.id, 200, DIA))) return no("Llegaste al tope de 200 archivos por hoy.", 429);
        if (!(await hayPresupuesto(espacio))) return no(TOPE, 429);
        return (await analizarLlamada(espacio.id, { texto, ocurrio: new Date(Math.min(fecha, Date.now())).toISOString() })) ? Response.json({ hechas: 1, platicas: 1 }) : no("No pude leer esa transcripción. Intenta otra vez en un minuto.", 503);
      }
      case "simular": {
        const mensaje = limpiarMensaje(b.mensaje);
        if (!mensaje) return no("Escribe el mensaje que mandarías, con lo que ofreces.", 400);
        const [usadas, gasto, filas] = await Promise.all([simulacionesMes(espacio.id).catch(() => Infinity), gastoMesMxn(espacio.id).catch(() => Infinity), listarOpiniones(espacio.id, 400)]);
        if (usadas >= SIMULACIONES_MES[espacio.plan]) return no("Ya usaste las simulaciones de este mes en tu plan.", 429);
        if (estadoPresupuesto(espacio.plan, gasto) === "tope") return no("Llegaste al tope de IA de tu plan este mes.", 429);
        const fichas = fichasDe(filas);
        if (fichas.length < MIN_CLIENTES) return no(`Faltan ${MIN_CLIENTES - fichas.length} clientes por leer: con menos de ${MIN_CLIENTES} el resultado sería pura suerte.`, 409);
        if (!(await permitirUso("simulador-tablero", espacio.id, 1, 20_000))) return no("Espera a que termine la anterior.", 429);
        return flujo(req.signal, async (emitir, cortar) => {
          const r = await simularClientes({ espacio, fichas, mensaje, emitir, cortar });
          if (!r.ok) return emitir({ t: "error", mensaje: r.error === "no_valida" ? "Escribe un mensaje donde ofrezcas un producto o servicio de tu negocio." : MENSAJE_ERROR[r.error] });
          await guardarSimulacionClientes(espacio.id, mensaje, r.resultado);
          emitir({ t: "fin", resultado: r.resultado });
        });
      }
      default: return no("Acción inválida.", 400);
    }
  } catch (err) {
    console.error("[asistente/opinion]", err instanceof Error ? err.message.slice(0, 40) : "error");
    return no("No se pudo. Intenta otra vez.", 500);
  }
}
