import "server-only";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import { identificar, type Identidad } from "./sesion";

/** Quién hace la petición a una API del tablero: sesión, contraseña o soporte de Nasus (admin). null = nadie. */
export async function accesoApi(token: string, espacio: { id: string; tablero_clave_hash?: string | null }): Promise<Identidad | null> {
  const jar = await cookies();
  const id = await identificar(token, espacio, jar).catch(() => null);
  if (id) return id;
  const admin = jar.get(ADMIN_COOKIE)?.value;
  return admin && await verifyAdminToken(admin).catch(() => false) ? { via: "soporte", rol: "dueno", miembroId: null, nombre: "Soporte Nasus" } : null;
}
