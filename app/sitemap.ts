import type { MetadataRoute } from "next";
import { GUIA_NODES, guiaHref } from "@/lib/guia/routes";
import { PUBLICADA } from "@/lib/guia/investigacion";
import { seccionesActivas } from "@/lib/articulos/core";
import { listarArticulos } from "@/lib/articulos/store";
import { articulosParaSitemap } from "@/lib/asistente/articulos-store";

const BASE = "https://nasus.mx";
const UPDATED = "2026-11-23";
/** Último cambio de fondo de las páginas principales: Google ignora las fechas que no son ciertas. */
const PRINCIPALES = "2026-12-29";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Artículos de negocios (Nasus Assistant · Pro Max). Si la base falla, el sitemap sale sin ellos.
  const clientes = await articulosParaSitemap().catch(() => []);
  return [
    { url: `${BASE}/`, lastModified: PRINCIPALES, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/asistente`, lastModified: PRINCIPALES, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE}/asistente/simulador`, lastModified: "2026-12-23", changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE}/asistente/planes`, lastModified: PRINCIPALES, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/crm-para-whatsapp`, lastModified: PRINCIPALES, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/en`, lastModified: "2026-12-21", changeFrequency: "monthly", priority: 0.7, alternates: { languages: { en: `${BASE}/en`, es: `${BASE}/asistente/planes` } } },
    { url: `${BASE}/asistente/manual`, lastModified: PRINCIPALES, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE}/validador`, lastModified: UPDATED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/facturas`, lastModified: UPDATED, changeFrequency: "monthly", priority: 0.8 },
    ...(PUBLICADA ? [
      { url: `${BASE}/investigacion`, lastModified: UPDATED, changeFrequency: "monthly" as const, priority: 0.5 },
      { url: `${BASE}/investigacion/laberinto-de-nasus`, lastModified: UPDATED, changeFrequency: "weekly" as const, priority: 0.6 },
    ] : []),
    ...(listarArticulos().length ? [
      { url: `${BASE}/articulos`, lastModified: listarArticulos()[0].fecha, changeFrequency: "weekly" as const, priority: 0.6 },
      ...listarArticulos().map((a) => ({ url: `${BASE}/articulos/${a.slug}`, lastModified: a.actualizado || a.fecha, changeFrequency: "monthly" as const, priority: 0.5 })),
      ...seccionesActivas(listarArticulos()).map((s) => ({ url: `${BASE}/articulos/tema/${s.id}`, changeFrequency: "weekly" as const, priority: 0.4 })),
    ] : []),
    ...clientes.map((a) => ({ url: `${BASE}/n/${a.negocio}/${a.slug}`, lastModified: a.fecha || UPDATED, changeFrequency: "monthly" as const, priority: 0.4 })),
    ...GUIA_NODES.map((n) => ({
      url: `${BASE}${guiaHref(n.slug)}`,
      lastModified: UPDATED,
      changeFrequency: "monthly" as const,
      priority: n.slug === "" ? 0.7 : n.parent === "" ? 0.6 : 0.5,
    })),
  ];
}
