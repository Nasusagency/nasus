/**
 * Academia · de qué trata una partida, sea cual sea su historia: el club no lleva nada; las demás dicen qué venden y dónde. Puro y sin
 * secretos: también lo usa el panel.
 */
import { NOMBRE_D, deQueEsD, leerDistribuidora, type Distribuidora } from "./distribuidora-mundo";
import { deQueEs, leerEmpresa, nombreSugerido, type Empresa } from "./empresa-mundo";

export type Negocio = Empresa | Distribuidora;
export const esDistribuidora = (e: Negocio): e is Distribuidora => "tipo" in e && e.tipo === "distribuidora";
export const leerNegocio = (x: unknown): Negocio | null => ((x as { tipo?: unknown } | null)?.tipo === "distribuidora" ? leerDistribuidora(x) : leerEmpresa(x));
/** Cómo se llama si quien guía no le pone nombre. */
export const nombreDe = (e: Negocio): string => (esDistribuidora(e) ? NOMBRE_D : nombreSugerido(e));
/** «Globos en Oslo, Noruega» o «Medicinas para farmacias, en Guadalajara» */
export const deQueTrata = (e: Negocio): string => (esDistribuidora(e) ? deQueEsD(e) : deQueEs(e));
