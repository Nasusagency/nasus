import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { cleanAdAccountId, META_GRAPH_VERSION } from "@/lib/meta-ads/core";
import * as store from "./store";
import { canonicoNumero, normalizar } from "./core";
import { moduloActivo } from "./modulos";
import type { MensajeCliente } from "./whatsapp-propio";
import type { Origen } from "./anuncios-clientes";

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

/**
 * Campaña a la que pertenece un anuncio, con el permiso de solo lectura de Nasus. Solo se acepta si el anuncio es de la
 * cuenta de ese mismo negocio: nunca se muestra el nombre de una campaña de otro cliente.
 */
async function campanaDe(anuncioId: string, cuenta: string | null): Promise<{ id: string; nombre: string } | null> {
  const token = process.env.META_ADS_ACCESS_TOKEN;
  if (!token || !cuenta) return null;
  const r = await fetch(`https://graph.facebook.com/${META_GRAPH_VERSION}/${anuncioId}?fields=account_id,campaign{id,name}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000), cache: "no-store" }).catch(() => null);
  const j = r?.ok ? await r.json().catch(() => null) as { account_id?: string; campaign?: { id?: string; name?: string } } | null : null;
  if (!j?.campaign?.id || !/^\d{5,30}$/.test(j.campaign.id) || cleanAdAccountId(j.account_id) !== cleanAdAccountId(cuenta)) return null;
  return { id: j.campaign.id, nombre: (j.campaign.name ?? "Campaña").slice(0, 200) };
}

/** Guarda de qué anuncio llegó un cliente. Nunca lanza ni frena la respuesta. */
export async function anotarOrigen(espacioId: string, m: MensajeCliente): Promise<void> {
  if (!m.anuncio) return;
  try {
    const { data: e } = await db().from("asistente_espacios").select("plan,modulos,meta_ad_account_id").eq("id", espacioId).maybeSingle();
    if (!e || !moduloActivo(e.plan, e.modulos, "anuncios")) return;
    const { data: fila, error } = await db().from("asistente_wa_origenes").upsert(
      { espacio_id: espacioId, contacto: m.from, nombre: m.nombre, anuncio_id: m.anuncio.id, titulo: m.anuncio.titulo },
      { onConflict: "espacio_id,contacto,anuncio_id", ignoreDuplicates: true }).select("id");
    if (error || !fila?.length) return;
    const c = await campanaDe(m.anuncio.id, e.meta_ad_account_id as string | null);
    if (c) await db().from("asistente_wa_origenes").update({ campana_id: c.id, campana: c.nombre }).eq("id", fila[0].id);
  } catch { console.error("[asistente/anuncios] origen"); }
}

export async function listarOrigenes(espacioId: string, desdeIso: string): Promise<Origen[]> {
  const { data, error } = await leerTodo<Origen>((a, b) => db().from("asistente_wa_origenes").select("id,contacto,nombre,anuncio_id,titulo,campana_id,campana,created_at").eq("espacio_id", espacioId).gte("created_at", desdeIso).order("created_at").order("id").range(a, b));
  if (error) throw new Error("asistente_origenes_lectura");
  return data;
}

/** «Es Doña Lupe»: guarda el teléfono de quien escribió en su ficha para ligar sus compras. */
export async function ligarOrigen(espacioId: string, id: string, nombreCrudo: unknown): Promise<"ok" | "nombre" | "no_encontrado" | "otro_telefono"> {
  const nombre = typeof nombreCrudo === "string" ? nombreCrudo.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) : "";
  if (!normalizar(nombre)) return "nombre";
  if (!/^[0-9a-f-]{36}$/.test(id)) return "no_encontrado";
  const { data } = await db().from("asistente_wa_origenes").select("contacto").eq("espacio_id", espacioId).eq("id", id).maybeSingle();
  const telefono = data ? canonicoNumero(data.contacto as string) || (data.contacto as string) : "";
  if (!telefono) return "no_encontrado";
  const previo = (await store.listarContactos(espacioId)).find((c) => c.clave === normalizar(nombre).slice(0, 80));
  if (previo?.telefono && canonicoNumero(previo.telefono) !== canonicoNumero(telefono)) return "otro_telefono";
  await store.guardarContacto(espacioId, previo?.nombre ?? nombre, { telefono, ...(previo ? {} : { tipo: "cliente" as const }) });
  return "ok";
}
