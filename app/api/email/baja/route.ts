import { NextRequest, NextResponse } from "next/server";
import { revokeConsent } from "@/lib/crm/consents";
import { verificarBaja } from "@/lib/email/core";

/** Baja de correos. El enlace del correo abre /baja (confirmación); el POST la aplica.
 *  Los clientes de correo que soportan "un clic" (RFC 8058) también hacen POST aquí. */
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("t") ?? "";
  const secreto = process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.ADMIN_JWT_SECRET || "";
  const datos = verificarBaja(token, secreto);
  if (!datos) return NextResponse.json({ error: "enlace_invalido" }, { status: 400 });

  const ok = await revokeConsent({ contactId: datos.contactId, channel: "email", address: datos.correo, source: "email_campaign" });
  if (!ok) return NextResponse.json({ error: "no_se_pudo_guardar" }, { status: 503 });

  const cuerpo = await req.text().catch(() => "");
  if (cuerpo.includes("List-Unsubscribe=One-Click")) return NextResponse.json({ ok: true });
  return NextResponse.redirect(new URL(`/baja?listo=1`, req.nextUrl.origin), 303);
}
