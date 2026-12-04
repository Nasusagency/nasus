import { NextRequest, NextResponse } from "next/server";
import { adminOAgente } from "@/lib/admin/agent-key";
import { crearPlantilla, listarPlantillas, PlantillaError, type PlantillaInput } from "@/lib/whatsapp/templates";

export const maxDuration = 30;

function fallo(err: unknown) {
  if (err instanceof PlantillaError) return NextResponse.json({ error: err.code, message: err.message }, { status: err.status });
  console.error("[plantillas]", err instanceof Error ? err.message : "error");
  return NextResponse.json({ error: "plantillas_failed" }, { status: 500 });
}

export async function GET(req: NextRequest) {
  if (!(await adminOAgente(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ plantillas: await listarPlantillas() });
  } catch (err) {
    return fallo(err);
  }
}

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

export async function POST(req: NextRequest) {
  if (!(await adminOAgente(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const url = b.urlButton as { text?: unknown; url?: unknown } | undefined;
  const input: PlantillaInput = {
    name: str(b.name)?.trim() ?? "",
    category: (str(b.category) ?? "UTILITY") as PlantillaInput["category"],
    language: str(b.language) ?? "es_MX",
    header: str(b.header) || undefined,
    headerExample: str(b.headerExample) || undefined,
    body: str(b.body) ?? "",
    footer: str(b.footer) || undefined,
    bodyExamples: Array.isArray(b.bodyExamples) ? b.bodyExamples.filter((e): e is string => typeof e === "string") : [],
    quickReplies: Array.isArray(b.quickReplies) ? b.quickReplies.filter((e): e is string => typeof e === "string" && e.trim() !== "") : undefined,
    urlButton: url && typeof url.text === "string" && typeof url.url === "string" && url.text.trim() ? { text: url.text, url: url.url } : undefined,
  };
  try {
    return NextResponse.json(await crearPlantilla(input), { status: 201 });
  } catch (err) {
    return fallo(err);
  }
}
