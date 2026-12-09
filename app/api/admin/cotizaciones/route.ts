import { after, NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { createServiceClient } from "@/lib/supabase/service";
import { crearCotizacion, generarContenido, listarCotizaciones } from "@/lib/cotizaciones/store";

// Claude (Opus) redacta en after(): la respuesta sale de inmediato y el editor espera el borrador.
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ cotizaciones: await listarCotizaciones() });
}

/** Crea la cotización y arranca la redacción. Body: { contactId?, cliente?, contexto? } */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null) as { contactId?: unknown; cliente?: unknown; contexto?: unknown } | null;
  if (!body) return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  const contactId = typeof body.contactId === "string" && /^[0-9a-f-]{36}$/i.test(body.contactId) ? body.contactId : null;
  let cliente = typeof body.cliente === "string" ? body.cliente.trim() : "";
  const contexto = typeof body.contexto === "string" ? body.contexto.trim() : "";

  if (contactId && !cliente) {
    const { data } = await createServiceClient()!.from("whatsapp_leads").select("nombre_empresa,nombre_contacto").eq("id", contactId).maybeSingle();
    cliente = (data?.nombre_empresa || data?.nombre_contacto || "").trim();
  }
  if (!cliente) return NextResponse.json({ error: "invalida", message: "Escribe el nombre del cliente o elige un lead con nombre." }, { status: 400 });
  if (!contactId && contexto.length < 20) return NextResponse.json({ error: "invalida", message: "Sin lead, cuéntale a Claude qué necesita el cliente (al menos una frase)." }, { status: 400 });
  if (contexto.length > 8000) return NextResponse.json({ error: "invalida", message: "El contexto pasa de 8000 caracteres." }, { status: 400 });

  try {
    const cot = await crearCotizacion({ contactId, cliente, contexto });
    after(() => generarContenido(cot.id));
    return NextResponse.json({ id: cot.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "db_error", message: "No se pudo crear." }, { status: 500 });
  }
}
