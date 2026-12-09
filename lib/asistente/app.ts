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

// ── App de Android (TWA) ─────────────────────────────────────────────────────

/** Paquete de la app en Google Play. Cambiarlo obliga a publicar otra app. */
export const ANDROID_PAQUETE_DEFAULT = "mx.nasus.asistente";

/** Prefijos de token (16 hex) de las cookies de acceso al tablero que trae el navegador. */
export function prefijosDeCookies(nombres: string[]): string[] {
  const set = new Set<string>();
  for (const n of nombres) {
    const m = n.match(/^nasus_(?:sesion|tablero)_([0-9a-f]{16})$/);
    if (m) set.add(m[1]);
  }
  return [...set].slice(0, 10);
}

/** Huellas SHA-256 del certificado de firma («AA:BB:…», 32 bytes). Las inválidas se ignoran. */
export function huellasAndroid(raw: string | undefined): string[] {
  return (raw ?? "").split(/[\s,]+/).map((h) => h.trim().toUpperCase()).filter((h) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(h));
}

/** Digital Asset Links: autoriza a la app a abrir nasus.mx sin barra de dirección. Sin huella, lista vacía. */
export function assetLinks(paquete: string, huellas: string[]) {
  if (!huellas.length || !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(paquete)) return [];
  return [{
    relation: ["delegate_permission/common.handle_all_urls", "delegate_permission/common.get_login_creds"],
    target: { namespace: "android_app", package_name: paquete, sha256_cert_fingerprints: huellas },
  }];
}
