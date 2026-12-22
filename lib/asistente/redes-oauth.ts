import "server-only";
/**
 * OAuth de cada red (servidor). Cada proveedor: ¿está configurado?, URL para pedir permiso y canje del
 * código por las cuentas del negocio con su token. Los tokens salen de aquí directo a Vault; nunca a consola.
 * Errores: solo códigos («<proveedor>_<paso>»).
 */
import { desafioPkce } from "./redes-estado";
import { expiraEn, limpiarCuentaId, limpiarNombre, type CuentaConectada, type ProveedorId, type RedId, type TokenRed } from "./redes";

const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
/** URL fija que se registra en cada app: https://nasus.mx/api/asistente/redes/callback/<proveedor>. */
export const redirectUri = (p: ProveedorId) => `${sitio()}/api/asistente/redes/callback/${p}`;
const GRAPH = () => `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}`;

type Cred = { id: string; secret: string };
const env = (...nombres: string[]) => nombres.map((n) => process.env[n]).find((v) => !!v) || "";

function credenciales(p: ProveedorId): Cred | null {
  const par: Record<ProveedorId, [string[], string[]]> = {
    meta: [["META_REDES_APP_ID", "META_APP_ID", "NEXT_PUBLIC_META_APP_ID"], ["META_REDES_APP_SECRET", "META_APP_SECRET", "WHATSAPP_APP_SECRET"]],
    threads: [["THREADS_APP_ID"], ["THREADS_APP_SECRET"]],
    google: [["GOOGLE_REDES_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_ID"], ["GOOGLE_REDES_CLIENT_SECRET", "GOOGLE_OAUTH_CLIENT_SECRET"]],
    tiktok: [["TIKTOK_CLIENT_KEY"], ["TIKTOK_CLIENT_SECRET"]],
    x: [["X_CLIENT_ID"], ["X_CLIENT_SECRET"]],
    linkedin: [["LINKEDIN_CLIENT_ID"], ["LINKEDIN_CLIENT_SECRET"]],
    pinterest: [["PINTEREST_APP_ID"], ["PINTEREST_APP_SECRET"]],
  };
  const [ids, secrets] = par[p];
  const id = env(...ids), secret = env(...secrets);
  return id && secret ? { id, secret } : null;
}

/**
 * ¿Se puede conectar ya? Además de las llaves, cada red se enciende a propósito con `ASISTENTE_REDES`
 * (lista separada por comas, p. ej. «meta,google»): las apps necesitan revisión de cada red antes de
 * que cualquier negocio pueda entrar, y Meta y Google reutilizan llaves que ya existen para otras cosas.
 */
export function configurado(p: ProveedorId): boolean {
  const activas = (process.env.ASISTENTE_REDES || "").split(",").map((s) => s.trim().toLowerCase());
  // Meta exige una configuración de Facebook Login for Business: la persona elige qué páginas comparte, así
  // no se guardan tokens de páginas de otros negocios que también administre.
  if (p === "meta" && !process.env.META_REDES_CONFIG_ID) return false;
  return activas.includes(p) && !!credenciales(p);
}

const qs = (o: Record<string, string>) => new URLSearchParams(o).toString();

export function urlAutorizar(p: ProveedorId, state: string, verificador: string): string {
  const c = credenciales(p);
  if (!c) throw new Error(`${p}_sin_llaves`);
  const redirect_uri = redirectUri(p);
  const pkce = { code_challenge: desafioPkce(verificador), code_challenge_method: "S256" };
  switch (p) {
    case "meta": {
      const config = process.env.META_REDES_CONFIG_ID;
      if (!config) throw new Error("meta_sin_config");
      return `https://www.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}/dialog/oauth?${qs({ client_id: c.id, redirect_uri, state, response_type: "code", config_id: config })}`;
    }
    case "threads":
      return `https://threads.net/oauth/authorize?${qs({ client_id: c.id, redirect_uri, state, response_type: "code", scope: "threads_basic,threads_content_publish" })}`;
    case "google":
      return `https://accounts.google.com/o/oauth2/v2/auth?${qs({ client_id: c.id, redirect_uri, state, response_type: "code", access_type: "offline", prompt: "consent", scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly", ...pkce })}`;
    case "tiktok":
      return `https://www.tiktok.com/v2/auth/authorize/?${qs({ client_key: c.id, redirect_uri, state, response_type: "code", scope: "user.info.basic,video.upload" })}`;
    case "x":
      return `https://x.com/i/oauth2/authorize?${qs({ client_id: c.id, redirect_uri, state, response_type: "code", scope: "tweet.read tweet.write users.read media.write offline.access", ...pkce })}`;
    case "linkedin":
      return `https://www.linkedin.com/oauth/v2/authorization?${qs({ client_id: c.id, redirect_uri, state, response_type: "code", scope: "openid profile w_member_social" })}`;
    case "pinterest":
      return `https://www.pinterest.com/oauth/?${qs({ client_id: c.id, redirect_uri, state, response_type: "code", scope: "boards:read,pins:read,pins:write,user_accounts:read" })}`;
  }
}

