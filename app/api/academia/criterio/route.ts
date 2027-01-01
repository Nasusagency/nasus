import { isAdminRequest } from "@/lib/admin/require-admin";
import { esCodigo } from "@/lib/academia/llaves";
import { nombreDe } from "@/lib/criterio/caso";
import { CASOS, casoDe } from "@/lib/criterio/casos";
import { nuevaSesion } from "@/lib/criterio/sesion";
import { borrarSesion, crearSesion, listaSesiones } from "@/lib/criterio/store";
import { mismoOrigen } from "@/lib/simulador/flujo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const nada = () => new Response("Not found", { status: 404 });
const falla = (err: unknown) => { console.error("[criterio] lista", err instanceof Error ? err.message.slice(0, 40) : "error"); return Response.json({ error: "No se pudo guardar. Intenta otra vez." }, { status: 502 }); };
const lista = async () => Response.json({ sesiones: (await listaSesiones()).map(({ codigo, creada, estado: e }) => { const c = casoDe(e.caso); return { codigo, creada, nombre: e.nombre, caso: c.titulo, momento: nombreDe(e.momento, c.origen.tipo === "real"), gente: e.personas.map((p) => p.nombre), termino: e.momento === "cierre" }; }) }, { headers: { "cache-control": "no-store" } });

/** Las sesiones, para quien modera: solo sesión de admin (404 sin ella). */
export async function GET(req: Request) {
  if (!(await isAdminRequest(req))) return nada();
  try { return await lista(); } catch (err) { return falla(err); }
}
export async function POST(req: Request) {
  if (!(await isAdminRequest(req))) return nada();
  if (!mismoOrigen(req)) return Response.json({ error: "origen" }, { status: 403 });
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  try {
    if (b?.a === "crear") {
      const caso = CASOS.find((c) => c.id === b.caso); if (!caso) return Response.json({ error: "Escoge un caso." }, { status: 400 });
      const codigo = await crearSesion(nuevaSesion({ nombre: b.nombre, caso: caso.id, semilla: Math.floor(Math.random() * 2 ** 32) }, Date.now()));
      return Response.json({ codigo });
    }
    if (b?.a === "borrar" && esCodigo(b.codigo)) { await borrarSesion(b.codigo); return await lista(); }
    return Response.json({ error: "datos" }, { status: 400 });
  } catch (err) { return falla(err); }
}
