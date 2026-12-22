import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyAdminToken, ADMIN_COOKIE } from "@/lib/admin/auth";
import { Suspense } from "react";
import Carga from "./_ui/Carga";
import AdminNav from "./AdminNav";
import { LlamadasEntrantes } from "./_llamadas/Llamadas";

export default async function AdminShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE)?.value;
  if (!token || !(await verifyAdminToken(token))) {
    redirect("/admin/login");
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <Suspense><Carga /></Suspense>
      <AdminNav />
      <main className="flex-1 min-w-0 overflow-x-hidden">{children}</main>
      <LlamadasEntrantes />
    </div>
  );
}
