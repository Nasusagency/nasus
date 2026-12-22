import type { NextRequest } from "next/server";

/** Cuerpo de un aviso de Twilio como texto plano (límite de 100 campos). */
export async function parametrosTwilio(req: NextRequest): Promise<Record<string, string> | null> {
  const form = await req.formData().catch(() => null);
  if (!form) return null;
  const p: Record<string, string> = {};
  for (const [k, v] of [...form.entries()].slice(0, 100)) if (typeof v === "string") p[k] = v;
  return p;
}
export const xmlTwilio = (cuerpo: string) => new Response(cuerpo, { headers: { "content-type": "text/xml; charset=utf-8", "cache-control": "no-store" } });
