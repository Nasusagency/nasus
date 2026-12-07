/** App instalable (PWA) del tablero de Nasus Assistant. Puro: sin datos del negocio más allá del nombre. */

export const COLOR_APP = "#050508";

/** Nombre corto bajo el ícono: el del negocio si cabe, si no «Nasus». */
export function nombreCorto(nombre: string): string {
  const limpio = nombre.replace(/\s+/g, " ").trim();
  return limpio && limpio.length <= 12 ? limpio : "Nasus";
}

export function manifiestoTablero(token: string, nombre: string) {
  const base = `/asistente/${token}`;
  const negocio = nombre.replace(/\s+/g, " ").trim().slice(0, 40) || "Tu negocio";
  return {
    id: base,
    name: `${negocio} · Nasus Assistant`,
    short_name: nombreCorto(negocio),
    description: "Tu inventario, cobros y clientes. Lo registras por WhatsApp y aquí lo ves.",
    lang: "es-MX",
    start_url: base,
    scope: base,
    display: "standalone",
    orientation: "portrait",
    background_color: COLOR_APP,
    theme_color: COLOR_APP,
    icons: [
      { src: "/asistente/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/asistente/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/asistente/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
