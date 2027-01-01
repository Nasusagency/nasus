import { isAdminRequest } from "@/lib/admin/require-admin";
import { esCodigo } from "@/lib/academia/llaves";
import { moderar, vistaModera } from "@/lib/criterio/sesion";
import { conSesion, versionDe } from "@/lib/criterio/store";
import { mismoOrigen } from "@/lib/simulador/flujo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ codigo: string }> };
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });
const nada = () => new Response("Not found", { status: 404 });
const noHay = () => json({ error: "Esa sesión no existe o ya se borró." }, 404);
const falla = (err: unknown) => { console.error("[criterio] modera", err instanceof Error ? err.message.slice(0, 40) : "error"); return json({ error: "Se cortó la conexión. Intenta otra vez." }, 502); };

/** Lo que ve y hace quien modera: solo sesión de admin (404 sin ella). */
export async function GET(req: Request, { params }: Ctx) {
  if (!(await isAdminRequest(req))) return nada();
  const { codigo } = await params, v = Number(new URL(req.url).searchParams.get("v"));
  if (!esCodigo(codigo)) return noHay();
  try {
    if (v && (await versionDe(codigo)) === v) return json({ igual: true });
    const f = await conSesion(codigo, (e) => ({ e }));
    return f ? json({ version: f.version, vista: vistaModera(f.r.e, Date.now()) }) : noHay();
  } catch (err) { return falla(err); }
}
export async function POST(req: Request, { params }: Ctx) {
  if (!(await isAdminRequest(req))) return nada();
  if (!mismoOrigen(req)) return json({ error: "origen" }, 403);
  const { codigo } = await params, b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!esCodigo(codigo)) return noHay();
  if (!b || typeof b.a !== "string") return json({ error: "datos" }, 400);
  try {
    const f = await conSesion(codigo, (e) => moderar(e, b, Date.now()));
    if (!f) return noHay();
    return json({ version: f.version, vista: vistaModera(f.r.e, Date.now()), ...(f.r.error ? { error: f.r.error } : {}) }, f.r.error ? 409 : 200);
  } catch (err) { return falla(err); }
}
