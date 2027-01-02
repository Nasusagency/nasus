import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { guiaSlugFromPath } from "@/lib/guia/routes";
import { AGENT_FILES, articuloSlugFromPath, clientIp, esPublicaIndice, logArticuloVisit, logVisit } from "@/lib/guia/log";
import { classifyVisitor } from "@/lib/guia/classify";

const PROTECTED = ["/fotos", "/validador", "/facturas"];
const ADMIN_COOKIE = "nasus_admin";

export async function middleware(request: NextRequest, event: NextFetchEvent) {
  const path = request.nextUrl.pathname;

  if (path === "/educacion/nix-academy" || path === "/educacion/criterio" || path.startsWith("/educacion-preview/")) {
    return NextResponse.next();
  }

  // ── Guía pública y archivos para agentes: se registra la visita y se sirve
  //    sin pasar por Supabase Auth (no la necesitan). Ver lib/guia/log.ts. ──
  const guiaSlug = guiaSlugFromPath(path);
  if (guiaSlug !== null || AGENT_FILES.has(path)) {
    const isPrefetch = request.headers.get("next-router-prefetch") || request.headers.get("purpose") === "prefetch";
    if (!isPrefetch) {
      event.waitUntil(logVisit({
        path,
        status: 200,
        origen: guiaSlug === null ? "archivo" : "guia",
        method: request.method,
        userAgent: request.headers.get("user-agent"),
        ip: clientIp(request.headers),
        ref: request.nextUrl.searchParams.get("ref"),
        referer: request.headers.get("referer"),
      }));
    }
    return NextResponse.next();
  }


  // ── Artículos: se cuenta cada lectura (personas, buscadores y agentes de IA). Sin la sesión de admin,
  //    para que las revisiones propias no inflen los números. Ver lib/guia/log.ts. ──
  const articuloSlug = articuloSlugFromPath(path);
  if (articuloSlug && request.method === "GET" && !request.cookies.get(ADMIN_COOKIE)) {
    const isPrefetch = request.headers.get("next-router-prefetch") || request.headers.get("purpose") === "prefetch";
    if (!isPrefetch) {
      event.waitUntil(logArticuloVisit({
        slug: articuloSlug,
        userAgent: request.headers.get("user-agent"),
        ip: clientIp(request.headers),
        referer: request.headers.get("referer"),
      }));
    }
  }

  // ── Inicio: solo se registra si lo visita un bot o agente (no personas). Es la
  //    puerta de entrada del estudio; la visita sigue su curso normal. ──
  if (path === "/") {
    const ua = request.headers.get("user-agent");
    const { tipo } = classifyVisitor(ua);
    const isPrefetch = request.headers.get("next-router-prefetch") || request.headers.get("purpose") === "prefetch";
    if (!isPrefetch && tipo !== "navegador" && tipo !== "desconocido") {
      event.waitUntil(logVisit({
        path,
        status: 200,
        origen: "guia",
        method: request.method,
        userAgent: ua,
        ip: clientIp(request.headers),
        ref: request.nextUrl.searchParams.get("ref"),
        referer: request.headers.get("referer"),
      }));
    }
  }

  // ── Índice de los asistentes: lecturas de robots identificados (buscadores y de IA) a las
  //    páginas públicas fuera de la guía. Nunca personas. Ver esPublicaIndice. ──
  if (request.method === "GET" && esPublicaIndice(path)) {
    const ua = request.headers.get("user-agent");
    const { tipo } = classifyVisitor(ua);
    if (tipo === "agente_ia" || tipo === "buscador") {
      event.waitUntil(logVisit({
        path,
        status: 200,
        origen: "indice",
        method: request.method,
        userAgent: ua,
        ip: clientIp(request.headers),
        ref: null,
        referer: request.headers.get("referer"),
      }));
    }
  }

  // ── Admin routes: presence check only (shell layout does full JWT verify) ──
  const isAdminPage =
    path.startsWith("/admin") && !path.startsWith("/admin/login");
  if (isAdminPage) {
    const token = request.cookies.get(ADMIN_COOKIE)?.value;
    if (!token) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      return NextResponse.redirect(url);
    }
  }
  // El panel tiene su propia sesión: no espera una consulta a Supabase Auth en cada clic.
  if (path.startsWith("/admin") || path.startsWith("/api/admin")) return NextResponse.next();

  // ── Supabase auth for user-facing protected routes ────────────────────────
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtected = PROTECTED.some((p) => path === p || path.startsWith(p + "/"));

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  if (user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/validador";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    // `api/whatsapp` queda fuera: Meta reintenta si el 200 tarda, y el
    // middleware añade una llamada a Supabase que el webhook no necesita.
    "/((?!_next/static|_next/image|api/whatsapp|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
