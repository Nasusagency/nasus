import type { Plan } from "@/lib/asistente/core";

/** Simulaciones al mes por plan (cada una son 200 personas). */
export const SIMULACIONES_MES: Record<Plan, number> = { basica: 3, pro: 15, promax: 40 };

/** Lo que pasó de verdad: con dos versiones, cuál vendió más; con una, qué tal le fue. */
export const REALES = { dos: [["a", "Vendió más A"], ["b", "Vendió más B"], ["parecido", "Parecido"]], una: [["bien", "Se vendió bien"], ["regular", "Más o menos"], ["mal", "Casi no se vendió"]] } as const;
export type Real = (typeof REALES)["dos" | "una"][number][0];
export const esReal = (v: unknown): v is Real => [...REALES.dos, ...REALES.una].some(([k]) => k === v);
