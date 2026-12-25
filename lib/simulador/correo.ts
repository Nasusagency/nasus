/** Estudio completo por correo (puro). Todo lo que viene de la persona o de la IA pasa por `seguro`: sin enlaces. */
import { NOMBRE_FRENO, palabrasDe, pesos, wilson, type Entrada } from "./core";
import { traeEnlace } from "@/lib/asistente/perfil";
import { mxn, planPorId } from "@/lib/asistente/planes";
import type { Resultado } from "./motor";

const seguro = (t: string) => (traeEnlace(t) ? "" : t.replace(/\s+/g, " ").trim());
const pct = (x: number) => Math.round(x * 100);
/** Nombre corto para el asunto; sin nada raro si la idea traía un enlace. */
export const nombreSeguro = (r: Pick<Resultado, "nombre">) => seguro(r.nombre).slice(0, 60) || "tu idea";

export function textoEstudio(e: Entrada, r: Resultado, precioPlan: number, urlMetodo: string): string {
  const k = r.conteos, si = k.compra ?? 0, [min, max] = wilson(si, k.total), nombre = nombreSeguro(r);
  const lineas = (l: string[]) => l.filter(Boolean).join("\n");
  const frases = (d: string, titulo: string) => { const l = r.frases.filter((f) => f.d === d).map((f) => seguro(f.pienso)).filter(Boolean); return l.length ? lineas([titulo, ...l.map((t) => `• «${t}»`)]) : ""; };
  const plan = r.plan ? planPorId(r.plan.id) : undefined;
  const titular = r.resumen ? seguro(r.resumen.titular) : "";
  return [
    lineas([`${nombre.toUpperCase()}${e.precio === null ? "" : ` A ${pesos(e.precio)}`}`, titular]),
    lineas(["RESULTADO", `• ${si} de ${k.total} ${palabrasDe(r).harian}`, `• ${k.tal_vez ?? 0} tal vez`, `• ${k.no ?? 0} no`,
      r.accion === "informes" ? "Algo así nadie lo compra al momento: les preguntamos si pedirían informes o irían a verlo. De ahí a la venta falta que tú los atiendas." : "",
      `Con 100 personas el dato tiene margen: si repitieras el ejercicio con otra gente parecida, lo normal es que entre ${pct(min)} y ${pct(max)} de cada 100 dijeran que sí.`,
      r.interes == null ? "" : `Interés promedio, según lo que dijeron: ${r.interes} de 5.`]),
    lineas(["A QUIÉN LE PREGUNTAMOS", `${r.publicoTexto}. Su edad, ingreso, estudios y lugar salen de la encuesta de hogares 2024 del INEGI.`, r.hoy ? `Con qué te comparan: ${seguro(r.hoy)}` : ""]),
    r.frenos.length ? lineas(["QUÉ LOS FRENÓ", ...r.frenos.map((f) => `• ${NOMBRE_FRENO[f.freno]}: ${f.n}`)]) : "",
    r.grupos?.length ? lineas(["GRUPO POR GRUPO", ...r.grupos.filter((g) => g.n >= 10).map((g) => `• ${g.grupo[0].toUpperCase()}${g.grupo.slice(1)}: ${g.si} de ${g.n} dijeron que sí y ${g.duda} tal vez`),
      r.grupo ? `Destacan: ${r.grupo.grupo}.` : "Ningún grupo sobresale con claridad: las diferencias de esta lista pudieron ser casualidad."]) : "",
    r.resumen?.cambiar.length ? lineas(["QUÉ CAMBIAR", ...r.resumen.cambiar.map(seguro).filter(Boolean).map((t, i) => `${i + 1}. ${t}`)]) : "",
    r.resumen?.gusta.length ? lineas(["QUÉ GUSTÓ", ...r.resumen.gusta.map((t) => seguro(t)).filter(Boolean).map((t) => `• ${t}`)]) : "",
    frases("compra", "DIJERON QUE SÍ"), frases("tal_vez", "LO DUDARON"), frases("no", "DIJERON QUE NO"),
    r.perfil && plan ? lineas([`CÓMO LO LLEVAS: NASUS ASSISTANT${plan.id === "basica" ? "" : ` ${plan.nombre.toUpperCase()}`}`, "Escríbele por WhatsApp como a un empleado:", ...r.perfil.frases.map((f) => `• «${f}»`),
      `Te sugerimos el plan ${plan.nombre} (${mxn(precioPlan)} al mes, 5 días gratis):`, ...(r.plan?.motivos ?? []).map((m) => `• ${m}`), "Toca el botón: tu negocio y tu producto ya llegan cargados."]) : "",
    `Es una simulación con IA: sirve para encontrar objeciones y comparar ideas, no garantiza ventas. Cómo se hizo: ${urlMetodo}`,
  ].filter(Boolean).join("\n\n");
}
