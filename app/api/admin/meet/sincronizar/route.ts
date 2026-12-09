import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { sincronizarMeet } from "@/lib/google/meet";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await sincronizarMeet(72));
  } catch (err) {
    const codigo = err instanceof Error ? err.message.slice(0, 40) : "error";
    console.error(`[meet] sync_fallo ${codigo}`);
    return NextResponse.json({ error: "meet", message: codigo === "meet_sin_conectar" ? "Primero conecta Google." : `No se pudo sincronizar (${codigo}).` }, { status: 502 });
  }
}
