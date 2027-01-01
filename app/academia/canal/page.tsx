import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ACADEMY } from "@/lib/academia/niveles";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import Juego from "./Juego";

export const metadata: Metadata = { title: `El canal · ${ACADEMY}`, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Mientras se prueba, solo con sesión de admin: para los demás no existe. */
export default async function Page() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token || !(await verifyAdminToken(token))) notFound();
  return <Juego />;
}
