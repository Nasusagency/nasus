import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { colgarTel, estadoLlamadaTel, llamarPorTelefono } from "@/lib/telefono/twilio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Llamadas por teléfono (Twilio). GET ?id= estado; POST {accion: llamar|colgar}. Solo admin (404) y mismo origen. */
export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  const e = await estadoLlamadaTel(req.nextUrl.searchParams.get("id") ?? "");
  return e ? NextResponse.json(e, { headers: { "cache-control": "no-store" } }) : new NextResponse(null, { status: 404 });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  const origen = req.headers.get("origin");
  let mismo = false;
  try { mismo = !!origen && new URL(origen).host === new URL(req.url).host; } catch { mismo = false; }
  if (!mismo) return NextResponse.json({ error: "origen" }, { status: 403 });
  const b = await req.json().catch(() => null) as { accion?: unknown; contactId?: unknown; id?: unknown } | null;
  if (b?.accion === "colgar") return NextResponse.json({ ok: await colgarTel(String(b.id ?? "")) });
  if (b?.accion !== "llamar") return NextResponse.json({ error: "accion" }, { status: 400 });
  const r = await llamarPorTelefono(String(b.contactId ?? ""));
  return r.ok ? NextResponse.json(r.data) : NextResponse.json({ error: "fallo", message: r.error }, { status: r.status });
}
