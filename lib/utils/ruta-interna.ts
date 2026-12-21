/** Destino después de iniciar sesión: solo rutas de este sitio (un `next` externo serviría para phishing). */
export function rutaInterna(next: string | null | undefined, porOmision = "/validador"): string {
  if (!next || !next.startsWith("/") || /[\\\u0000-\u001f]/.test(next)) return porOmision;
  try {
    const u = new URL(next, "https://interno.invalid");
    return u.origin === "https://interno.invalid" && !u.pathname.startsWith("//") ? u.pathname + u.search + u.hash : porOmision;
  } catch { return porOmision; }
}
