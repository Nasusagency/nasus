import "server-only";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import { EN_FRENTE, colgar, contestar, esSesion, marcarA, mirarLinea, noContesto, seFue, verLinea, verse, vistas, type Linea, type PasoLinea, type VistaLinea } from "./linea";
import { base, conSala, conSemana, quienEs } from "./semana-store";
import { permitirUso } from "@/lib/seguridad/limites";

/** Las llamadas de cada partida (0110 y 0111). Nunca escribe en consola quién habla con quién ni datos de red. */
export type Senal = { id: number; de: Puesto; s: string; tipo: "ofrece" | "acepta"; n: number; sdp: string };
export type RespuestaLinea = VistaLinea & { senales: Senal[]; ice?: RTCIceServer[]; error?: string };

const STUN: RTCIceServer = { urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] };
/**
 * Por dónde se buscan los celulares. Entre redes de datos distintas a veces no se alcanzan solos y hace falta un puente (TURN):
 * con las llaves de Cloudflare se pide uno que caduca en dos horas. Sin llaves, solo se conectan directo.
 */
async function servidores(quien: string): Promise<RTCIceServer[]> {
  const id = process.env.ACADEMIA_TURN_ID, llave = process.env.ACADEMIA_TURN_TOKEN;
  if (!id || !llave || !(await permitirUso("academia-turn", quien, 60, 3_600_000))) return [STUN];
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, { method: "POST", headers: { authorization: `Bearer ${llave}`, "content-type": "application/json" }, body: JSON.stringify({ ttl: 7_200 }), signal: AbortSignal.timeout(4_000) });
    if (!r.ok) throw new Error(String(r.status));
    // Con más de cuatro direcciones el navegador tarda en buscar: basta una por cada forma de salir.
    const d = await r.json() as { iceServers?: RTCIceServer[] }, sirve = (u: string) => /^turns?:/.test(u) && /3478\?transport=udp|3478\?transport=tcp|443\?transport=tcp/.test(u);
    const puentes = (d.iceServers ?? []).map((x) => ({ ...x, urls: [x.urls].flat().filter(sirve) })).filter((x) => x.urls.length && x.credential);
    return [{ urls: STUN.urls[0] }, ...puentes];
  } catch (err) { console.error("[academia] puente", err instanceof Error ? err.message.slice(0, 20) : "error"); return [STUN]; }
}

type Hecho = PasoLinea & { x: Linea | null };
const con = (codigo: string, cookie: string | undefined, hacer: (l: Linea | null, p: Puesto) => PasoLinea) => conSala<Linea, Hecho>(codigo, "linea", cookie, (l, p) => { const r = hacer(l, p); return { ...r, x: r.l }; });
async function recados(codigo: string, p: Puesto, s: string, visto: number): Promise<Senal[]> {
  const { data, error } = await base().rpc("academia_senales_leer", { p_codigo: codigo, p_para: p, p_sesion: s, p_visto: visto });
  if (error) throw new Error(error.code || "senales");
  return data as Senal[];
}

/**
 * Cómo va: quién me marca, con quién hablo y qué me mandaron los otros celulares para conectarnos. `enfrente`: tiene la página a
 * la vista. `volvio` se llama cuando regresa después de un rato: sirve para medir cuánto tarda desde que se le avisó.
 */
