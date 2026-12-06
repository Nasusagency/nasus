import { NextResponse, type NextRequest } from "next/server";
import { canonicoNumero } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";
import { crearSuscripcion, tarjetaDisponible } from "@/lib/asistente/suscripcion";
import { sanearAtribucion } from "@/lib/asistente/atribucion";

export const maxDuration = 15;

/**
 * Registro desde /asistente: deja el número pre-registrado con el aviso de privacidad aceptado.
 * No envía nada: la persona abre WhatsApp con el texto prellenado y el alta continúa ahí.
 * Apagado junto con la demo (ASISTENTE_DEMO_WEB). No guarda el número en consola.
 */
const POR_IP_HORA = 6;
const ips = new Map<string, { n: number; hasta: number }>();
function permitir(ip: string): boolean {
  const ahora = Date.now();
  const e = ips.get(ip);
  if (!e || ahora >= e.hasta) ips.set(ip, { n: 1, hasta: ahora + 3_600_000 });
  else if (e.n >= POR_IP_HORA) return false;
  else e.n++;
  if (ips.size > 5000) for (const [k, v] of ips) if (ahora >= v.hasta) ips.delete(k);
  return true;
}

export async function POST(req: NextRequest) {
  if (process.env.ASISTENTE_DEMO_WEB !== "true") return NextResponse.json({ error: "apagado" }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "desconocida";
  let cuerpo: { numero?: unknown; acepto?: unknown; correo?: unknown; atribucion?: unknown };
  try { cuerpo = await req.json(); } catch { return NextResponse.json({ error: "cuerpo_invalido" }, { status: 400 }); }
  if (cuerpo.acepto !== true) return NextResponse.json({ error: "falta_aceptar" }, { status: 400 });
  const numero = typeof cuerpo.numero === "string" ? canonicoNumero(cuerpo.numero.slice(0, 30)) : "";
  if (!numero) return NextResponse.json({ error: "numero_invalido" }, { status: 400 });
  const conTarjeta = tarjetaDisponible();
  const correo = typeof cuerpo.correo === "string" ? cuerpo.correo.trim().slice(0, 120) : "";
  if (conTarjeta && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return NextResponse.json({ error: "correo_invalido" }, { status: 400 });
  if (!permitir(ip)) return NextResponse.json({ error: "limite" }, { status: 429 });
  try {
    if (await store.getMiembro(numero)) return NextResponse.json({ ok: true, yaRegistrado: true, pago: null });
    await store.iniciarAlta(numero, "web", sanearAtribucion(cuerpo.atribucion));
    let pago: string | null = process.env.ASISTENTE_ENLACE_PAGO?.trim() || null;
    if (conTarjeta) pago = await crearSuscripcion(numero, correo).catch((e) => { console.error("[asistente/registro:pago]", e instanceof Error ? e.message : "error"); return null; });
    return NextResponse.json({ ok: true, yaRegistrado: false, pago, tarjeta: conTarjeta && !!pago });
  } catch (err) {
    console.error("[asistente/registro]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 502 });
  }
}
