import type { Metadata } from "next";
import Experiencia from "./Experiencia";
import { metodosPago, precioMensual } from "@/lib/asistente/suscripcion";
import { PRECIO_BASICA_DEFAULT, precioBasicaHoy } from "@/lib/asistente/planes";

export const metadata: Metadata = {
  title: "Nasus Assistant · Lo que entra, lo que sale y quién te debe",
  description: "Escríbele a tu asistente lo que entra y lo que sale. Lo anota, te dice cuánto queda y quién te debe. Prueba gratis 5 días.",
  alternates: { canonical: "/asistente" },
};

export default async function Asistente({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  // Llega de un anuncio (Meta, Google o con UTM de pago): sin animación de entrada.
  const deAnuncio = ["fbclid", "gclid", "gbraid", "wbraid", "utm_source"].some((k) => typeof q[k] === "string" && q[k] !== "");
  return <Experiencia metodos={{ basica: metodosPago("basica"), pro: metodosPago("pro"), promax: metodosPago("promax") }} precioBasica={precioBasicaHoy(precioMensual() ?? PRECIO_BASICA_DEFAULT)} tarjetaOk={q.tarjeta === "ok"} deAnuncio={deAnuncio} />;
}
