import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { getAnthropic } from "@/lib/anthropic/client";
import { usoAnthropic } from "@/lib/consumo/log";
import { NOMBRE_FRENO } from "@/lib/simulador/core";
import { Gasto, pedirJson, simular } from "@/lib/simulador/motor";
import { listarMovimientos, listarProductos } from "./store";
import {
  DIAS_VENTAS, ESQUEMA_EMPAREJAR, ESQUEMA_ORDENAR, MAX_BUSQUEDAS, PROMPT_EMPAREJAR, PROMPT_MERCADO, PROMPT_ORDENAR,
  armar, candidatas, enMensajes, leerEmparejar, leerMercado, mensajeEmparejar, mensajeMercado, mensajeOrdenar, ofertaDe, rangoDe, segmentosDe, ventasParecidas,
  type Lanzamiento, type Mercado, type ResultadoLanzamiento, type Simulado,
} from "./lanzamiento";
import { FRENOS, sinDatos, type Opinion } from "./opinion";
import { MIN_CLIENTES, fichasDe } from "./opinion-simulador";
import { simularClientes } from "./opinion-store";

/** Personas del público cuando todavía no hay 30 clientes leídos. */
const PERSONAS = 100;
const MODELO_BUSQUEDA = process.env.ARTICULOS_MODEL || "claude-sonnet-5-5";

export type SucesoLanzamiento =
  | { t: "paso"; id: "mensajes" | "mercado" | "simulacion"; estado: "va" | "listo" | "sin"; nota: string }
  | { t: "dice"; i: number; d: "si" | "duda" | "no"; m: string };

/**
 * Busca en internet qué se vende hoy en México y a cuánto. Solo sale el producto y el giro del negocio: nunca lo que
 * escribieron los clientes. null si la búsqueda no está disponible o no encontró nada citable.
 */
async function buscarMercado(l: Lanzamiento, sector: string | null, gasto: Gasto, detener: AbortSignal): Promise<Mercado | null> {
  const cortar = AbortSignal.any([detener, AbortSignal.timeout(150_000)]);
  const limpio = { ...l, producto: sinDatos(l.producto), detalle: sinDatos(l.detalle) };
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: mensajeMercado(limpio, sector) }];
  const bloques: Anthropic.ContentBlock[] = [];
  try {
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      const res = await getAnthropic().messages.create({
        model: MODELO_BUSQUEDA, max_tokens: 6000, system: PROMPT_MERCADO, messages,
        tools: [{ type: "web_search_20250305", name: "web_search", max_uses: MAX_BUSQUEDAS, user_location: { type: "approximate", country: "MX", timezone: "America/Mexico_City" } }],
        output_config: { effort: "low" },
      }, { signal: cortar, maxRetries: 2, timeout: 120_000 });
      gasto.sumar(MODELO_BUSQUEDA, usoAnthropic(res.usage));
      bloques.push(...res.content);
      if (res.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: res.content }); continue; }
      if (res.stop_reason !== "end_turn" && res.stop_reason !== "max_tokens") return null;
      break;
    }
  } catch (err) {
    if (!detener.aborted) console.error("[asistente/lanzamiento] mercado", (err as { status?: number })?.status ?? "error");
    return null;
  }
  const { segmentos, fuentes } = segmentosDe(bloques as Parameters<typeof segmentosDe>[0]);
  if (!segmentos.length) return null;
  const json = await pedirJson({ system: PROMPT_ORDENAR, user: mensajeOrdenar(segmentos), schema: ESQUEMA_ORDENAR, gasto, max: 1500, cortar });
  const m = json ? leerMercado(json, segmentos, fuentes) : null;
  return m && (m.competidores.length || m.interes.length || m.riesgos.length) ? m : null;
}

