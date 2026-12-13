import { NextRequest, NextResponse } from "next/server";
import { firmaTwilioValida, tokenEstado } from "@/lib/telefono/twilio-firma";
import { aplicarCallback, configTwilio } from "@/lib/telefono/twilio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Callbacks de estado de Twilio (fase 1). Exige la firma X-Twilio-Signature (Auth Token) sobre la URL pública
 * exacta y nuestro token HMAC del id. Sin las dos, 404. El cuerpo solo cambia el estado de nuestra fila.
 */
export async function POST(req: NextRequest) {
  const cfg = configTwilio();
  const u = new URL(req.url);
  const id = u.searchParams.get("id") ?? "", pierna = u.searchParams.get("p"), t = u.searchParams.get("t") ?? "";
  if (!cfg || !/^[0-9a-f-]{36}$/i.test(id) || (pierna !== "admin" && pierna !== "lead") || t !== tokenEstado(id, process.env.ADMIN_JWT_SECRET ?? "")) return new NextResponse(null, { status: 404 });
  const form = await req.formData().catch(() => null);
  if (!form) return new NextResponse(null, { status: 400 });
  const params: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") params[k] = v;
  // Twilio firma la URL que llamó (la pública); detrás de Vercel req.url puede traer otro host.
  const publica = `${(process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")}${u.pathname}${u.search}`;
  const firma = req.headers.get("x-twilio-signature");
  if (!firmaTwilioValida(publica, params, cfg.token, firma) && !firmaTwilioValida(req.url, params, cfg.token, firma)) return new NextResponse(null, { status: 404 });
  if (params.AccountSid !== cfg.sid) return new NextResponse(null, { status: 404 });
  try { await aplicarCallback(id, pierna, params); } catch { console.error("[telefono] callback_fallo"); }
  return new NextResponse("<Response/>", { headers: { "content-type": "text/xml" } });
}