export async function verLlamadas(codigo: string, cookie: string | undefined, s: string, visto: number, enfrente = true, volvio?: (p: Puesto) => void): Promise<RespuestaLinea | "nadie" | null> {
  let regresa = false;
  const ahora = Date.now(), x = await con(codigo, cookie, (l, p) => { regresa = enfrente && ahora - (l?.ve?.[p] ?? 0) >= EN_FRENTE; return mirarLinea(l, p, s, ahora, enfrente); });
  if (!x || x === "nadie") return x;
  if (regresa) volvio?.(x.p);
  const v = verLinea(x.r.l, x.p, s, ahora);
  return { ...v, senales: v.llamada?.aqui ? await recados(codigo, x.p, s, visto) : [] };
}
export async function hacerLlamada(codigo: string, cookie: string | undefined, b: Record<string, unknown> & { a: string; s: string }): Promise<RespuestaLinea | "nadie" | "datos" | null> {
  const ahora = Date.now(), { s } = b;
  if (b.a === "senal") {
    // Solo entre dos celulares que están en la misma llamada en este momento.
    const { para, n, sdp, tipo, s2 } = b;
    if (typeof sdp !== "string" || !sdp.startsWith("v=0") || sdp.length > 40_000 || (tipo !== "ofrece" && tipo !== "acepta") || !Number.isInteger(n) || (n as number) < 1 || (n as number) > 30_000 || !esSesion(s2)) return "datos";
    const x = await con(codigo, cookie, (l, p) => ({ ...mirarLinea(l, p, s, ahora), guardar: false })); if (!x || x === "nadie") return x;
    const v = verLinea(x.r.l, x.p, s, ahora);
    if (!v.llamada?.aqui || !v.llamada.gente.some((g) => g.p === para && g.s === s2)) return { ...v, senales: [], error: "Ya no está en la llamada." };
    const { error } = await base().rpc("academia_senal", { p_codigo: codigo, p_de: x.p, p_para: para, p_sesion_de: s, p_sesion_para: s2, p_tipo: tipo, p_n: n, p_sdp: sdp });
    if (error) throw new Error(error.code || "senal");
    return { ...v, senales: [] };
  }
  let hacer: ((l: Linea | null, p: Puesto) => PasoLinea) | null = null, entra = false;
  if (b.a === "marcar" || b.a === "verse") {
    const e = (await conSemana(codigo))?.e; if (!e) return null;
    const p = quienEs(e, cookie), a = LISTA_PUESTOS.filter((q) => q !== p && [b.con].flat().includes(q)); if (!p) return "nadie";
    entra = true;
    if (b.a === "verse") {
      const id = String(b.junta ?? ""), sala = Object.hasOwn(e.acuerdos, id) ? e.acuerdos[id].sala : null; if (!sala?.gente.includes(p)) return "datos";
      hacer = (l, q) => verse(l, q, s, id, ahora);
    } else {
      if (!a.length) return "datos";
      // A media junta no se le interrumpe, salvo que le marque alguien de esa misma junta.
      const enJunta = (q: Puesto) => Object.values(e.acuerdos).some((f) => f.sala?.inicio && !f.cerrado && f.sala.gente.includes(q) && !f.sala.gente.includes(p));
      hacer = (l, yo) => marcarA(l, yo, s, a.map((q) => ({ p: q, ocupado: !e.jugadores[q]?.llave ? "Ese puesto no lo tiene nadie ahorita." : enJunta(q) ? `${e.jugadores[q]!.apodo} está en junta. Le va a aparecer que le marcaste.` : "" })), ahora);
    }
  } else if (b.a === "contestar") { entra = true; hacer = (l, p) => contestar(l, p, s, b.id, ahora); }
  else if (b.a === "no") hacer = (l, p) => noContesto(l, p, b.id, ahora);
  else if (b.a === "colgar") hacer = (l, p) => colgar(l, p, s, ahora);
  else if (b.a === "vistas") hacer = (l, p) => vistas(l, p);
  else if (b.a === "fuera") hacer = (l, p) => seFue(l, p, ahora);
  if (!hacer) return "datos";
  const x = await con(codigo, cookie, hacer); if (!x || x === "nadie") return x;
  const v = verLinea(x.r.l, x.p, s, ahora);
  return { ...v, senales: [], ...(entra && v.llamada?.aqui ? { ice: await servidores(`${codigo}.${x.p}`) } : {}), ...(x.r.error ? { error: x.r.error } : {}) };
}
