import { redirect } from "next/navigation";

/** Adquisición era una copia exacta del Dashboard (`/admin`): se unificó. Se deja la ruta para que los enlaces viejos sigan funcionando. */
export default function AcquisitionRedirect() {
  redirect("/admin");
}
