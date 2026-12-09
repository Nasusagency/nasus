import "server-only";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import type { ReactElement } from "react";
import * as store from "@/lib/asistente/store";
import { accesoTablero, cookieTablero } from "@/lib/asistente/clave";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";

export type Abierto = { token: string; espacio: store.Espacio; soporte: boolean };

/**
 * Acceso al tablero: el enlace secreto (64 hex) y, si el dueño puso CONTRASEÑA, la cookie firmada.
 * Sin acceso devuelve el candado; la página lo regresa tal cual. Una sesión de admin de Nasus entra
 * sin contraseña (soporte desde /admin/asistente) y lo ve marcado como «vista de soporte».
 */
export async function abrirTablero(params: Promise<{ token: string }>, searchParams?: Promise<{ e?: string }>): Promise<Abierto | { candado: ReactElement }> {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) notFound();
  const espacio = await store.getEspacioPorToken(token);
  if (!espacio) notFound();
  const jar = await cookies();
  if (!accesoTablero(token, espacio.tablero_clave_hash, jar.get(cookieTablero(token))?.value)) {
    const admin = jar.get(ADMIN_COOKIE)?.value;
    if (admin && await verifyAdminToken(admin).catch(() => false)) return { token, espacio, soporte: true };
    const e = searchParams ? (await searchParams).e : undefined;
    return { candado: <Candado token={token} nombre={espacio.nombre} error={e === "1" ? "Contraseña incorrecta." : e === "limite" ? "Demasiados intentos. Espera 15 minutos." : e === "config" ? "No pudimos validar el acceso. Escríbenos." : null} /> };
  }
  return { token, espacio, soporte: false };
}

function Candado({ token, nombre, error }: { token: string; nombre: string; error: string | null }) {
  return <main className="flex min-h-screen items-center justify-center bg-[#050508] px-4 text-[#f6f3ec]">
    <form method="post" action={`/api/asistente/${token}/acceso`} className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 p-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-[#c4a882]">Nasus Assistant</p>
        <h1 className="mt-1 text-xl font-bold">{nombre}</h1>
        <p className="mt-2 text-sm text-zinc-400">Este tablero tiene contraseña. En este dispositivo solo la pones una vez.</p>
      </div>
      <input name="clave" type="password" required autoFocus autoComplete="current-password" maxLength={128} aria-label="Contraseña" placeholder="Contraseña"
        className="w-full rounded-lg border border-white/20 bg-transparent px-3 py-3 text-base focus:border-[#00f2ff] focus:outline-none" />
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      <button className="w-full rounded-lg bg-[#c4a882] px-4 py-3 font-semibold text-black">Entrar</button>
      <p className="text-xs text-zinc-500">¿La olvidaste? El dueño puede cambiarla por WhatsApp escribiendo CONTRASEÑA y la nueva clave.</p>
    </form>
  </main>;
}
