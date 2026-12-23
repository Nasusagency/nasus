/** Dibujo de cada parte del producto (`lib/articulos/portada.ts`): el mismo en planes, manual y tablero. */
import type { Dibujo } from "@/lib/articulos/portada";
import type { SeccionId } from "./menu-tablero";
import type { PlanId } from "./planes";

export const ESCENA_PLAN: Record<PlanId, Dibujo> = { basica: "tienda", pro: "chats", promax: "megafono" };

export const ESCENA_SECCION: Record<SeccionId, Dibujo> = {
  inicio: "tienda", caja: "ticket", facturas: "hoja", inventario: "caja", cobros: "moneda", clientes: "personas", telefono: "telefono", leads: "ventana", correos: "sobre",
  recordatorios: "campana", whatsapp: "chat", anuncios: "blanco", articulos: "hoja", automatizaciones: "engrane", publicaciones: "foto", tablas: "hoja", simulador: "personas", opinion: "chats", conexiones: "enlace", ajustes: "chip",
};

/** Por apartado del manual (`MANUAL[].id`). */
export const ESCENA_MANUAL: Record<string, Dibujo> = {
  "que-es": "rayo", empezar: "tienda", escribir: "chat", importar: "hoja", caja: "ticket", facturas: "hoja", inventario: "caja", cobros: "moneda", recordatorios: "campana", simulador: "personas", opinion: "chats", personalizar: "chip",
  clientes: "personas", reorden: "grafica", telefono: "telefono", whatsapp: "chats", voz: "voz", leads: "ventana", correos: "sobre", anuncios: "megafono", publicaciones: "foto", articulos: "ventana",
  automatizaciones: "engrane", cuentas: "enlace", equipo: "personas", seguridad: "candado", membresia: "credencial",
};

/** Lo que se enseña en «Mira lo que hace» de la página de planes, en este orden. */
export const RECORRIDO = ["caja", "inventario", "cobros", "recordatorios", "clientes", "whatsapp", "publicaciones", "anuncios", "automatizaciones"] as const;
