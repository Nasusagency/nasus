import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Eliminación de datos", alternates: { canonical: "/privacidad#eliminar-datos" } };

/** URL pública de instrucciones de eliminación de datos (la que pide Meta en la configuración de la app). */
export default function EliminarDatos() {
  redirect("/privacidad#eliminar-datos");
}
