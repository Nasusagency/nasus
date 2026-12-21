import { NextResponse, type NextRequest } from "next/server";
import { REMITENTE_DEFAULT } from "@/lib/email/core";

// Regalo de Navidad (solo rama regalo-navidad): cuando ella sella su elección,
// llega un correo a ADMIN_EMAIL. No se guarda nada en la base de datos.

let enviados = 0; // tope por instancia, por si alguien lo abusa
const TOPE = 25;

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max) : "");
const lista = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.slice(0, n).map((x) => texto(x, max)).filter(Boolean) : []);

export async function POST(req: NextRequest) {
  const origen = req.headers.get("origin");
  if (!origen || new URL(origen).host !== req.headers.get("host")) {
    console.warn(`[regalo] origen_distinto ${origen ? "con_origen" : "sin_origen"}`);
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  const apiKey = process.env.RESEND_API_KEY;
  const destino = process.env.ADMIN_EMAIL;
  if (!apiKey || !destino) {
    console.warn(`[regalo] sin_config ${apiKey ? "" : "resend"} ${destino ? "" : "destino"}`);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  if (enviados >= TOPE) {
    console.warn("[regalo] tope");
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ ok: false }, { status: 400 });
  if (body.tipo === "pintura") {
    const lectura = texto(body.lectura, 1500);
    if (!lectura) return NextResponse.json({ ok: false }, { status: 400 });
    enviados++;
    return enviar(apiKey, destino, "✦ Alejandra te dijo qué ve en la pintura", `Antes de leer los significados, Alejandra escribió:\n\n${lectura}`);
  }
  const tratamientos = lista(body.tratamientos, 2, 80);
  const fechas = lista(body.fechas, 3, 40);
  const horario = texto(body.horario, 20);
  const nota = texto(body.nota, 300);
  const cambio = body.cambio === true;
  if (!tratamientos.length || !fechas.length) return NextResponse.json({ ok: false }, { status: 400 });

  enviados++;
  const lineas = [
    cambio ? "Alejandra cambió su elección:" : "Alejandra ya eligió su regalo:",
    "",
    `Tratamiento: ${tratamientos.join(" + ")}`,
    `Días (en orden de preferencia): ${fechas.join(" · ")}`,
    `Horario: ${horario || "—"}`,
    nota ? `Nota: ${nota}` : "",
  ].filter((l, i) => i < 2 || l);

  return enviar(apiKey, destino, cambio ? "✦ Alejandra cambió su elección del spa" : "✦ Alejandra eligió su regalo del spa", lineas.join("\n"));
}

async function enviar(apiKey: string, destino: string, asunto: string, cuerpo: string) {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || REMITENTE_DEFAULT, to: [destino], subject: asunto, text: cuerpo }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const det = (await res.json().catch(() => null)) as { name?: string } | null;
      console.error(`[regalo] resend_${res.status} ${det?.name ?? ""}`);
      return NextResponse.json({ ok: false }, { status: 502 });
    }
    console.info("[regalo] enviado");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(`[regalo] envio_fallo ${err instanceof Error ? err.name : "error"}`);
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}
