import { cookies } from "next/headers";
import { after } from "next/server";
import { deQuien, pedirClave } from "@/lib/academia/aparatos";
import { avisa, olvidar } from "@/lib/academia/avisos-store";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { guionDe } from "@/lib/academia/guion";
import { actuar, entrar, pideNumeros, soloEste, sumarAparato, vista, type Accion, type Semana } from "@/lib/academia/semana";
import { conSemana, esCodigo, galleta, huella, nuevaLlave, quienEs } from "@/lib/academia/semana-store";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { mismoOrigen } from "@/lib/simulador/flujo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ codigo: string }> };
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });
const noHay = () => json({ error: "Esa partida no existe o ya se borró." }, 404);
/** Quien todavía no entra solo sabe qué puestos quedan libres. */
const puerta = (e: Semana, g = guionDe(e)) => ({ dentro: false as const, club: e.club, cuadro: g.cuadro ?? null, terminada: e.fase === "final", puestos: LISTA_PUESTOS.map((p) => ({ puesto: p, ...g.puestos[p], libre: !e.jugadores[p]?.llave })) });
const falla = (err: unknown) => { console.error("[academia] semana", err instanceof Error ? err.message.slice(0, 40) : "error"); return json({ error: "Se cortó la conexión. Intenta otra vez." }, 502); };

/** Un curso de una vez por semana dura meses: la cookie aguanta más que la partida, que se borra sola cuando se deja de usar. */
const DURA = 400 * 86_400;
const muchos = () => json({ error: "Demasiados intentos. Espera un rato." }, 429);
/** Quien no trae una cookie buena puede estar adivinando códigos: ahí sí se cuenta. Holgado: un salón entero comparte la misma red. */
const pon = (jar: Awaited<ReturnType<typeof cookies>>, codigo: string, p: Puesto, llave: string) => { jar.set(galleta(codigo), `${p}.${llave}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/academia/semana", maxAge: DURA }); };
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
      pon(jar, codigo, p, llave);
      return json({ dentro: true, vista: vista(r.e, p, Date.now()) });
    }
    if (b.a === "juntar") {
      // Seis números que pidió el primer aparato. Pocos intentos por partida y sirven una vez: no se adivinan.
      if (!(await permitirUso("academia-aparato", ipDe(req.headers), 60, 3_600_000)) || !(await permitirUso("academia-aparato-partida", codigo, 40, 3_600_000))) return muchos();
      const llave = nuevaLlave(), c = jar.get(galleta(codigo))?.value; let p: Puesto | null = null;
      const r = await conSemana(codigo, (e) => { if (quienEs(e, c)) return { e, error: "En este aparato ya hay alguien jugando." }; p = deQuien(codigo, e, b.clave, Date.now()); return p ? { e: sumarAparato(e, p, huella(llave)) } : { e, error: "Esos números no son o ya cambiaron. Mira otra vez tu otro aparato." }; });
      if (!r) return noHay();
      if (r.error || !p) return json({ error: r.error }, 409);
      pon(jar, codigo, p, llave);
      return json({ dentro: true, vista: vista(r.e, p, Date.now()) });
    }
    let p: Puesto | null = null;
    const c = jar.get(galleta(codigo))?.value;
    const r = await conSemana(codigo, (e) => {
      p = quienEs(e, c); if (!p) return { e };
      if (b.a === "clave") return { e: pideNumeros(e, p, Date.now()) };
      return b.a === "solo_este" ? { e: soloEste(e, p, huella(c!.split(".")[1])) } : actuar(e, p, b as unknown as Accion, Date.now());
    });
    if (!p && !(await cabe(req))) return muchos();
    if (!r) return noHay();
    if (!p) return json(puerta(r.e), 401);
    if (b.a === "clave") return json(pedirClave(codigo, r.e, p));
    if (b.a === "solo_este") await olvidar(codigo, p);
    if (!r.error) after(() => avisa(codigo));
    return json({ dentro: true, vista: vista(r.e, p, Date.now()), ...(r.error ? { error: r.error } : {}) }, r.error ? 409 : 200);
  } catch (err) { return falla(err); }
}