async function json(r: Response | null, codigo: string): Promise<Record<string, unknown>> {
  if (!r || !r.ok) throw new Error(codigo);
  return await r.json().catch(() => { throw new Error(codigo); }) as Record<string, unknown>;
}
const pedir = (url: string, init?: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(15_000), cache: "no-store" }).catch(() => null);
const form = (o: Record<string, string>, basic?: Cred): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded", ...(basic ? { authorization: `Basic ${Buffer.from(`${basic.id}:${basic.secret}`).toString("base64")}` } : {}) },
  body: qs(o),
});
const bearer = (t: string): RequestInit => ({ headers: { authorization: `Bearer ${t}` } });
const str = (v: unknown) => typeof v === "string" ? v : typeof v === "number" ? String(v) : null;

/** Canjea el código por las cuentas conectadas. Puede devolver [] (p. ej. Meta sin páginas). */
export async function canjear(p: ProveedorId, code: string, verificador: string): Promise<CuentaConectada[]> {
  const c = credenciales(p);
  if (!c) throw new Error(`${p}_sin_llaves`);
  const redirect_uri = redirectUri(p);
  switch (p) {
    case "meta": {
      const t = await json(await pedir(`${GRAPH()}/oauth/access_token?${qs({ client_id: c.id, client_secret: c.secret, redirect_uri, code })}`), "meta_token");
      // Token de usuario de larga duración → los tokens de página que se obtienen con él no vencen.
      const largo = await json(await pedir(`${GRAPH()}/oauth/access_token?${qs({ grant_type: "fb_exchange_token", client_id: c.id, client_secret: c.secret, fb_exchange_token: String(t.access_token ?? "") })}`), "meta_token_largo");
      const paginas = await json(await pedir(`${GRAPH()}/me/accounts?${qs({ fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100" })}`, bearer(String(largo.access_token ?? ""))), "meta_paginas");
      const out: CuentaConectada[] = [];
      for (const pg of (paginas.data as Record<string, unknown>[] | undefined) ?? []) {
        const id = limpiarCuentaId(str(pg.id)), token = str(pg.access_token);
        if (!id || !token) continue;
        out.push({ red: "facebook", cuentaId: id, nombre: limpiarNombre(pg.name), token: { access: token } });
        const ig = pg.instagram_business_account as Record<string, unknown> | undefined;
        const igId = limpiarCuentaId(str(ig?.id));
        // Instagram publica con el token de la página a la que está ligada.
        if (igId) out.push({ red: "instagram", cuentaId: igId, nombre: limpiarNombre(ig?.username ? `@${ig.username}` : null), token: { access: token, extra: { pagina: id } } });
      }
      return out;
    }
    case "threads": {
      const t = await json(await pedir("https://graph.threads.net/oauth/access_token", form({ client_id: c.id, client_secret: c.secret, grant_type: "authorization_code", redirect_uri, code })), "threads_token");
      const largo = await json(await pedir(`https://graph.threads.net/access_token?${qs({ grant_type: "th_exchange_token", client_secret: c.secret, access_token: String(t.access_token ?? "") })}`), "threads_token_largo");
      const access = String(largo.access_token ?? "");
      const yo = await json(await pedir(`https://graph.threads.net/v1.0/me?${qs({ fields: "id,username" })}`, bearer(access)), "threads_perfil");
      const id = limpiarCuentaId(str(yo.id));
      return id ? [{ red: "threads", cuentaId: id, nombre: limpiarNombre(yo.username ? `@${yo.username}` : null), token: { access, expira: expiraEn(largo.expires_in) } }] : [];
    }
    case "google": {
      const t = await json(await pedir("https://oauth2.googleapis.com/token", form({ client_id: c.id, client_secret: c.secret, grant_type: "authorization_code", redirect_uri, code, code_verifier: verificador })), "google_token");
      const access = String(t.access_token ?? "");
      const canales = await json(await pedir(`https://www.googleapis.com/youtube/v3/channels?${qs({ part: "snippet", mine: "true" })}`, bearer(access)), "youtube_canal");
      const ch = ((canales.items as Record<string, unknown>[] | undefined) ?? [])[0];
      const id = limpiarCuentaId(str(ch?.id));
      const nombre = limpiarNombre((ch?.snippet as Record<string, unknown> | undefined)?.title);
      // Sin refresh token no se puede publicar después: se trata como fallo.
      if (!id || !str(t.refresh_token)) return [];
      return [{ red: "youtube", cuentaId: id, nombre, token: { access, refresh: str(t.refresh_token), expira: expiraEn(t.expires_in) } }];
    }
    case "tiktok": {
      const t = await json(await pedir("https://open.tiktokapis.com/v2/oauth/token/", form({ client_key: c.id, client_secret: c.secret, grant_type: "authorization_code", redirect_uri, code })), "tiktok_token");
      const access = String(t.access_token ?? "");
      const yo = await json(await pedir(`https://open.tiktokapis.com/v2/user/info/?${qs({ fields: "open_id,display_name" })}`, bearer(access)), "tiktok_perfil");
      const u = (yo.data as Record<string, unknown> | undefined)?.user as Record<string, unknown> | undefined;
      const id = limpiarCuentaId(str(t.open_id) ?? str(u?.open_id));
      return id ? [{ red: "tiktok", cuentaId: id, nombre: limpiarNombre(u?.display_name), token: { access, refresh: str(t.refresh_token), expira: expiraEn(t.expires_in) } }] : [];
    }
    case "x": {
      const t = await json(await pedir("https://api.x.com/2/oauth2/token", form({ client_id: c.id, grant_type: "authorization_code", redirect_uri, code, code_verifier: verificador }, c)), "x_token");
      const access = String(t.access_token ?? "");
      const yo = await json(await pedir("https://api.x.com/2/users/me", bearer(access)), "x_perfil");
      const u = yo.data as Record<string, unknown> | undefined;
      const id = limpiarCuentaId(str(u?.id));
      return id ? [{ red: "x", cuentaId: id, nombre: limpiarNombre(u?.username ? `@${u.username}` : null), token: { access, refresh: str(t.refresh_token), expira: expiraEn(t.expires_in) } }] : [];
    }
    case "linkedin": {
      const t = await json(await pedir("https://www.linkedin.com/oauth/v2/accessToken", form({ client_id: c.id, client_secret: c.secret, grant_type: "authorization_code", redirect_uri, code })), "linkedin_token");
      const access = String(t.access_token ?? "");
      const yo = await json(await pedir("https://api.linkedin.com/v2/userinfo", bearer(access)), "linkedin_perfil");
      const id = limpiarCuentaId(str(yo.sub));
      return id ? [{ red: "linkedin", cuentaId: id, nombre: limpiarNombre(yo.name), token: { access, refresh: str(t.refresh_token), expira: expiraEn(t.expires_in) } }] : [];
    }
    case "pinterest": {
      const t = await json(await pedir("https://api.pinterest.com/v5/oauth/token", form({ grant_type: "authorization_code", redirect_uri, code }, c)), "pinterest_token");
      const access = String(t.access_token ?? "");
      const yo = await json(await pedir("https://api.pinterest.com/v5/user_account", bearer(access)), "pinterest_perfil");
      const id = limpiarCuentaId(str(yo.id) ?? str(yo.username));
      return id ? [{ red: "pinterest", cuentaId: id, nombre: limpiarNombre(yo.username ? `@${yo.username}` : null), token: { access, refresh: str(t.refresh_token), expira: expiraEn(t.expires_in), caduca: expiraEn(t.refresh_token_expires_in) } }] : [];
    }
  }
}

