import { rss } from "@/lib/articulos/core";
import { listarArticulos } from "@/lib/articulos/store";

export const dynamic = "force-static";

export function GET() {
  return new Response(rss(listarArticulos()), { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
