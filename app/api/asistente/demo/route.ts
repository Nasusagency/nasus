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
const ips = new Map<string, { n: number; hasta: number }>();
let dia = { fecha: "", n: 0 };

function permitir(ip: string): boolean {
  const ahora = Date.now();
  const hoy = new Date(ahora).toISOString().slice(0, 10);
  if (dia.fecha !== hoy) dia = { fecha: hoy, n: 0 };
  if (dia.n >= GLOBAL_DIA) return false;
  const e = ips.get(ip);
  if (!e || ahora >= e.hasta) ips.set(ip, { n: 1, hasta: ahora + 3_600_000 });
  else if (e.n >= POR_IP_HORA) return false;
  else e.n++;
  dia.n++;
  if (ips.size > 5000) for (const [k, v] of ips) if (ahora >= v.hasta) ips.delete(k);
  return true;
}

export async function POST(req: NextRequest) {
  if (process.env.ASISTENTE_DEMO_WEB !== "true") return NextResponse.json({ error: "demo_apagada" }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "desconocida";

  let cuerpo: { mensaje?: unknown; estado?: unknown; giro?: unknown };
  try { cuerpo = await req.json(); } catch { return NextResponse.json({ error: "cuerpo_invalido" }, { status: 400 }); }
  const mensaje = typeof cuerpo.mensaje === "string" ? cuerpo.mensaje.trim().slice(0, MAX_CHARS) : "";
  if (!mensaje) return NextResponse.json({ error: "mensaje_vacio" }, { status: 400 });
  const estado = sanearEstado(cuerpo.estado);
  if (estado.n >= DEMO_MAX_MENSAJES * 3) return NextResponse.json({ error: "limite_demo" }, { status: 429 });
  if (!permitir(ip)) return NextResponse.json({ error: "limite" }, { status: 429 });

  try {
    const r = await responderDemo(mensaje, estado, esGiro(cuerpo.giro) ? cuerpo.giro : "inventario");
    return NextResponse.json({ respuesta: r.respuesta, estado: r.estado });
  } catch (err) {
    console.error("[asistente/demo]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 502 });
  }
}
