import { after } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { avisa, conAvisos, olvidar } from "@/lib/academia/avisos-store";
import { leerEmpresa } from "@/lib/academia/empresa-mundo";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { abrirDia, alargar, anotar, compartir, justificar, liberar, nuevaSemana, ponerHorario, terminarDia, vistaGuia } from "@/lib/academia/semana";
import { borrarSemana, conSemana, crearSemana, esCodigo, listaSemanas } from "@/lib/academia/semana-store";
import { mismoOrigen } from "@/lib/simulador/flujo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const nada = () => new Response("Not found", { status: 404 });
const falla = (err: unknown) => { console.error("[academia] guia", err instanceof Error ? err.message.slice(0, 40) : "error"); return Response.json({ error: "No se pudo guardar. Intenta otra vez." }, { status: 502 }); };
const lista = async () => { const s = await listaSemanas(), avisos = await conAvisos(s.map((x) => x.codigo)); return Response.json({ semanas: s.map((x) => ({ codigo: x.codigo, avisos: avisos[x.codigo] ?? [], ...vistaGuia(x.estado) })) }); };

/** Panel de quien guía: solo sesión de admin (404 sin ella). */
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
      const empresa = b.empresa === undefined ? undefined : leerEmpresa(b.empresa);
      if (empresa === null) return Response.json({ error: "Falta algo de la empresa: qué vende, dónde está o en qué lío anda. Solo letras y números." }, { status: 400 });
      const r = ponerHorario(nuevaSemana({ nombre: b.nombre, color: b.color, semilla: Math.floor(Math.random() * 2 ** 32), ...(empresa ? { empresa } : {}) }), b, Date.now());
      if (r.error) return Response.json({ error: r.error }, { status: 409 });
      await crearSemana(r.e); return await lista();
    }
    if (!esCodigo(b?.codigo)) return Response.json({ error: "datos" }, { status: 400 });
    if (b.a === "borrar") { await borrarSemana(b.codigo); return await lista(); }
    const r = await conSemana(b.codigo, (e) => {
      if (b.a === "abrir") return abrirDia(e, Date.now());
      if (b.a === "horario") return ponerHorario(e, b, Date.now());
      if (b.a === "mas") return alargar(e, Date.now());
      if (b.a === "cerrar") return { e: terminarDia(e, Date.now()) };
      if (b.a === "liberar" && LISTA_PUESTOS.includes(b.puesto as Puesto)) return { e: liberar(e, b.puesto as Puesto, b.otra === true) };
      if (b.a === "familia" && LISTA_PUESTOS.includes(b.puesto as Puesto)) return compartir(e, b.puesto as Puesto, b.si === true, b.adulto === true);
      if (b.a === "nota" && LISTA_PUESTOS.includes(b.puesto as Puesto)) return anotar(e, b.puesto as Puesto, b.texto);
      if (b.a === "falta" && LISTA_PUESTOS.includes(b.puesto as Puesto)) return justificar(e, b.puesto as Puesto, b.dia, b.si === true);
      return { e, error: "No se entendió." };
    });
    if (!r) return Response.json({ error: "Esa partida ya no existe." }, { status: 404 });
    if (r.error) return Response.json({ error: r.error }, { status: 409 });
    const codigo = b.codigo; if (b.a === "liberar") await olvidar(codigo, b.puesto as Puesto);
    after(() => avisa(codigo));
    return await lista();
  } catch (err) { return falla(err); }
}
