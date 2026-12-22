/**
 * Roles del tablero (puro). Dueño: todo. Encargado (Pro y Pro Max): todo menos el equipo y la membresía.
 * Equipo: la operación diaria (inventario, cobros, clientes, recordatorios, WhatsApp, tablas), sin anuncios,
 * artículos, automatizaciones ni cambios de módulos.
 */
import type { Plan } from "./core";
import type { SeccionId } from "./menu-tablero";

export type Rol = "dueno" | "encargado" | "equipo";
export type Permiso = "modulos" | "equipo" | "whatsapp_conectar" | "importar";

export const NOMBRE_ROL: Record<Rol, string> = { dueno: "Dueño", encargado: "Encargado", equipo: "Equipo" };
export const esRol = (v: unknown): v is Rol => v === "dueno" || v === "encargado" || v === "equipo";

const SOLO_EQUIPO: SeccionId[] = ["inicio", "caja", "inventario", "cobros", "clientes", "telefono", "leads", "recordatorios", "whatsapp", "tablas", "ajustes"];

export function puedeVer(rol: Rol, seccion: SeccionId): boolean {
  return rol !== "equipo" || SOLO_EQUIPO.includes(seccion);
}

export function puede(rol: Rol, permiso: Permiso): boolean {
  if (rol === "dueno") return true;
  if (rol === "encargado") return permiso !== "equipo";
  return false;
}

/** Roles que el dueño puede asignar según el plan: «encargado» es de Pro y Pro Max. */
export const rolesAsignables = (plan: Plan): Rol[] => plan === "basica" ? ["dueno", "equipo"] : ["dueno", "encargado", "equipo"];
