import type { Metadata } from "next";
import Experiencia from "./Experiencia";

export const metadata: Metadata = {
  title: "Nasus Assistant · Lo que entra, lo que sale y quién te debe",
  description: "Escríbele a tu asistente lo que entra y lo que sale. Lo anota, te dice cuánto queda y quién te debe. Prueba gratis 5 días.",
  robots: { index: false, follow: false },
};

export default function Asistente() {
  return <Experiencia />;
}
