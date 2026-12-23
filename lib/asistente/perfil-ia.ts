import "server-only";
import { Gasto, pedirJson } from "@/lib/simulador/motor";
import { createServiceClient } from "@/lib/supabase/service";
import { textoEntrada, type Entrada } from "@/lib/simulador/core";
import { aplicarCambio, proponerCambio } from "./esquema-store";
import { ESQUEMA_PERFIL, PROMPT_PERFIL, cambiosDePerfil, giroDe, leerPerfil, type Perfil } from "./perfil";
import type { PlanId } from "./planes";

/** De lo que la persona escribió al perfil de su negocio (una llamada corta). null si no se pudo o no es un negocio. */
export async function perfilar(entrada: Entrada, feature: string, p: { espacioId?: string; cortar?: AbortSignal } = {}): Promise<Perfil | null> {
  const gasto = new Gasto();
  try {
    const json = await pedirJson({ system: PROMPT_PERFIL, user: textoEntrada(entrada), schema: ESQUEMA_PERFIL, gasto, max: 900, cortar: p.cortar });
    if (!json) return null;
    const o = JSON.parse(json) as { valida?: unknown };
    return o.valida === true ? leerPerfil(o) : null;
  } catch { return null; }
  finally { gasto.registrar(feature, p.espacioId); }
}

/**
 * Deja el espacio a la medida del negocio: guarda el perfil y crea sus campos y, desde Pro, su tabla. Devuelve lo que se
 * agregó, para decirlo. Cada cambio queda en `asistente_cambios` y se quita con DESHACER CAMBIO. Si algo falla, sigue.
 */
export async function aplicarPerfil(espacioId: string, numero: string, perfil: Perfil, plan: PlanId): Promise<string[]> {
  const hechos: string[] = [];
  try {
    const { error } = await createServiceClient()!.from("asistente_espacios").update({ perfil, sector: perfil.negocio, giro: giroDe(perfil) }).eq("id", espacioId);
    if (error) console.error("[asistente/perfil]", error.code);
    for (const c of cambiosDePerfil(perfil, plan)) {
      const r = await proponerCambio(espacioId, numero, c);
      if (!r.ok || !(await aplicarCambio(espacioId, r.id)).ok) continue;
      if (c.tipo === "crear_campo") hechos.push(`«${c.nombre}» en ${c.objeto === "productos" ? "tus productos" : "cada venta"}`);
      if (c.tipo === "crear_objeto") hechos.push(`tu tabla «${c.nombre}» (${(c.campos ?? []).map((x) => x.nombre.toLowerCase()).join(", ")})`);
    }
  } catch { console.error("[asistente/perfil] aplicar"); }
  return hechos;
}
