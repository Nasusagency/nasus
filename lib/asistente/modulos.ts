/**
 * Módulos por negocio (docs/nasus-assistant-pro-promax.md §5). Puro: sin red ni base.
 * Cada plan trae sus módulos encendidos por defecto; el dueño puede apagar los que no usa y
 * encender solo los que su plan incluye. Un módulo apagado no aparece en el menú ni en las
 * herramientas de la IA (no gasta tokens).
 */
import type { Plan } from "./core";

export type ModuloId = "caja" | "inventario" | "cobros" | "recordatorios" | "directorio" | "inventario_avanzado" | "whatsapp_propio" | "anuncios" | "seo" | "automatizaciones" | "leads" | "correos" | "redes" | "simulador" | "opinion";

export interface ModuloInfo { id: ModuloId; nombre: string; descripcion: string; desde: Plan }

export const MODULOS: ModuloInfo[] = [
  { id: "caja", nombre: "Caja", descripcion: "Punto de venta: cobras con tus productos y clientes, apartas pedidos y haces tu corte del día", desde: "basica" },
  { id: "inventario", nombre: "Inventario", descripcion: "Entradas, salidas y existencias", desde: "basica" },
  { id: "cobros", nombre: "Cobros y fiado", descripcion: "Quién te debe y pagos", desde: "basica" },
  { id: "recordatorios", nombre: "Recordatorios", descripcion: "Te avisa por WhatsApp lo que le pidas", desde: "basica" },
  { id: "simulador", nombre: "Simulador", descripcion: "Prueba una idea, un precio o dos versiones con 200 personas simuladas antes de gastar", desde: "basica" },
  { id: "directorio", nombre: "Clientes y proveedores", descripcion: "Ficha de cada uno con lo que compra o vende", desde: "pro" },
  { id: "inventario_avanzado", nombre: "Inventario avanzado", descripcion: "SKU, costos, órdenes de compra y pedidos", desde: "pro" },
  { id: "whatsapp_propio", nombre: "Tu WhatsApp", descripcion: "Tu número con bandeja y asistente que atiende", desde: "pro" },
  { id: "leads", nombre: "Leads de tu web", descripcion: "Formulario para tu página y enlace para tus redes; cada contacto cae aquí", desde: "pro" },
  { id: "correos", nombre: "Correos", descripcion: "Responde a tus contactos y manda novedades a quien aceptó recibirlas", desde: "pro" },
  { id: "redes", nombre: "Redes sociales", descripcion: "Conecta Facebook, Instagram, TikTok, YouTube y más para programar tus publicaciones", desde: "pro" },
  { id: "opinion", nombre: "Opinión de clientes", descripcion: "Cómo se sienten tus clientes según tus chats y llamadas, y cómo contestarían a un producto nuevo", desde: "promax" },
  { id: "anuncios", nombre: "Anuncios", descripcion: "Gasto, clics y costo por clic de Google y Meta", desde: "promax" },
  { id: "seo", nombre: "Artículos", descripcion: "Artículos para buscadores, con tu aprobación", desde: "promax" },
  { id: "automatizaciones", nombre: "Automatizaciones", descripcion: "«Cuando pase esto, haz aquello», con tu confirmación", desde: "promax" },
];

const NIVEL: Record<Plan, number> = { basica: 0, pro: 1, promax: 2 };

export const esModuloId = (v: unknown): v is ModuloId => MODULOS.some((m) => m.id === v);

/** ¿El plan incluye el módulo? */
export function incluido(plan: Plan, id: ModuloId): boolean {
  const m = MODULOS.find((x) => x.id === id);
  return !!m && NIVEL[plan] >= NIVEL[m.desde];
}

/**
 * Módulos activos: los del plan, menos los que el dueño apagó. Una preferencia guardada nunca
 * enciende algo que el plan no incluye (si baja de plan, se apaga solo).
 */
export function modulosActivos(plan: Plan, preferencias: unknown): ModuloId[] {
  const pref = preferencias && typeof preferencias === "object" ? (preferencias as Record<string, unknown>) : {};
  return MODULOS.filter((m) => incluido(plan, m.id) && pref[m.id] !== false).map((m) => m.id);
}

export const moduloActivo = (plan: Plan, preferencias: unknown, id: ModuloId) => modulosActivos(plan, preferencias).includes(id);

/** Nueva preferencia al encender o apagar. Error si el plan no lo incluye. */
export function cambiarModulo(plan: Plan, preferencias: unknown, id: ModuloId, encendido: boolean): Record<string, boolean> {
  if (!incluido(plan, id)) throw new Error("modulo_no_incluido");
  const base = preferencias && typeof preferencias === "object" ? { ...(preferencias as Record<string, boolean>) } : {};
  if (encendido) delete base[id];
  else base[id] = false;
  return base;
}
