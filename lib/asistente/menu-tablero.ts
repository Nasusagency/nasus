/**
 * Menú del tablero de Nasus Assistant (puro: sin red ni base). Cada sección vive en su propia ruta
 * (`/asistente/<token>/<ruta>`). Lo que el plan no incluye aparece con candado (lleva a los planes);
 * lo que el dueño apagó desaparece del menú y se vuelve a encender en Ajustes.
 */
import type { Plan } from "./core";
import { incluido, moduloActivo, MODULOS, type ModuloId } from "./modulos";
import { puedeVer, type Rol } from "./roles";

export type SeccionId = "inicio" | "caja" | "facturas" | "inventario" | "cobros" | "clientes" | "telefono" | "leads" | "correos" | "recordatorios" | "whatsapp" | "anuncios" | "articulos" | "automatizaciones" | "publicaciones" | "tablas" | "simulador" | "opinion" | "conexiones" | "ajustes";

export interface Seccion { id: SeccionId; ruta: string; nombre: string; icono: string; modulo: ModuloId | null }

export const SECCIONES: Seccion[] = [
  { id: "inicio", ruta: "", nombre: "Inicio", icono: "🏠", modulo: null },
  { id: "caja", ruta: "caja", nombre: "Caja", icono: "🛒", modulo: "caja" },
  { id: "facturas", ruta: "facturas", nombre: "Facturas", icono: "🧾", modulo: "caja" },
  { id: "inventario", ruta: "inventario", nombre: "Inventario", icono: "📦", modulo: "inventario" },
  { id: "cobros", ruta: "cobros", nombre: "Cobros y fiado", icono: "💰", modulo: "cobros" },
  { id: "clientes", ruta: "clientes", nombre: "Clientes y proveedores", icono: "📇", modulo: "directorio" },
  { id: "telefono", ruta: "telefono", nombre: "Llamadas", icono: "☎️", modulo: "directorio" },
  { id: "simulador", ruta: "simulador", nombre: "Simulador", icono: "🔮", modulo: "simulador" },
  { id: "opinion", ruta: "opinion", nombre: "Opinión de clientes", icono: "💬", modulo: "opinion" },
  { id: "leads", ruta: "leads", nombre: "Leads de tu web", icono: "📥", modulo: "leads" },
  { id: "correos", ruta: "correos", nombre: "Correos", icono: "✉️", modulo: "correos" },
  { id: "recordatorios", ruta: "recordatorios", nombre: "Recordatorios", icono: "⏰", modulo: "recordatorios" },
  { id: "whatsapp", ruta: "whatsapp", nombre: "Tu WhatsApp", icono: "📱", modulo: "whatsapp_propio" },
  { id: "anuncios", ruta: "anuncios", nombre: "Anuncios", icono: "📣", modulo: "anuncios" },
  { id: "publicaciones", ruta: "publicaciones", nombre: "Publicaciones", icono: "📅", modulo: "redes" },
  { id: "articulos", ruta: "articulos", nombre: "Artículos", icono: "📝", modulo: "seo" },
  { id: "automatizaciones", ruta: "automatizaciones", nombre: "Automatizaciones", icono: "⚙️", modulo: "automatizaciones" },
  { id: "tablas", ruta: "tablas", nombre: "Mis tablas", icono: "🗂️", modulo: null },
  { id: "conexiones", ruta: "conexiones", nombre: "Tus cuentas", icono: "🔗", modulo: null },
  { id: "ajustes", ruta: "ajustes", nombre: "Ajustes", icono: "🔧", modulo: null },
];

export type EstadoModulo = "activo" | "apagado" | "no_incluido";

export function estadoModulo(plan: Plan, preferencias: unknown, id: ModuloId | null): EstadoModulo {
  if (!id) return "activo";
  if (!incluido(plan, id)) return "no_incluido";
  return moduloActivo(plan, preferencias, id) ? "activo" : "apagado";
}

export interface ItemMenu { id: SeccionId; href: string; nombre: string; icono: string; bloqueado: boolean; desde?: Plan }

export const rutaSeccion = (token: string, ruta: string) => `/asistente/${token}${ruta ? `/${ruta}` : ""}`;

/** Secciones a mostrar: activas primero, luego las que el plan no incluye (con candado). */
export function menuTablero(token: string, plan: Plan, preferencias: unknown, opciones: { tablas: boolean; facturas?: boolean; telefono?: boolean; rol?: Rol }): ItemMenu[] {
  const activos: ItemMenu[] = [];
  const bloqueados: ItemMenu[] = [];
  for (const s of SECCIONES) {
    if (s.id === "tablas" && !opciones.tablas) continue;
    if (s.id === "telefono" && !opciones.telefono) continue;
    if (s.id === "facturas" && !opciones.facturas) continue;
    if (opciones.rol && !puedeVer(opciones.rol, s.id)) continue;
    const estado = estadoModulo(plan, preferencias, s.modulo);
    if (estado === "apagado") continue;
    if (estado === "no_incluido") {
      bloqueados.push({ id: s.id, href: "/asistente/planes", nombre: s.nombre, icono: s.icono, bloqueado: true, desde: MODULOS.find((m) => m.id === s.modulo)?.desde });
      continue;
    }
    activos.push({ id: s.id, href: rutaSeccion(token, s.ruta), nombre: s.nombre, icono: s.icono, bloqueado: false });
  }
  // Ajustes siempre al final de los activos.
  const i = activos.findIndex((x) => x.id === "ajustes");
  if (i >= 0) activos.push(...activos.splice(i, 1));
  return [...activos, ...bloqueados];
}
