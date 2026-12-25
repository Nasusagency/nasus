import type { Accion, Decision, Freno, Persona } from "@/lib/simulador/core";
import type { Resultado } from "@/lib/simulador/motor";
import type { Etapa, Perfil, Sugerencia } from "@/lib/asistente/perfil";

export type Renglon =
  | { t: "publico"; nombre: string; categoria: string; texto: string; accion: Accion; personas: Persona[] }
  /** El producto y los detalles hablan de cosas distintas: hay que escoger cuál se prueba. */
  | { t: "mezcla"; a: string; b: string }
  | { t: "voto"; i: number; d: Decision; m: string; f: Freno }
  | { t: "resumiendo" }
  | { t: "fin"; codigo: string | null; semilla: string; resultado: Resultado }
  | { t: "sin_simulacion"; perfil: Perfil; plan: Sugerencia; etapa: Etapa }
  | { t: "error"; mensaje: string };

const FALLO = "Se cortó la conexión. Intenta otra vez.";

/** Lee la respuesta en vivo, renglón por renglón. */
export async function leerFlujo<R extends { t: string } = Renglon>(url: string, cuerpo: unknown, alLlegar: (r: R | { t: "error"; mensaje: string }) => void, senal: AbortSignal): Promise<void> {
  let cerrado = false;
  const dar = (r: R | { t: "error"; mensaje: string }) => { if (r.t === "fin" || r.t === "error" || r.t === "sin_simulacion" || r.t === "mezcla") cerrado = true; alLlegar(r); };
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo), signal: senal });
    if (!res.ok || !res.body) { const j = await res.json().catch(() => null) as { mensaje?: string } | null; return dar({ t: "error", mensaje: j?.mensaje ?? FALLO }); }
    const lector = res.body.getReader(), dec = new TextDecoder();
    let resto = "";
    for (;;) {
      const { done, value } = await lector.read();
      resto += dec.decode(value, { stream: !done });
      const partes = resto.split("\n");
      resto = partes.pop() ?? "";
      for (const p of partes) if (p) dar(JSON.parse(p) as R);
      if (done) break;
    }
    if (!cerrado && !senal.aborted) dar({ t: "error", mensaje: FALLO });
  } catch { if (!senal.aborted && !cerrado) dar({ t: "error", mensaje: FALLO }); }
}
