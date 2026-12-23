import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { fichasFicticias, mensajeDe, OFERTAS, PERSONAS_REVISION, type Corrido } from "./revision";
import { codigoNuevo } from "./core";
import { simular } from "./motor";
import { simularClientes } from "@/lib/asistente/opinion-store";

/** Corre una oferta conocida y guarda lo que salió (`simulaciones`, origen «revision»). Solo la llama el panel de admin. */
export async function correrOferta(id: string): Promise<Corrido | { error: "oferta" | "ia" | "base" }> {
  const o = OFERTAS.find((x) => x.id === id);
  if (!o) return { error: "oferta" };
  const r = o.clientes
    ? await simularClientes({ espacio: { id: "revision", nombre: "Chocolatería de prueba", sector: "chocolates artesanales" }, fichas: fichasFicticias(), mensaje: mensajeDe(o.entrada), emitir: () => {} })
    : await simular({ entrada: o.entrada, n: PERSONAS_REVISION, semilla: "revision", feature: "simulador_revision" });
  if (!r.ok) {
    // «No es un producto válido» también es una respuesta correcta para una estafa: nadie la compra.
    if (r.error !== "no_valida") return { error: "ia" };
    return guardar(id, { rechazada: true }, { total: PERSONAS_REVISION, compra: 0 });
  }
  const c = r.resultado.conteos;
  return guardar(id, r.resultado, "ignora" in c ? { total: (r.resultado as { clientes: number }).clientes, compra: c.compra, tal_vez: c.pregunta, no: c.ignora + c.no } : c as Corrido["conteos"]);
}

async function guardar(id: string, resultado: object, conteos: Corrido["conteos"]): Promise<Corrido | { error: "base" }> {
  const { error } = await createServiceClient()!.from("simulaciones").insert({ codigo: codigoNuevo(crypto.getRandomValues(new Uint8Array(8))), origen: "revision", entrada: { revision: id }, resultado: { ...resultado, revision: conteos } });
  if (error) { console.error("[simulador/revision]", error.code); return { error: "base" }; }
  return { id, conteos };
}

/** Lo último que salió con cada oferta. */
export async function ultimaRevision(): Promise<{ corridos: Corrido[]; cuando: string | null }> {
  const { data, error } = await createServiceClient()!.from("simulaciones").select("entrada,resultado->revision,created_at").eq("origen", "revision").order("created_at", { ascending: false }).limit(60);
  if (error) return { corridos: [], cuando: null };
  const m = new Map<string, Corrido>();
  for (const f of data as unknown as Array<{ entrada: { revision?: string }; revision: Corrido["conteos"] | null }>) { const id = f.entrada.revision; if (id && f.revision && !m.has(id)) m.set(id, { id, conteos: f.revision }); }
  return { corridos: [...m.values()], cuando: (data[0]?.created_at as string | undefined) ?? null };
}
