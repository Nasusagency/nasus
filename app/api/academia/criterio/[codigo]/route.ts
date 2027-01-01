import { cookies } from "next/headers";
import { esCodigo, huella, nuevaLlave } from "@/lib/academia/llaves";
import { actuar, entrar, puerta, verFuturo, vista, type Sesion } from "@/lib/criterio/sesion";
import { conSesion, galleta, quienEs, versionDe } from "@/lib/criterio/store";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { mismoOrigen } from "@/lib/simulador/flujo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ codigo: string }> };
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });
const noHay = () => json({ error: "Esa sesión no existe o ya se borró." }, 404);
const muchos = () => json({ error: "Demasiados intentos. Espera un rato." }, 429);
const falla = (err: unknown) => { console.error("[criterio] sesion", err instanceof Error ? err.message.slice(0, 40) : "error"); return json({ error: "Se cortó la conexión. Intenta otra vez." }, 502); };
/** Quien no trae una cookie buena puede estar adivinando códigos: ahí sí se cuenta. Holgado: un salón entero comparte la misma red. */
const cabe = (req: Request) => permitirUso("criterio-codigo", ipDe(req.headers), 1_500, 3_600_000);
const RUTA = "/api/academia/criterio";
/** Más de lo que se guarda la sesión: mientras exista, cada quien puede volver a su hoja. */
const DURA = 60 * 86_400;

/** La sesión desde el aparato de quien participa. Cada quien recibe solo su vista; con `v`, nada si no ha cambiado. */
export async function GET(req: Request, { params }: Ctx) {
  const { codigo } = await params, c = (await cookies()).get(galleta(codigo))?.value, q = new URL(req.url).searchParams, v = Number(q.get("v"));
  if (!esCodigo(codigo)) return noHay();
  try {
    if (v && c && (await versionDe(codigo)) === v) return json({ igual: true });
    const f = await conSesion(codigo, (e) => ({ e })), id = f && quienEs(f.r.e, c);
    if (!id && !(await cabe(req))) return muchos();
    if (!f) return noHay();
    if (!id) return json({ puerta: puerta(f.r.e) });
    const n = q.get("futuro");
    if (n !== null) { const x = verFuturo(f.r.e, id, Number(n)); return x ? json(x) : json({ error: "Ese futuro no existe." }, 400); }
    return json({ version: f.version, vista: vista(f.r.e, id, Date.now()) });
  } catch (err) { return falla(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  const { codigo } = await params;
  if (!esCodigo(codigo)) return noHay();
  if (!mismoOrigen(req)) return json({ error: "origen" }, 403);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null, jar = await cookies(), c = jar.get(galleta(codigo))?.value;
  if (!b || typeof b.a !== "string") return json({ error: "datos" }, 400);
  try {
    if (b.a === "entrar") {
      if (!(await permitirUso("criterio-entrar", ipDe(req.headers), 200, 3_600_000))) return muchos();
      const llave = nuevaLlave(), f = await conSesion(codigo, (e): ReturnType<typeof entrar> => (quienEs(e, c) ? { e, error: "En este aparato ya entró alguien." } : entrar(e, b, huella(llave))));
      if (!f) return noHay();
      if (f.r.error || !f.r.id) return json({ error: f.r.error, puerta: puerta(f.r.e) }, 409);
      jar.set(galleta(codigo), `${f.r.id}.${llave}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: RUTA, maxAge: DURA });
      return json({ version: f.version, vista: vista(f.r.e, f.r.id, Date.now()) });
    }
    let id: string | null = null;
    const f = await conSesion(codigo, (e: Sesion) => {
      id = quienEs(e, c); return id ? actuar(e, id, b) : { e };
    });
    if (!id && !(await cabe(req))) return muchos();
    if (!f) return noHay();
    if (!id) return json({ puerta: puerta(f.r.e) }, 401);
    return json({ version: f.version, vista: vista(f.r.e, id, Date.now()), ...(f.r.error ? { error: f.r.error } : {}) }, f.r.error ? 409 : 200);
  } catch (err) { return falla(err); }
}
