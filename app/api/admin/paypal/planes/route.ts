import { isAdminRequest } from "@/lib/admin/require-admin";
import { crearPlanesPaypal } from "@/lib/asistente/paypal-planes";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Crea los planes de PayPal con las variables de Vercel (PAYPAL_CLIENT_ID/SECRET/ENV) y devuelve solo los ids de
 * plan (públicos), como texto listo para pegar. Solo sesión de admin + mismo origen. Idempotente.
 */
export async function POST(req: Request) {
  if (!(await isAdminRequest(req))) return new Response("No encontrado", { status: 404 });
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== new URL(req.url).host) return new Response("Origen no permitido", { status: 403 });
  const id = process.env.PAYPAL_CLIENT_ID?.trim(), secreto = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!id || !secreto) return new Response("Faltan PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en Vercel.", { status: 409, headers: { "content-type": "text/plain; charset=utf-8" } });
  try {
    const planes = await crearPlanesPaypal({ id, secreto, sandbox: process.env.PAYPAL_ENV === "sandbox", precioBasica: Number(process.env.ASISTENTE_PRECIO_MXN) });
    const modo = process.env.PAYPAL_ENV === "sandbox" ? "SANDBOX" : "LIVE";
    return new Response(`Modo: ${modo}\n\n${planes.map((p) => `${p.variable}=${p.id}`).join("\n")}\n\nPega estas 4 variables en Vercel y redespliega.\n`, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  } catch (e) {
    console.error(`[paypal/planes] ${e instanceof Error ? e.message : "error"}`);
    return new Response("PayPal rechazó la petición. Revisa que el Client ID y el Secret sean del mismo entorno (Sandbox o Live) que PAYPAL_ENV.", { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}
