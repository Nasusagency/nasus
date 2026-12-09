import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import type { PlantillaCorreo } from "./send";

export interface PlantillaInputCorreo {
  slug?: string;
  nombre?: string;
  categoria?: "transaccional" | "marketing";
  asunto?: string;
  cuerpo?: string;
  activa?: boolean;
}

export async function listarPlantillasCorreo(): Promise<PlantillaCorreo[]> {
  const db = createServiceClient();
  if (!db) return [];
  const { data } = await db.from("email_plantillas").select("*").order("created_at", { ascending: true });
  return (data ?? []) as PlantillaCorreo[];
}

export function validarPlantillaCorreo(p: PlantillaInputCorreo, crear: boolean): string[] {
  const e: string[] = [];
  if (crear) {
    if (!p.slug || !/^[a-z0-9_]{2,60}$/.test(p.slug)) e.push("El identificador usa minúsculas, números y guion bajo (2 a 60).");
    if (!p.nombre?.trim()) e.push("Falta el nombre.");
    if (p.categoria !== "transaccional" && p.categoria !== "marketing") e.push("Categoría inválida.");
  }
  if (p.asunto !== undefined && (!p.asunto.trim() || p.asunto.length > 200)) e.push("El asunto es de 1 a 200 caracteres.");
  if (p.cuerpo !== undefined && (!p.cuerpo.trim() || p.cuerpo.length > 8000)) e.push("El cuerpo es de 1 a 8000 caracteres.");
  const vars = `${p.asunto ?? ""} ${p.cuerpo ?? ""}`.match(/\{\{\s*[^}]*\}\}/g) ?? [];
  if (vars.some(v => !/^\{\{\s*(nombre|empresa)\s*\}\}$/i.test(v))) e.push("Solo se admiten las variables {{nombre}} y {{empresa}}.");
  return e;
}

export async function guardarPlantillaCorreo(slug: string | null, p: PlantillaInputCorreo): Promise<{ ok: true; plantilla: PlantillaCorreo } | { ok: false; errores: string[]; status: number }> {
  const errores = validarPlantillaCorreo(p, slug === null);
  if (errores.length) return { ok: false, errores, status: 400 };
  const db = createServiceClient();
  if (!db) return { ok: false, errores: ["Base de datos no disponible."], status: 503 };
  const campos = {
    ...(p.nombre !== undefined ? { nombre: p.nombre.trim() } : {}),
    ...(p.asunto !== undefined ? { asunto: p.asunto.trim() } : {}),
    ...(p.cuerpo !== undefined ? { cuerpo: p.cuerpo.trim() } : {}),
    ...(p.activa !== undefined ? { activa: p.activa } : {}),
  };
  const q = slug === null
    ? db.from("email_plantillas").insert({ slug: p.slug, categoria: p.categoria, activa: false, ...campos })
    : db.from("email_plantillas").update({ ...campos, updated_at: new Date().toISOString() }).eq("slug", slug);
  const { data, error } = await q.select("*").maybeSingle();
  if (error?.code === "23505") return { ok: false, errores: ["Ya existe una plantilla con ese identificador."], status: 409 };
  if (error || !data) return { ok: false, errores: ["No se pudo guardar."], status: error ? 500 : 404 };
  return { ok: true, plantilla: data as PlantillaCorreo };
}
