import "server-only";
import WebSocket from "ws";
import { registrarConsumo } from "@/lib/consumo/log";
import { liveModels } from "@/lib/live/config";
import { Gasto, pedirJson } from "@/lib/simulador/motor";
import { aE164 } from "./twilio-core";
import { ESQUEMA_RESULTADO, ORDEN_DESPEDIDA, PROMPT_RESULTADO, TIEMPOS, aceptoWhatsapp, agregarTurno, cuerpoSesion, esBuzon, esConmutador, leerResultado, ordenSaludo, ordenSinRespuesta, seDespidio, type Evento, type Fin, type Resultado, type Tiempos, type Turno, type TrunkConfig, type Voz } from "./llamada-ia-core";

/**
 * Llamada con IA: OpenAI marca por el trunk SIP de Twilio y aquí se sigue la plática por WebSocket. Quien llama decide el
 * destino. Aquí no se guarda nada: la transcripción pasa al panel en vivo. En consola solo códigos.
 */
const API = "https://api.openai.com/v1/live/sessions";
export const ID_SESION = /^live_[\w-]{3,200}$/;

/** Lo que falta en Vercel para poder llamar (solo nombres), o la configuración. */
export function configLlamadaIa(): { cfg: TrunkConfig; faltan: [] } | { cfg: null; faltan: string[] } {
  const e = (k: string) => process.env[k]?.trim() ?? "";
  const dominio = e("TWILIO_SIP_DOMINIO").replace(/^sips?:/, "").toLowerCase();
  const cfg: TrunkConfig = { llave: e("OPENAI_API_KEY"), dominio, usuario: e("TWILIO_SIP_USUARIO"), clave: e("TWILIO_SIP_CLAVE"), desde: aE164(e("TWILIO_NUMERO")) ?? "", hacia: aE164(e("TWILIO_MI_TELEFONO")) ?? "" };
  const faltan = [
    !cfg.llave && "OPENAI_API_KEY", !cfg.desde && "TWILIO_NUMERO", !cfg.hacia && "TWILIO_MI_TELEFONO",
    !/^[a-z0-9-]+\.pstn(\.[a-z0-9-]+)?\.twilio\.com$/.test(dominio) && "TWILIO_SIP_DOMINIO", !cfg.usuario && "TWILIO_SIP_USUARIO", !cfg.clave && "TWILIO_SIP_CLAVE",
  ].filter((x): x is string => !!x);
  return faltan.length ? { cfg: null, faltan } : { cfg, faltan: [] };
}

export async function colgarIa(id: string, api = API): Promise<boolean> {
  const llave = process.env.OPENAI_API_KEY;
  if (!llave || !ID_SESION.test(id)) return false;
  for (let i = 0; i < 2; i++) {
    const r = await fetch(`${api}/${id}/hangup`, { method: "POST", headers: { authorization: `Bearer ${llave}` }, signal: AbortSignal.timeout(8_000) }).catch(() => null);
    if (r?.ok || r?.status === 404) return true;
  }
  console.error("[llamada-ia] colgar");
  return false;
}

async function resultadoDe(turnos: Turno[]): Promise<Resultado | null> {
  if (!turnos.some((t) => t.quien === "persona" && t.texto.trim())) return { interes: "sin_respuesta", contacto: null, no_llamar: false, resumen: "Nadie habló." };
  const gasto = new Gasto();
  const texto = turnos.map((t) => `${t.quien === "ia" ? "Agente" : "Persona"}: ${t.texto.trim()}`).join("\n").slice(0, 12_000);
  const json = await pedirJson({ system: PROMPT_RESULTADO, user: `<llamada>\n${texto}\n</llamada>`, schema: ESQUEMA_RESULTADO, gasto, max: 400 });
  gasto.registrar("llamada_ia_resultado");
  const r = leerResultado(json);
  return r && { ...r, whatsapp: r.whatsapp === true && r.interes === "si" && !r.no_llamar && aceptoWhatsapp(turnos) };
}

export interface Opciones { saludo: string; voz: Voz; emitir: (e: Evento) => void; cortar: AbortSignal; api?: string; tiempos?: Partial<Tiempos>; pausaColgar?: number }

