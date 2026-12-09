import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";

/**
 * Acceso de un agente (Claude) a rutas admin acotadas, con
 * `Authorization: Bearer <NASUS_AGENT_API_KEY>`. Sin la variable (o con menos
 * de 32 caracteres) solo vale la sesión de admin. Solo se usa en las rutas que
 * lo llaman explícitamente: no abre el resto del panel.
 */
export async function adminOAgente(req: { cookies: { get(name: string): { value: string } | undefined }; headers: Headers }): Promise<"admin" | "agente" | null> {
  const cookie = req.cookies.get(ADMIN_COOKIE)?.value;
  if (cookie && await verifyAdminToken(cookie)) return "admin";
  const key = process.env.NASUS_AGENT_API_KEY ?? "";
  const auth = req.headers.get("authorization") ?? "";
  if (key.length < 32 || !auth.startsWith("Bearer ")) return null;
  return iguales(auth.slice(7), key) ? "agente" : null;
}

function iguales(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}
