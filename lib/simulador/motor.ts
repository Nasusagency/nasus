import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { getAnthropic } from "@/lib/anthropic/client";
import { CLAUDE_HAIKU_MODEL } from "@/lib/llm/provider";
import { registrarConsumo, usoAnthropic } from "@/lib/consumo/log";
import poblacionMx from "./datos/poblacion-mx.json";
import {
  ANCLAS, ESQUEMA_DOS, ESQUEMA_INTERPRETE, ESQUEMA_RESUMEN, ESQUEMA_UNA, PROMPT_INTERPRETE, PROMPT_PERSONA, PROMPT_RESUMEN,
  conPrecioEscrito, contar, frenos, interes, leerInterpretacion, leerResumen, leerVoto, mejorGrupo, mensajeDos, mensajeResumen, mensajeUna, muestra, publicoPosible, porGrupo, porSuerte, textoEntrada, textoPublico,
  type Accion, type Conteos, type Entrada, type Freno, type Interpretacion, type Persona, type Poblacion, type Publico, type Resumen, type Voto,
} from "./core";

import type { Etapa, Perfil, Sugerencia } from "@/lib/asistente/perfil";

/** Motor del simulador: una llamada corta a Haiku por persona, muchas a la vez. Nunca escribe en consola lo que se simuló. */
export const POBLACION = poblacionMx as Poblacion;
/** Llamadas a la vez: con más, Anthropic empieza a frenar; con menos, se siente lento. */
const A_LA_VEZ = 25;

/** Suma el gasto de cientos de llamadas para dejar una sola fila por modelo en `ai_usage_log`. */
export class Gasto {
  private m = new Map<string, { input: number; output: number; cacheRead: number; cacheWrite: number }>();
  sumar(modelo: string, u: ReturnType<typeof usoAnthropic>) {
    const x = this.m.get(modelo) ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
    x.input += u.input; x.output += u.output; x.cacheRead += u.cacheRead; x.cacheWrite += u.cacheWrite;
    this.m.set(modelo, x);
  }
  registrar(feature: string, cliente?: string) {
    for (const [model, u] of this.m) registrarConsumo({ provider: model.startsWith("text-embedding") ? "openai" : "anthropic", model, feature, ...u, cliente });
  }
  lista() { return [...this.m].map(([model, u]) => ({ model, ...u })); }
}

/** Corre `fn` sobre la lista con un tope de llamadas a la vez. Se detiene si `cortar` avisa. */
export async function enParalelo<T>(lista: T[], fn: (x: T, i: number) => Promise<void>, aLaVez = A_LA_VEZ, cortar?: AbortSignal): Promise<void> {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(aLaVez, lista.length) }, async () => {
    while (i < lista.length && !cortar?.aborted) { const k = i++; await fn(lista[k], k); }
  }));
}

/** Una respuesta en JSON con esquema, o null si no se pudo (nunca lanza). */
export async function pedirJson(p: { system: string; user: string; schema: unknown; gasto: Gasto; max?: number; modelo?: string; fuerte?: boolean; cortar?: AbortSignal }): Promise<string | null> {
  const model = p.modelo ?? CLAUDE_HAIKU_MODEL;
  try {
    const res = await getAnthropic().messages.create({
      model, max_tokens: p.max ?? 220,
      ...(p.fuerte ? {} : { thinking: { type: "disabled" as const } }),
      system: [{ type: "text", text: p.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: p.user }],
      output_config: { ...(p.fuerte ? { effort: "low" as const } : {}), format: { type: "json_schema", schema: p.schema as Record<string, unknown> } },
    } satisfies Anthropic.MessageCreateParamsNonStreaming, { signal: p.cortar, maxRetries: 4, timeout: 40_000 });
    p.gasto.sumar(model, usoAnthropic(res.usage));
    if (res.stop_reason !== "end_turn") return null;
    return res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
  } catch (err) {
    if (!p.cortar?.aborted) console.error("[simulador] ia", (err as { status?: number })?.status ?? "error");
    return null;
  }
}