/** Marca, sigue la plática y avisa cómo va. Pase lo que pase, al salir la llamada queda colgada. */
export async function llamarConIa(cfg: TrunkConfig, o: Opciones): Promise<void> {
  const api = o.api ?? API, tiempos: Tiempos = { ...TIEMPOS, ...o.tiempos }, { model, backendModel } = liveModels();
  o.emitir({ t: "estado", estado: "marcando" });
  // Sin reintento: repetir esta petición puede marcar dos veces.
  const res = await fetch(api, {
    method: "POST", headers: { authorization: `Bearer ${cfg.llave}`, "content-type": "application/json" },
    body: JSON.stringify(cuerpoSesion(cfg, o.voz, model, backendModel)), signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  const b = await res?.json().catch(() => null) as { session?: { id?: string }; error?: { code?: unknown; type?: unknown; param?: unknown; message?: unknown } } | null;
  const id = b?.session?.id;
  if (!res?.ok || !id || !ID_SESION.test(id)) {
    // `||` y no `??`: OpenAI puede mandar estos campos vacíos.
    const codigo = [res?.status ?? "red", b?.error?.code || b?.error?.type, b?.error?.param].filter(Boolean).join(" ").replace(/[^\w .\[\]-]/g, "").slice(0, 80);
    console.error("[llamada-ia] crear", codigo);
    // La explicación de OpenAI solo va a la pantalla del admin, nunca a la consola.
    const detalle = typeof b?.error?.message === "string" ? b.error.message.slice(0, 300) : undefined;
    return o.emitir({ t: "fin", fin: "falla", codigo, detalle, segundos: 0, resultado: null });
  }
  o.emitir({ t: "id", id });

  let turnos: Turno[] = [], contesto = 0, segundos = 0;
  const { fin, codigo } = await new Promise<{ fin: Fin; codigo?: string }>((listo) => {
    const relojes = new Set<ReturnType<typeof setTimeout>>(), vistos = new Set<string>();
    let motivo: Fin | null = null, acabo = false, ws: WebSocket, dicho = "";
    const en = (s: number, f: () => void) => { const r = setTimeout(f, s * 1000); relojes.add(r); return r; };
    const cerrar = (f: Fin, c?: string) => {
      if (acabo) return;
      acabo = true; relojes.forEach(clearTimeout); o.cortar.removeEventListener("abort", alCortar);
      try { ws.close(); } catch { /* ya cerrado */ }
      listo({ fin: f, codigo: c });
    };
    // Cuelga y espera el cierre con los segundos usados; si no llega, sigue.
    const colgar = (f: Fin) => { if (motivo || acabo) return; motivo = f; void colgarIa(id, api); en(5, () => cerrar(f)); };
    // Se espera a que quede colgada: al terminar la función nadie más lo haría.
    const fallar = (c: string) => { motivo ??= "falla"; void colgarIa(id, api).finally(() => cerrar("falla", c)); };
    const alCortar = () => colgar("cancelada");
    const dichoPor = (quien: Turno["quien"]) => turnos.filter((t) => t.quien === quien).map((t) => t.texto).join(" ");
    let saludado = false, espera: ReturnType<typeof setTimeout> | undefined;
    // El saludo sale cuando la persona hace una pausa (o si no se oye nada): antes hay que saber si es un buzón.
    const saludar = () => {
      if (saludado || motivo || acabo) return;
      if (esBuzon(dichoPor("persona"), true)) return colgar("buzon");
      saludado = true;
      const oido = dichoPor("persona").length;
      ordenar(ordenSaludo(o.saludo));
      // Solo si sigue el silencio de los dos: si ya va diciendo el saludo, otra orden la interrumpe y empieza de nuevo.
      en(tiempos.silencio, () => { if (dichoPor("persona").length === oido && dichoPor("ia").length < 40) ordenar(ordenSinRespuesta(o.saludo)); });
    };
    const programar = (s: number) => { clearTimeout(espera); espera = en(s, saludar); };
    const ordenar = (content: string) => { try { ws.send(JSON.stringify({ type: "session.instructions.append", delegation_id: null, content })); } catch { /* se cerró */ } };

    const conectar = (intento: number) => {
      ws = new WebSocket(`${api.replace(/^http/, "ws")}/${id}/attach`, { headers: { authorization: `Bearer ${cfg.llave}` }, handshakeTimeout: 8_000 });
      let abrio = false;
      ws.on("open", () => { abrio = true; });
      ws.on("error", () => { /* siempre sigue «close» */ });
      ws.on("close", () => {
        if (acabo) return;
        if (motivo) return cerrar(motivo);
        if (!abrio && intento < 3) return void en(0.4 * intento, () => conectar(intento + 1));
        console.error("[llamada-ia] conexion");
        fallar("conexion");
      });
      ws.on("message", (crudo) => {
        let e: { type?: string; event_id?: string; delta?: unknown; reason?: string; usage?: { seconds?: number }; error?: { code?: unknown } };
        try { e = JSON.parse(String(crudo)); } catch { return; }
        if (e.event_id) { if (vistos.has(e.event_id)) return; vistos.add(e.event_id); }
        if (typeof e.usage?.seconds === "number") segundos = e.usage.seconds;
        if (e.type === "transport.ringing") o.emitir({ t: "estado", estado: "sonando" });
        else if (e.type === "transport.answered" && !contesto) {
          contesto = Date.now(); clearTimeout(timbre);
          o.emitir({ t: "estado", estado: "en_llamada" });
          programar(tiempos.antes);
          en(tiempos.despedirse, () => ordenar(ORDEN_DESPEDIDA)); en(tiempos.tope, () => colgar("tiempo"));
        } else if ((e.type === "session.output_transcript.delta" || e.type === "session.input_transcript.delta") && typeof e.delta === "string") {
          const quien = e.type.startsWith("session.output") ? "ia" : "persona";
          turnos = agregarTurno(turnos, quien, e.delta);
          o.emitir({ t: "dicho", quien, delta: e.delta });
          if (quien === "persona" && contesto) {
            const lleva = Date.now() - contesto, oido = dichoPor("persona");
            if (lleva < 15_000 && esBuzon(oido)) return colgar("buzon");
            if (lleva < 30_000 && esConmutador(oido)) return colgar("conmutador");
            if (!saludado) programar(tiempos.oir);
          }
          // La transcripción llega antes que el audio: se espera a que termine de oírse.
          if (quien === "ia" && contesto) { dicho = (dicho + e.delta).slice(-200); if (seDespidio(dicho)) en(o.pausaColgar ?? 4, () => colgar("termino")); }
        } else if (e.type === "transport.failed") {
          const c = String(e.error?.code ?? "sin_codigo").replace(/[^\w-]/g, "").slice(0, 60);
          console.error("[llamada-ia] marcar", c);
          fallar(c);
        } else if (e.type === "session.closed") cerrar(motivo ?? (contesto ? "colgo" : "no_contesto"));
        else if (e.type === "error") console.error("[llamada-ia] evento", String(e.error?.code ?? "").replace(/[^\w-]/g, "").slice(0, 60));
      });
    };
    const timbre = en(tiempos.sonar, () => colgar("no_contesto"));
    o.cortar.addEventListener("abort", alCortar);
    conectar(1);
    if (o.cortar.aborted) alCortar();
  });
  const usados = Math.ceil(segundos || (contesto ? (Date.now() - contesto) / 1000 : 0));
  if (usados) registrarConsumo({ provider: "openai", model, feature: "llamada_ia", seconds: usados });
  const resultado: Resultado | null = fin === "buzon" ? { interes: "sin_respuesta", contacto: null, no_llamar: false, resumen: "Contestó un buzón de voz." }
    : fin === "conmutador" ? { interes: "sin_respuesta", contacto: null, no_llamar: false, resumen: "Contestó un conmutador: conviene que lo marque una persona." }
    : contesto && fin !== "cancelada" ? await resultadoDe(turnos) : null;
  o.emitir({ t: "fin", fin, codigo, segundos: contesto ? usados : 0, resultado });
}
