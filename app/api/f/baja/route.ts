import { NextRequest, NextResponse } from "next/server";
import { verificarBajaLead } from "@/lib/asistente/leads";
import { darBajaLead, siteUrl } from "@/lib/asistente/leads-store";

export const dynamic = "force-dynamic";

const secreto = () => process.env.ASISTENTE_TABLERO_SECRET || process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.ADMIN_JWT_SECRET || "";

/** Baja de los correos de un negocio: botón de la página o un clic desde el cliente de correo (List-Unsubscribe-Post). */
export async function POST(req: NextRequest) {
  const t = req.nextUrl.searchParams.get("t") ?? "";
  const id = verificarBajaLead(t, secreto());
  if (!id) return new NextResponse(null, { status: 400 });
  try { await darBajaLead(id); } catch (err) {
    console.error("[asistente/baja]", err instanceof Error ? err.message : "error");
    return new NextResponse(null, { status: 500 });
  }
  // Un clic desde el cliente de correo manda «List-Unsubscribe=One-Click»: basta un 200. El botón de la página redirige.
  const cuerpo = await req.text().catch(() => "");
  if (cuerpo.includes("List-Unsubscribe=One-Click")) return new NextResponse(null, { status: 200 });
  return NextResponse.redirect(`${siteUrl()}/f/baja?listo=1`, 303);
}
