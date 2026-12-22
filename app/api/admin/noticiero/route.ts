import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { PLANTILLA_DIARIA, PLANTILLA_META } from "@/lib/noticiero/core";
import { guardarAjustes, type Ajustes } from "@/lib/noticiero/store";
import { crearPlantilla, listarPlantillas, PlantillaError } from "@/lib/whatsapp/templates";

export const maxDuration = 30;
const mal = (message: string, status = 400) => NextResponse.json({ ok: false, message }, { status });

/** Interruptores del noticiero y alta de su plantilla en Meta. Solo admin y mismo origen. */
export async function POST(req: Request) {
  if (!(await isAdminRequest(req))) return new Response("No encontrado", { status: 404 });
  const origin = req.headers.get("origin");
  let mismo = false;
  try { mismo = !!origin && new URL(origin).host === new URL(req.url).host; } catch { mismo = false; }
  if (!mismo) return mal("Origen no permitido.", 403);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  try {
    if (b?.accion === "plantilla") {
      await crearPlantilla(PLANTILLA_META);
      return NextResponse.json({ ok: true });
    }
    const clave = b?.clave, valor = b?.valor;
    if (b?.accion !== "ajuste" || typeof valor !== "boolean" || (clave !== "activo" && clave !== "diario" && clave !== "plantilla")) return mal("Datos incompletos.");
    if (clave === "plantilla" && valor) {
      const p = (await listarPlantillas()).find((x) => x.name === PLANTILLA_DIARIA.nombre && x.language === PLANTILLA_DIARIA.idioma);
      if (p?.status !== "APPROVED") return mal("Meta todavía no aprueba la plantilla.");
    }
    await guardarAjustes({ [clave]: valor } as Partial<Ajustes>);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof PlantillaError) return mal(err.message, err.status);
    console.error("[noticiero/admin]", err instanceof Error ? err.message.slice(0, 60) : "error");
    return mal("No se pudo guardar. Intenta de nuevo.", 500);
  }
}
