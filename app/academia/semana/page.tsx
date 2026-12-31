import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ACADEMY } from "@/lib/academia/niveles";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import Guia from "./Guia";

export const metadata: Metadata = { title: `Partidas · ${ACADEMY}`, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token || !(await verifyAdminToken(token))) notFound();
  return <Guia />;
}