const EMBEDDINGS = "text-embedding-3-small";
let anclas: number[][][] | null = null;
async function vectores(textos: string[], gasto: Gasto): Promise<number[][] | null> {
  const llave = process.env.OPENAI_API_KEY;
  if (!llave || !textos.length) return null;
  try {
    const r = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST", headers: { authorization: `Bearer ${llave}`, "content-type": "application/json" },
      body: JSON.stringify({ model: EMBEDDINGS, input: textos }), signal: AbortSignal.timeout(8_000),
    });
    if (!r.ok) return null;
    const j = await r.json() as { data: Array<{ index: number; embedding: number[] }>; usage?: { prompt_tokens?: number } };
    gasto.sumar(EMBEDDINGS, { input: j.usage?.prompt_tokens ?? 0, output: 0, cacheRead: 0, cacheWrite: 0 });
    return [...j.data].sort((a, b) => a.index - b.index).map((d) => d.embedding);
  } catch { return null; }
}

/** Interés promedio de 1 a 5 según lo que cada quien dijo. null sin llave de OpenAI o si falla: el resto sigue igual. */
async function interesPromedio(votos: Array<Voto | null>, gasto: Gasto): Promise<number | null> {
  const textos = votos.filter((v): v is Voto => !!v?.pienso).map((v) => v.pienso);
  if (textos.length < 20) return null;
  if (!anclas) {
    const v = await vectores(ANCLAS.flat(), gasto);
    if (!v) return null;
    anclas = ANCLAS.map((_, i) => v.slice(i * 5, i * 5 + 5));
  }
  const v = await vectores(textos, gasto);
  return v ? Math.round((v.reduce((s, x) => s + interes(x, anclas!), 0) / v.length) * 10) / 10 : null;
}

export interface Resultado {
  nombre: string; categoria: string; publico: Publico; publicoTexto: string; quienes?: string; hoy: string; esCita: boolean;
  personas: number; conteos: Conteos; frenos: Array<{ freno: Freno; n: number }>; grupo: ReturnType<typeof mejorGrupo>; interes: number | null; resumen: Resumen | null;
  /** Qué se preguntó. Sin el dato (simulaciones viejas) = si lo comprarían. */
  accion?: Accion;
  /** El precio como venía en el texto, para cambiarlo ahí también al probar otro. */
  precioEscrito?: string;
  /** Solo con dos opciones: quién ganó, o «empate» si la diferencia pudo ser suerte. */
  gana?: "a" | "b" | "empate";
  frases: Array<{ d: Voto["d"]; pienso: string }>;
  /** Desglose por edad, sexo, ingreso y lugar, para el estudio completo. */
  grupos?: ReturnType<typeof porGrupo>;
  /** Solo en /asistente: el negocio que contó, en qué va y el plan que le toca. */
  perfil?: Perfil | null; etapa?: Etapa; plan?: Sugerencia | null;
}

export type Suceso =
  | { t: "publico"; nombre: string; categoria: string; texto: string; accion: Accion; personas: Persona[] }
  | { t: "voto"; i: number; d: Voto["d"]; m: string; f: Freno }
  | { t: "resumiendo" };

/** Lee la idea: a quién se le vende, qué preguntarle a la gente y si el producto y los detalles hablan de lo mismo. */
export async function interpretar(p: { entrada: Entrada; b?: Entrada | null; feature: string; espacioId?: string; cortar?: AbortSignal }): Promise<Interpretacion | null> {
  const gasto = new Gasto();
  try {
    const json = await pedirJson({ system: PROMPT_INTERPRETE, user: `${textoEntrada(p.entrada)}${p.b ? `\n<otra_version>\n${textoEntrada(p.b)}\n</otra_version>` : ""}`, schema: ESQUEMA_INTERPRETE, gasto, max: 500, cortar: p.cortar });
    return json ? leerInterpretacion(json, p.entrada) : null;
  } finally { gasto.registrar(p.feature, p.espacioId); }
}

/**
 * Una simulación completa. `semilla` igual = la misma gente (para comparar precios). `previa` evita volver a interpretar la
 * misma idea cuando solo cambió el precio. Devuelve un código de error si no se pudo.
 */
