import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { marcarFuncion } from "@/lib/asistente/disponibilidad";
import { esFuncionId } from "@/lib/asistente/planes";

/** Marca una función como probada: deja de decir «Pronto» en los planes, el manual y la ayuda. Solo admin y mismo origen. */
export async function POST(req: Request) {
  if (!(await isAdminRequest(req))) return new Response("No encontrado", { status: 404 });
  const origin = req.headers.get("origin");
  let mismo = false;
  try { mismo = !!origin && new URL(origin).host === new URL(req.url).host; } catch { mismo = false; }
  if (!mismo) return NextResponse.json({ error: "origen" }, { status: 403 });
  const b = await req.json().catch(() => null) as { id?: unknown; probada?: unknown } | null;
  if (!b || !esFuncionId(b.id) || typeof b.probada !== "boolean") return NextResponse.json({ error: "datos" }, { status: 400 });
  const r = await marcarFuncion(b.id, b.probada);
  if (!r.ok) return NextResponse.json({ error: r.codigo, message: r.codigo === "faltan_llaves" ? "Todavía faltan llaves en Vercel." : "No se pudo guardar. Intenta de nuevo." }, { status: 400 });
  for (const p of ["/asistente/planes", "/en", "/asistente/manual"]) revalidatePath(p);
  return NextResponse.json({ ok: true });
}
