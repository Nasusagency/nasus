import type { Metadata } from "next";
import { headers } from "next/headers";
import { after } from "next/server";
import Experiencia from "./Experiencia";
import { metodosPago, precioMensual } from "@/lib/asistente/suscripcion";
import { confirmarRegresoStripe } from "@/lib/asistente/stripe";
import { esIdStripe } from "@/lib/asistente/stripe-core";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { plantillaActiva } from "@/lib/email/send";
import { PERSONAS_PUBLICO, PUBLICO_TODOS, muestra } from "@/lib/simulador/core";
import { POBLACION } from "@/lib/simulador/motor";
import { PRECIO_BASICA_DEFAULT, precioBasicaHoy, type PlanId } from "@/lib/asistente/planes";

export const metadata: Metadata = {
  title: { absolute: "Nasus Assistant: CRM con IA por WhatsApp para tu negocio" },
  description: "Cuenta tu negocio o tu idea: 100 personas simuladas te dicen si te comprarían y ves el asistente que lo lleva por WhatsApp. Prueba gratis 5 días.",
  alternates: { canonical: "/asistente" },
};

/** La multitud del inicio: siempre la misma, se escoge una vez por servidor. */
const GENTE = muestra(POBLACION, PUBLICO_TODOS, PERSONAS_PUBLICO, "portada");

export default async function Asistente({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  // Llega de un anuncio (Meta, TikTok, Google o con UTM): sin animación de entrada.
  const deAnuncio = ["fbclid", "ttclid", "gclid", "gbraid", "wbraid", "utm_source"].some((k) => typeof q[k] === "string" && q[k] !== "");
  // Desde «Ver planes»: /asistente?registro=1&plan=pro abre el registro directo con ese plan (sin pasar por WhatsApp).
  const planQ = typeof q.plan === "string" && ["basica", "pro", "promax"].includes(q.plan) ? (q.plan as PlanId) : null;
  const registroInicial = q.registro === "1" || planQ !== null;
  // Volvió de pagar en Stripe: se confirma con su API en segundo plano, por si el webhook tarda o falla.
  const sesion = q.s;
  if (q.tarjeta === "ok" && esIdStripe(sesion, "cs")) {
    const ip = ipDe(await headers());
    after(async () => { if (await permitirUso("stripe-regreso", ip, 20, 3_600_000)) await confirmarRegresoStripe(sesion); });
  }
  // Sin la plantilla encendida no se piden datos: nunca se ofrece un correo que no va a salir.
  const correoListo = await plantillaActiva("simulador_resultados").catch(() => false);
  return <Experiencia gente={GENTE} correoListo={correoListo} planInicial={planQ} registroInicial={registroInicial} metodos={{ basica: metodosPago("basica"), pro: metodosPago("pro"), promax: metodosPago("promax") }} precioBasica={precioBasicaHoy(precioMensual() ?? PRECIO_BASICA_DEFAULT)} tarjetaOk={q.tarjeta === "ok"} deAnuncio={deAnuncio || registroInicial} />;
}
