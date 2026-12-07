import type { Metadata } from "next";
import Experiencia from "./Experiencia";
import { precioMensual, tarjetaDisponible } from "@/lib/asistente/suscripcion";

export const metadata: Metadata = {
  title: "Nasus Assistant · Lo que entra, lo que sale y quién te debe",
  description: "Escríbele a tu asistente lo que entra y lo que sale. Lo anota, te dice cuánto queda y quién te debe. Prueba gratis 5 días.",
  robots: { index: false, follow: false },
};

export default async function Asistente({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  return <Experiencia conTarjeta={tarjetaDisponible()} precio={precioMensual()} tarjetaOk={q.tarjeta === "ok"} />;
}
