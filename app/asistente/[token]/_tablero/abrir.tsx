import "server-only";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import type { ReactElement } from "react";
import * as store from "@/lib/asistente/store";
import { identificar, type Identidad } from "@/lib/asistente/sesion";
import { WA_ASISTENTE_NUMERO } from "@/lib/asistente/giro";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";

export type Abierto = { token: string; espacio: store.Espacio; identidad: Identidad; soporte: boolean };

/**
 * Acceso al tablero: sesión por persona (enlace de un solo uso por WhatsApp) o la CONTRASEÑA del dueño.
 * Sin acceso devuelve el candado; la página lo regresa tal cual. Una sesión de admin de Nasus entra como
 * «vista de soporte» con permisos de dueño (solo lectura en lo que exige sesión propia).
 */
export async function abrirTablero(params: Promise<{ token: string }>, searchParams?: Promise<{ e?: string }>): Promise<Abierto | { candado: ReactElement }> {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) notFound();
  const espacio = await store.getEspacioPorToken(token);
  if (!espacio) notFound();
  const jar = await cookies();
  const identidad = await identificar(token, espacio, jar).catch(() => null);
  if (identidad) return { token, espacio, identidad, soporte: false };
  const admin = jar.get(ADMIN_COOKIE)?.value;
  if (admin && await verifyAdminToken(admin).catch(() => false)) return { token, espacio, identidad: { via: "soporte", rol: "dueno", miembroId: null, nombre: "Soporte Nasus" }, soporte: true };
  const e = searchParams ? (await searchParams).e : undefined;
  const error = e === "1" ? "Contraseña incorrecta." : e === "limite" ? "Demasiados intentos. Espera 15 minutos." : e === "config" ? "No pudimos validar el acceso. Escríbenos."
    : e === "enlace" ? "Ese enlace ya se usó o venció. Pide otro escribiendo TABLERO a tu asistente." : null;
  return { candado: <Candado token={token} nombre={espacio.nombre} conClave={!!espacio.tablero_clave_hash} error={error} /> };
}

function Candado({ token, nombre, conClave, error }: { token: string; nombre: string; conClave: boolean; error: string | null }) {
  return <main className="flex min-h-screen items-center justify-center bg-[#050508] px-4 text-[#f6f3ec]">
    <div className="w-full max-w-sm space-y-5 rounded-2xl border border-white/10 p-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-[#c4a882]">Nasus Assistant</p>
        <h1 className="mt-1 text-xl font-bold">{nombre}</h1>
        <p className="mt-2 text-sm text-zinc-400">Para entrar, pídele el acceso a tu asistente: te manda un enlace que te deja dentro en este dispositivo.</p>
      </div>
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      <a href={`https://wa.me/${WA_ASISTENTE_NUMERO}?text=ENTRAR`} className="block rounded-lg bg-[#25D366] px-4 py-3 text-center font-semibold text-[#050508]">💬 Entrar con WhatsApp</a>
      <p className="text-xs text-zinc-500">Escríbele ENTRAR desde el número con el que usas tu asistente. Cada persona de tu equipo entra con el suyo.</p>
      {conClave && <form method="post" action={`/api/asistente/${token}/acceso`} className="space-y-3 border-t border-white/10 pt-4">
        <p className="text-xs text-zinc-400">O con la contraseña del tablero:</p>
        <input name="clave" type="password" required autoComplete="current-password" maxLength={128} aria-label="Contraseña" placeholder="Contraseña"
          className="w-full rounded-lg border border-white/20 bg-transparent px-3 py-3 text-base focus:border-[#00f2ff] focus:outline-none" />
        <button className="w-full rounded-lg border border-[#c4a882] px-4 py-3 font-semibold text-[#c4a882]">Entrar con contraseña</button>
      </form>}
    </div>
  </main>;
}
