import { NextRequest, NextResponse } from "next/server";
import { esFormClave } from "@/lib/asistente/leads";
import { hashIp } from "@/lib/asistente/leads-store";
import { MENSAJES_VOZ } from "@/lib/asistente/voz-sitio";
import { abrirVozNegocio, vozPorClave } from "@/lib/asistente/voz-sitio-store";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";

export const maxDuration = 30;
const no = (status: number, motivo: string) => NextResponse.json({ error: MENSAJES_VOZ[motivo] ?? MENSAJES_VOZ.no_disponible, reason: motivo === "dia" ? "day" : motivo === "mes" ? "month" : motivo }, { status });

/** Abre una conversación de voz con el asistente del negocio. Pública, solo desde nuestra propia página (/f/<clave>/voz). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ clave: string }> }) {
  let mismo = false;
  try { mismo = new URL(req.headers.get("origin") ?? "").host === req.headers.get("host"); } catch { mismo = false; }
  if (!mismo) return no(403, "no_disponible");
  const { clave } = await params;
  if (!esFormClave(clave)) return no(404, "no_disponible");
  const ip = ipDe(req.headers);
  if (!(await permitirUso("asistente-voz", ip, 10, 3_600_000))) return no(429, "ip");
  const raw = await req.text();
  if (raw.length > 32_000) return no(413, "no_disponible");
  let sdp = "";
  try { const b = JSON.parse(raw) as { sdp?: unknown }; if (typeof b.sdp === "string") sdp = b.sdp; } catch { /* abajo */ }
  if (!sdp.startsWith("v=0")) return no(400, "no_disponible");
  try {
    const e = await vozPorClave(clave), h = hashIp(ip);
    if (!e || !h) return no(404, "no_disponible");
    const r = await abrirVozNegocio(e.id, sdp, h);
    return r.ok ? NextResponse.json({ sdp: r.sdp, maxSeconds: r.maxSeconds }, { status: 201 }) : no(r.motivo === "no_disponible" ? 503 : 429, r.motivo);
  } catch {
    console.error("[asistente/voz] sesion");
    return no(503, "no_disponible");
  }
}