const PROVEEDOR_DE: Partial<Record<RedId, ProveedorId>> = { youtube: "google", tiktok: "tiktok", x: "x", pinterest: "pinterest" };

/**
 * Cambia el permiso de renovación por un token nuevo. En X el de renovación solo sirve una vez: hay que guardar el que
 * regresa. `vencido` = la red ya no lo acepta y la persona debe volver a conectar; lanza si solo falló la red.
 */
export async function renovarAcceso(red: RedId, actual: TokenRed): Promise<TokenRed | "vencido"> {
  const p = PROVEEDOR_DE[red], c = p ? credenciales(p) : null;
  if (!p || !c || !actual.refresh) return "vencido";
  const base = { grant_type: "refresh_token", refresh_token: actual.refresh };
  const r = p === "google" ? await pedir("https://oauth2.googleapis.com/token", form({ ...base, client_id: c.id, client_secret: c.secret }))
    : p === "tiktok" ? await pedir("https://open.tiktokapis.com/v2/oauth/token/", form({ ...base, client_key: c.id, client_secret: c.secret }))
    : p === "x" ? await pedir("https://api.x.com/2/oauth2/token", form({ ...base, client_id: c.id }, c))
    : await pedir("https://api.pinterest.com/v5/oauth/token", form(base, c));
  if (!r || r.status >= 500 || r.status === 429) throw new Error(`${p}_renovar_red`);
  const t = await r.json().catch(() => ({})) as Record<string, unknown>;
  const access = str(t.access_token);
  if (!r.ok || !access) return "vencido";
  return { ...actual, access, refresh: str(t.refresh_token) ?? actual.refresh, expira: expiraEn(t.expires_in), caduca: expiraEn(t.refresh_token_expires_in) ?? actual.caduca ?? null };
}