export async function simular(p: {
  entrada: Entrada; b?: Entrada | null; n: number; semilla: string; feature: string; espacioId?: string; previa?: Interpretacion | null;
  emitir?: (s: Suceso) => void; cortar?: AbortSignal;
}): Promise<{ ok: true; /** La oferta que se enseñó, ya con el precio que venía en el texto. */ entrada: Entrada; resultado: Resultado; interpretacion: Interpretacion; votos: Array<Voto | null> } | { ok: false; error: "no_valida" | "ia" | "cortada" }> {
  const gasto = new Gasto();
  try {
    const inter = p.previa ?? await interpretar(p);
    if (!inter) return { ok: false, error: p.cortar?.aborted ? "cortada" : "ia" };
    if (!inter.valida) return { ok: false, error: "no_valida" };

    const { accion } = inter, entrada = p.b ? p.entrada : conPrecioEscrito(p.entrada, inter.precioEscrito);
    // El público que sí se pudo juntar: es el que se le dice a la persona.
    const { publico } = publicoPosible(POBLACION, inter.publico, p.n), quienes = inter.quienes;
    const personas = muestra(POBLACION, publico, p.n, p.semilla), publicoTexto = [textoPublico(publico), quienes].filter(Boolean).join(", ");
    p.emitir?.({ t: "publico", nombre: inter.nombre, categoria: inter.categoria, texto: publicoTexto, accion, personas });
    const votos: Array<Voto | null> = Array(personas.length).fill(null);
    let fallos = 0;
    await enParalelo(personas, async (persona, i) => {
      if (fallos > 15) return; // la IA está caída: no se gasta en el resto
      const alReves = i % 2 === 1;
      const json = await pedirJson({
        system: PROMPT_PERSONA, user: p.b ? mensajeDos(persona, entrada, p.b, inter.hoy, alReves, quienes, accion) : mensajeUna(persona, entrada, inter.hoy, quienes, accion),
        schema: p.b ? ESQUEMA_DOS : ESQUEMA_UNA, gasto, cortar: p.cortar,
      });
      const v = json ? leerVoto(json, p.b ? "dos" : "una", alReves) : null;
      votos[i] = v;
      if (v) p.emitir?.({ t: "voto", i, d: v.d, m: v.pienso, f: v.freno }); else fallos++;
    }, A_LA_VEZ, p.cortar);
    if (p.cortar?.aborted) return { ok: false, error: "cortada" };
    const conteos = contar(votos);
    if (conteos.total < p.n * 0.8) return { ok: false, error: "ia" };

    p.emitir?.({ t: "resumiendo" });
    const [json, prom] = await Promise.all([
      pedirJson({ system: PROMPT_RESUMEN, user: mensajeResumen(entrada, p.b ?? null, votos, accion), schema: ESQUEMA_RESUMEN, gasto, max: 600, cortar: p.cortar }),
      // Las frases de referencia hablan de comprar: con «pedir informes» el 1 a 5 no diría nada.
      p.b || accion === "informes" ? Promise.resolve(null) : interesPromedio(votos, gasto),
    ]);
    const a = conteos.a ?? 0, b = conteos.b ?? 0;
    const frases = (["compra", "a", "b", "tal_vez", "no", "ninguna"] as const).flatMap((d) => votos.filter((v): v is Voto => v?.d === d && !!v.pienso).slice(0, 6).map((v) => ({ d: v.d, pienso: v.pienso })));
    return {
      ok: true, entrada, interpretacion: inter, votos,
      resultado: {
        nombre: inter.nombre, categoria: inter.categoria, publico, publicoTexto, quienes, hoy: inter.hoy, esCita: inter.esCita, accion, ...(inter.precioEscrito && !p.b ? { precioEscrito: inter.precioEscrito } : {}),
        personas: conteos.total, conteos, frenos: frenos(votos), grupo: mejorGrupo(personas, votos), grupos: porGrupo(personas, votos), interes: prom, resumen: json ? leerResumen(json) : null, frases,
        ...(p.b ? { gana: porSuerte(a, b) < 0.05 ? (a > b ? "a" as const : "b" as const) : "empate" as const } : {}),
      },
    };
  } finally {
    gasto.registrar(p.feature, p.espacioId);
  }
}