/** El estudio completo. Las tres partes corren a la vez; solo la simulación es indispensable. */
export async function estudiarLanzamiento(p: {
  espacio: { id: string; nombre: string; sector: string | null }; lanzamiento: Lanzamiento; filas: Opinion[]; semilla: string;
  emitir: (s: SucesoLanzamiento) => void; cortar?: AbortSignal;
}): Promise<{ ok: true; resultado: ResultadoLanzamiento } | { ok: false; error: "no_valida" | "ia" | "cortada" }> {
  const { espacio, lanzamiento: l, filas, emitir } = p, gasto = new Gasto();
  // Si la simulación falla no tiene caso esperar (ni pagar) lo demás.
  const control = new AbortController(), cortar = control.signal;
  p.cortar?.addEventListener("abort", () => control.abort());
  const paso = (id: "mensajes" | "mercado" | "simulacion", estado: "va" | "listo" | "sin", nota: string) => emitir({ t: "paso", id, estado, nota });
  // La búsqueda cuesta: arranca cuando la simulación ya revisó que sí es un producto.
  let avisar: (v: boolean) => void = () => {};
  const esValido = new Promise<boolean>((r) => { avisar = r; });

  const simulacion = async (): Promise<{ ok: true; s: Simulado } | { ok: false; error: "no_valida" | "ia" | "cortada" }> => {
    const fichas = fichasDe(filas);
    if (fichas.length >= MIN_CLIENTES) {
      const r = await simularClientes({
        espacio, fichas, mensaje: ofertaDe(l), cortar,
        emitir: (x) => {
          if (x.t === "clientes") { avisar(true); paso("simulacion", "va", `Preguntándole a ${x.n} personas hechas a partir de tus clientes`); }
          else if (x.t === "voto" && x.m) emitir({ t: "dice", i: x.i, d: x.d === "compra" ? "si" : x.d === "pregunta" ? "duda" : "no", m: x.m });
        },
      });
      if (!r.ok) return r;
      const c = r.resultado;
      return { ok: true, s: { base: "clientes", n: c.clientes, si: c.conteos.compra, duda: c.conteos.pregunta, rango: c.rango, frenos: c.frenos.slice(0, 4).map((f) => ({ nombre: FRENOS[f.freno], n: f.n })), frases: c.frases.filter((f) => f.d !== "ignora").slice(0, 8).map((f) => ({ si: f.d === "compra", texto: f.dice })), cambiar: c.resumen?.cambiar ?? [] } };
    }
    const r = await simular({
      entrada: { producto: l.producto, precio: l.precio, detalle: l.detalle, para: "" }, n: PERSONAS, semilla: p.semilla, feature: "asistente_lanzamiento", espacioId: espacio.id, cortar,
      emitir: (x) => {
        if (x.t === "publico") { avisar(true); paso("simulacion", "va", `Preguntándole a ${x.personas.length} personas simuladas de México`); }
        else if (x.t === "voto") emitir({ t: "dice", i: x.i, d: x.d === "compra" ? "si" : x.d === "tal_vez" ? "duda" : "no", m: x.m });
      },
    });
    if (!r.ok) return r;
    const c = r.resultado, si = c.conteos.compra ?? 0;
    return { ok: true, s: { base: "publico", ...(c.accion === "informes" ? { informes: true } : {}), n: c.personas, si, duda: c.conteos.tal_vez ?? 0, rango: rangoDe(si, c.personas), frenos: c.frenos.slice(0, 4).map((f) => ({ nombre: NOMBRE_FRENO[f.freno], n: f.n })), frases: c.frases.slice(0, 12).filter((_, i) => i % 2 === 0).map((f) => ({ si: f.d === "compra", texto: f.pienso })), cambiar: c.resumen?.cambiar ?? [] } };
  };

  const mensajes = async () => {
    const [productos, movs] = await Promise.all([listarProductos(espacio.id).catch(() => []), listarMovimientos(espacio.id, { desde: new Date(Date.now() - DIAS_VENTAS * 86_400_000) }).catch(() => [])]);
    if (!filas.length && !productos.length) { paso("mensajes", "sin", "Todavía no hay mensajes tuyos que leer"); return { m: null, parecidos: [] }; }
    paso("mensajes", "va", "Buscando quién ya te lo pidió");
    const cand = candidatas(filas, l), suyos = productos.slice(0, 200);
    const json = cand.length || suyos.length ? await pedirJson({ system: PROMPT_EMPAREJAR, user: mensajeEmparejar(l, cand, suyos.map((x) => x.nombre)), schema: ESQUEMA_EMPAREJAR, gasto, max: 1500, cortar }) : null;
    const e = json ? leerEmparejar(json, cand.length, suyos.length) : null;
    // Si la IA no contestó, no se afirma «nadie te lo pidió»: se deja como sin dato.
    const m = filas.length && (e || !cand.length) ? enMensajes(filas, (e?.pidieron ?? []).map((i) => cand[i]), l.producto) : null;
    paso("mensajes", m ? "listo" : "sin", !m ? "No pude revisar tus mensajes esta vez" : m.clientes ? `${m.clientes} ${m.clientes === 1 ? "cliente ya te lo pidió" : "clientes ya te lo pidieron"}` : `Nadie lo ha pedido entre ${m.leidos} clientes`);
    return { m, parecidos: ventasParecidas(movs, (e?.parecidos ?? []).map((i) => suyos[i])) };
  };

  const mercado = async () => {
    if (!(await esValido)) return null;
    paso("mercado", "va", "Buscando quién lo vende y a cuánto");
    const m = await buscarMercado(l, espacio.sector, gasto, cortar);
    paso("mercado", m ? "listo" : "sin", m ? `${m.competidores.length} ${m.competidores.length === 1 ? "precio" : "precios"} con su fuente` : "No encontré datos confiables en internet");
    return m;
  };

  try {
    const [s, propio, merc] = await Promise.all([
      simulacion().then((r) => { avisar(r.ok); if (!r.ok) control.abort(); else paso("simulacion", "listo", `${r.s.si} de ${r.s.n} lo pedirían`); return r; }),
      mensajes(), mercado(),
    ]);
    if (p.cortar?.aborted) return { ok: false, error: "cortada" };
    if (!s.ok) return s;
    return { ok: true, resultado: armar(l, { mensajes: propio.m, parecidos: propio.parecidos, mercado: merc, simulado: s.s }) };
  } finally { gasto.registrar("asistente_lanzamiento", espacio.id); }
}
