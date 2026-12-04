import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import { enviarCorreoCrm } from "@/lib/email/send";
import { EMAIL_RE } from "@/lib/email/core";

export const maxDuration = 30;

/** Envía una plantilla de prueba al correo del administrador (ADMIN_EMAIL). Solo sesión de admin. */
export async function POST(req: NextRequest) {
  const cookie = req.cookies.get(ADMIN_COOKIE)?.value;
  if (!(cookie && await verifyAdminToken(cookie))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { slug?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const destino = (process.env.EMAIL_TEST_TO || process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (!body.slug || !EMAIL_RE.test(destino)) return NextResponse.json({ error: "sin_destino", message: "Falta ADMIN_EMAIL válido." }, { status: 400 });
  const r = await enviarCorreoCrm({
    plantillaSlug: body.slug, correo: destino, contactId: null, prueba: true,
    vars: { nombre: "Ana Prueba", empresa: "Empresa de ejemplo" },
    idempotencyKey: `prueba:${body.slug}:${Date.now()}`,
  });
  return NextResponse.json(r, { status: r.estado === "enviado" ? 200 : r.estado === "omitido" ? 422 : 502 });
}
