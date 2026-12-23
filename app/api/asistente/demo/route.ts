import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { NextResponse, type NextRequest } from "next/server";
import { responderDemo } from "@/lib/asistente/demo";
import { DEMO_MAX_MENSAJES, esGiro, sanearEstado } from "@/lib/asistente/demo-core";

export const maxDuration = 30;

/**
 * Demo en vivo de /asistente. Apagada por defecto (ASISTENTE_DEMO_WEB=true la enciende): cada mensaje
 * llama a la IA y es público, así que lleva tope por IP y tope diario global. No guarda nada.
 */
const POR_IP_HORA = 24;
const GLOBAL_DIA = Number(process.env.ASISTENTE_DEMO_TOPE_DIARIO) > 0 ? Number(process.env.ASISTENTE_DEMO_TOPE_DIARIO) : 600;
const MAX_CHARS = 300;

/** Primero el tope de la persona y luego el del día: quien ya se pasó no gasta el cupo de los demás. */
const permitir = async (ip: string): Promise<boolean> =>
  (await permitirUso("asistente-demo", ip, POR_IP_HORA, 3_600_000)) && (await permitirUso("asistente-demo-dia", "global", GLOBAL_DIA, 86_400_000));

export async function POST(req: NextRequest) {
  if (process.env.ASISTENTE_DEMO_WEB !== "true") return NextResponse.json({ error: "demo_apagada" }, { status: 503 });

  let cuerpo: { mensaje?: unknown; estado?: unknown; giro?: unknown; negocio?: unknown };
  try { cuerpo = await req.json(); } catch { return NextResponse.json({ error: "cuerpo_invalido" }, { status: 400 }); }
  const mensaje = typeof cuerpo.mensaje === "string" ? cuerpo.mensaje.trim().slice(0, MAX_CHARS) : "";
  if (!mensaje) return NextResponse.json({ error: "mensaje_vacio" }, { status: 400 });
  const negocio = typeof cuerpo.negocio === "string" ? cuerpo.negocio.replace(/[^\p{L}\p{N} ,.&-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60) : "";
  const estado = sanearEstado(cuerpo.estado);
  if (estado.n >= DEMO_MAX_MENSAJES * 3) return NextResponse.json({ error: "limite_demo" }, { status: 429 });
  if (!(await permitir(ipDe(req.headers)))) return NextResponse.json({ error: "limite" }, { status: 429 });

  try {
    const r = await responderDemo(mensaje, estado, esGiro(cuerpo.giro) ? cuerpo.giro : "inventario", negocio);
    return NextResponse.json({ respuesta: r.respuesta, estado: r.estado });
  } catch (err) {
    console.error("[asistente/demo]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 502 });
  }
}
