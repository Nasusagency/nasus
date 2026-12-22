import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { anunciosConfigurado } from "./anuncios-cuentas";
import { facturasDisponibles } from "./facturas-store";
import { mpNegocioConfigurado } from "./mercadopago-negocio";
import { FUNCIONES, type FuncionId } from "./planes";
import { configurado as redConfigurada } from "./redes-oauth";
import { whatsappPropioListo } from "./whatsapp-propio-store";

/**
 * ¿Qué funciones externas ya se pueden prometer? Dos candados: (1) sus llaves están en Vercel y (2) alguien del equipo la
 * marcó como probada en `/admin/configuracion` (tabla `asistente_funciones`, migración 0093). De aquí salen los «Pronto» de
 * los planes, el manual y la ayuda del tablero. Si la lectura falla, todo queda en «Pronto»: nunca se promete de más.
 */
const hay = (...v: string[]) => v.filter((x) => !process.env[x]?.trim());

export interface Requisito { nombre: string; faltan: () => string[]; lista: () => boolean; afuera: string; prueba: string }
export const REQUISITOS: Record<FuncionId, Requisito> = {
  cobro_mp: {
    nombre: "Cobro con QR de Mercado Pago", lista: mpNegocioConfigurado,
    faltan: () => hay("ASISTENTE_MP_COBROS", "MERCADOPAGO_CLIENT_ID", "MERCADOPAGO_CLIENT_SECRET"),
    afuera: "App de Mercado Pago con OAuth y la dirección de regreso registrada.",
    prueba: "Conecta una cuenta en «Tus cuentas», cobra $1 en la Caja y mira que la venta entre sola.",
  },
  factura: {
    nombre: "Facturas automáticas", lista: facturasDisponibles, faltan: () => hay("ASISTENTE_FACTURAS"),
    afuera: "Nada de tu lado: cada negocio usa su propia cuenta de Facturama.",
    prueba: "Conecta una cuenta de prueba de Facturama en «Tus cuentas» y pide la factura de una venta desde su enlace.",
  },
  wa_propio: {
    nombre: "Tu propio WhatsApp con llamadas", lista: whatsappPropioListo,
    faltan: () => hay("ASISTENTE_WA_PROPIO", "NEXT_PUBLIC_META_APP_ID", "NEXT_PUBLIC_META_ES_CONFIG_ID").concat(process.env.META_APP_SECRET || process.env.WHATSAPP_APP_SECRET ? [] : ["META_APP_SECRET"]),
    afuera: "Meta: acceso avanzado a WhatsApp en la revisión de la app.",
    prueba: "Conecta un número que no sea el 1602, escríbele desde otro teléfono y responde desde la bandeja.",
  },
  redes: {
    nombre: "Facebook, Instagram y Threads", lista: () => redConfigurada("meta"),
    faltan: () => hay("ASISTENTE_REDES", "META_REDES_CONFIG_ID"),
    afuera: "Meta: permisos de páginas e Instagram en la revisión de la app. Threads lleva su propia app.",
    prueba: "Conecta tu página y programa una publicación para «Ahora».",
  },
  telefono: {
    nombre: "Llamadas por teléfono", lista: () => process.env.ASISTENTE_TELEFONO === "true", faltan: () => hay("ASISTENTE_TELEFONO"),
    afuera: "Nada de tu lado: cada negocio usa su propia cuenta de Twilio.",
    prueba: "Conecta una cuenta de Twilio en «Tus cuentas» y llama a un cliente desde su ficha.",
  },
  anuncios_crear: {
    nombre: "Lanzar anuncios desde WhatsApp", lista: anunciosConfigurado, faltan: () => hay("ASISTENTE_ANUNCIOS_CREAR", "META_ANUNCIOS_CONFIG_ID"),
    afuera: "Meta: permiso ads_management en la revisión de la app.",
    prueba: "Conecta tu cuenta publicitaria, prepara un anuncio de $50 por 1 día, enciéndelo y páusalo.",
  },
  redes_mas: {
    nombre: "YouTube, TikTok, X, LinkedIn y Pinterest", lista: () => (["google", "tiktok", "x", "linkedin", "pinterest"] as const).every(redConfigurada),
    faltan: () => (["google", "tiktok", "x", "linkedin", "pinterest"] as const).filter((p) => !redConfigurada(p)).map((p) => `${p} en ASISTENTE_REDES y sus llaves`),
    afuera: "Una app aprobada en cada red. Se pueden encender de una en una; «Pronto» se quita cuando estén todas.",
    prueba: "Conecta cada red y publica un video corto.",
  },
  clientes_anuncio: {
    nombre: "Clientes por anuncio", lista: whatsappPropioListo, faltan: () => (whatsappPropioListo() ? [] : ["Primero «Tu propio WhatsApp»"]),
    afuera: "Lo mismo que «Tu propio WhatsApp»: el anuncio se reconoce cuando la persona escribe a tu número.",
    prueba: "Escribe desde un anuncio de clic a WhatsApp y mira la tabla «Clientes por anuncio» en Anuncios.",
  },
  voz_sitio: {
    nombre: "Asistente de voz en su sitio", lista: () => process.env.ASISTENTE_VOZ_SITIO === "true" && !!process.env.OPENAI_API_KEY, faltan: () => hay("ASISTENTE_VOZ_SITIO", "OPENAI_API_KEY"),
    afuera: "OpenAI: revisa el límite mensual del proyecto; los minutos los paga Nasus.",
    prueba: "Enciéndelo en «Tus cuentas», abre el enlace y hazle una pregunta.",
  },
};

const db = () => createServiceClient();

/** Marcas del equipo. Vacío si no hay base o falla. */
export async function marcasFunciones(): Promise<Partial<Record<FuncionId, string>>> {
  const c = db();
  if (!c) return {};
  const { data, error } = await c.from("asistente_funciones").select("id,probada_at");
  if (error) { console.error("[asistente/funciones] lectura"); return {}; }
  return Object.fromEntries((data ?? []).map((r) => [r.id as string, r.probada_at as string]));
}

export async function funcionesListas(): Promise<Set<FuncionId>> {
  const marcas = await marcasFunciones().catch(() => ({} as Partial<Record<FuncionId, string>>));
  return new Set(FUNCIONES.filter((f) => marcas[f] && REQUISITOS[f].lista()));
}

/** Marcar o desmarcar como probada. Sin sus llaves no se puede marcar. */
export async function marcarFuncion(id: FuncionId, probada: boolean): Promise<{ ok: true } | { ok: false; codigo: string }> {
  const c = db();
  if (!c) return { ok: false, codigo: "sin_base" };
  if (probada && !REQUISITOS[id].lista()) return { ok: false, codigo: "faltan_llaves" };
  const r = probada ? await c.from("asistente_funciones").upsert({ id, probada_at: new Date().toISOString() }) : await c.from("asistente_funciones").delete().eq("id", id);
  return r.error ? { ok: false, codigo: "guardar" } : { ok: true };
}
