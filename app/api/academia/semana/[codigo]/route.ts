import { cookies } from "next/headers";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { actuar, entrar, vista, type Accion, type Semana } from "@/lib/academia/semana";
import { conSemana, esCodigo, galleta, huella, nuevaLlave, quienEs } from "@/lib/academia/semana-store";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { mismoOrigen } from "@/lib/simulador/flujo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ codigo: string }> };
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });
const noHay = () => json({ error: "Esa partida no existe o ya se borró." }, 404);
/** Quien todavía no entra solo sabe qué puestos quedan libres. */
const puerta = (e: Semana) => ({ dentro: false as const, club: e.club, terminada: e.fase === "final", puestos: LISTA_PUESTOS.map((p) => ({ puesto: p, libre: !e.jugadores[p]?.llave })) });
const falla = (err: unknown) => { console.error("[academia] semana", err instanceof Error ? err.message.slice(0, 40) : "error"); return json({ error: "Se cortó la conexión. Intenta otra vez." }, 502); };

const muchos = () => json({ error: "Demasiados intentos. Espera un rato." }, 429);
/** Quien no trae una cookie buena puede estar adivinando códigos: ahí sí se cuenta. Holgado: un salón entero comparte la misma red. */
const cabe = (req: Request) => permitirUso("academia-codigo", ipDe(req.headers), 1_500, 3_600_000);

/** La partida desde un celular: entra con el código y su cookie dice qué puesto es. Cada quien recibe solo su vista. */
export async function GET(req: Request, { params }: Ctx) {
  const { codigo } = await params, c = (await cookies()).get(galleta(codigo))?.value;
  if (!esCodigo(codigo)) return noHay();
  try {
    const r = await conSemana(codigo), p = r && quienEs(r.e, c);
    if (!p && !(await cabe(req))) return muchos();
    if (!r) return noHay();
    return json(p ? { dentro: true, vista: vista(r.e, p, Date.now()) } : puerta(r.e));
  } catch (err) { return falla(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  const { codigo } = await params;
  if (!esCodigo(codigo)) return noHay();
  if (!mismoOrigen(req)) return json({ error: "origen" }, 403);
  const b = await req.json().catch(() => null) as (Record<string, unknown> & { a?: string }) | null, jar = await cookies();
  if (!b || typeof b.a !== "string") return json({ error: "datos" }, 400);
  try {
    if (b.a === "entrar") {
      if (!(await permitirUso("academia-entrar", ipDe(req.headers), 200, 3_600_000))) return muchos(); // Holgado: un salón entero comparte la misma red.
      const llave = nuevaLlave(), p = b.puesto as Puesto, c = jar.get(galleta(codigo))?.value;
      const r = await conSemana(codigo, (e) => quienEs(e, c) ? { e, error: "En este celular ya hay alguien jugando." } : entrar(e, p, b.apodo, huella(llave)));
      if (!r) return noHay();
      if (r.error) return json({ error: r.error }, 409);
      jar.set(galleta(codigo), `${p}.${llave}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/academia/semana", maxAge: 45 * 86_400 });
      return json({ dentro: true, vista: vista(r.e, p, Date.now()) });
    }
    let p: Puesto | null = null;
    const c = jar.get(galleta(codigo))?.value;
    const r = await conSemana(codigo, (e) => { p = quienEs(e, c); return p ? actuar(e, p, b as unknown as Accion, Date.now()) : { e }; });
    if (!p && !(await cabe(req))) return muchos();
    if (!r) return noHay();
    if (!p) return json(puerta(r.e), 401);
    return json({ dentro: true, vista: vista(r.e, p, Date.now()), ...(r.error ? { error: r.error } : {}) }, r.error ? 409 : 200);
  } catch (err) { return falla(err); }
}
