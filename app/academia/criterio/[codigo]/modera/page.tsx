import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { esCodigo } from "@/lib/academia/llaves";
import { CRITERIO } from "@/lib/academia/niveles";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import Modera from "./Modera";

type Props = { params: Promise<{ codigo: string }> };
export const metadata: Metadata = { title: `Moderar · ${CRITERIO}`, robots: { index: false, follow: false }, referrer: "same-origin" };
export const dynamic = "force-dynamic";

/** Solo con sesión de admin. */
export default async function Page({ params }: Props) {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value, { codigo } = await params;
  if (!token || !(await verifyAdminToken(token)) || !esCodigo(codigo)) notFound();
  return <Modera codigo={codigo} />;
}
