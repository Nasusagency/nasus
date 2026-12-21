import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { listarArticulos, obtenerArticulo } from "@/lib/articulos/store";
import { ALTO, ANCHO, LADO, portada } from "@/lib/articulos/portada";

/** Imagen que sale al compartir el artículo (WhatsApp, Facebook, X…): su portada con el título. Se genera al construir. */
export const alt = "Portada del artículo en el blog de Nasus";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamicParams = false;

export function generateStaticParams() {
  return listarArticulos().map((a) => ({ slug: a.slug }));
}

export default async function Imagen({ params }: { params: Promise<{ slug: string }> }) {
  const a = obtenerArticulo((await params).slug);
  if (!a) return new Response(null, { status: 404 });
  const letra = fs.readFileSync(path.join(process.cwd(), "assets/fonts/ChakraPetch-Bold.ttf"));
  const p = portada(a);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${ALTO}">${p.dibujo.map((c) => `<rect x="${c.x}" y="${c.y}" width="${LADO - 0.4}" height="${LADO - 0.4}" fill="${c.c}"/>`).join("")}</svg>`;
  const foto = a.imagen ? `data:image/jpeg;base64,${fs.readFileSync(path.join(process.cwd(), "public", a.imagen)).toString("base64")}` : null;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#050508", color: "#f6f3ec", fontFamily: "Chakra" }}>
      <div style={{ width: 640, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 56 }}>
        <div style={{ fontSize: 28, color: "#c4a882" }}>Blog de Nasus</div>
        <div style={{ fontSize: a.titulo.length > 60 ? 50 : 56, lineHeight: 1.12, display: "flex" }}>{a.titulo}</div>
        <div style={{ fontSize: 26, color: "#a1a1aa" }}>nasus.mx</div>
      </div>
      <div style={{ width: 560, height: 630, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: p.fondo, overflow: "hidden" }}>
        {foto
          // eslint-disable-next-line jsx-a11y/alt-text -- ImageResponse solo entiende <img>
          ? <img src={foto} width={1120} height={630} style={{ objectFit: "cover" }} />
          : p.versus
            ? <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ fontSize: 60, color: p.a }}>{p.versus.nombre}</div>
              <div style={{ fontSize: 230, lineHeight: 1, color: p.b }}>{p.versus.nuevo}</div>
              <div style={{ fontSize: 120, lineHeight: 1.1, color: p.a, opacity: 0.55 }}>{p.versus.anterior}</div>
            </div>
            // eslint-disable-next-line jsx-a11y/alt-text -- ídem
            : <img src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} width={1120} height={630} />}
      </div>
    </div>,
    { ...size, fonts: [{ name: "Chakra", data: letra, weight: 700, style: "normal" }] },
  );
}
