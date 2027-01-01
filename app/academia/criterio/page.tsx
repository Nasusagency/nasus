import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { CRITERIO } from "@/lib/academia/niveles";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import { CASOS } from "@/lib/criterio/casos";
import Sesiones from "./Sesiones";

export const metadata: Metadata = { title: CRITERIO, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Crear sesiones y ver las que hay: solo con sesión de admin. Del caso solo baja la portada. */
export default async function Page() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token || !(await verifyAdminToken(token))) notFound();
  return <Sesiones casos={CASOS.map((c) => ({ id: c.id, titulo: c.titulo, linea: c.linea, dibujo: c.dibujo, real: c.origen.tipo === "real", minutos: Object.values(c.guion).reduce((n, g) => n + g.minutos, 0) }))} />;
}
