/**
 * Mensaje prellenado por botón de WhatsApp. En lugar de un código visible, cada lugar del sitio
 * manda una frase natural distinta; el webhook la reconoce y liga la conversación con el clic
 * más reciente de ese botón (ver resolveAttributionByPhrase en server.ts).
 * Las frases deben ser únicas entre sí.
 */
export const WHATSAPP_PHRASES: Record<string, string> = {
  hero: "Hola Nasus, vi su sitio y quiero platicar de un proyecto.",
  modulo: "Hola Nasus, quiero saber más de sus productos y servicios.",
  contacto: "Hola Nasus, me gustaría hablar con alguien del equipo.",
  footer: "Hola Nasus, quiero más información sobre lo que hacen.",
  demo: "Hola, quiero conocer el asistente de Nasus.",
  link: "Hola Nasus, quiero platicar sobre un proyecto.",
  // «¿Solo necesitas una parte?»: desarrollo a la medida y consultoría. No abre una prueba del Assistant.
  medida: "Hola Nasus, quiero cotizar solo una parte a la medida para mi empresa.",
  // «CRM para WhatsApp» (/crm-para-whatsapp): agente a la medida. No abre una prueba del Assistant.
  crm_agente: "Hola Nasus, quiero un agente de IA que atienda el WhatsApp de mi empresa.",
  // Página en inglés (/en). Sin «trial», «free» ni «demo»: no deben abrir una prueba en español.
  en_general: "Hi Nasus, I'd like to use Nasus Assistant in English.",
  en_basica: "Hi Nasus, I'm interested in the Basic plan of Nasus Assistant in English.",
  en_pro: "Hi Nasus, I'm interested in the Pro plan of Nasus Assistant in English.",
  en_promax: "Hi Nasus, I'm interested in the Pro Max plan of Nasus Assistant in English.",
};

export function phraseForCta(destinationType: "comercial" | "demo", ctaLocation?: string): string {
  if (destinationType === "demo") return WHATSAPP_PHRASES.demo;
  return (ctaLocation && WHATSAPP_PHRASES[ctaLocation]) || WHATSAPP_PHRASES.link;
}

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase();

/** Si el texto es exactamente una de las frases, devuelve el lugar del sitio de donde salió. */
export function ctaLocationFromPhrase(text: string | null | undefined): { ctaLocation: string; demo: boolean } | null {
  if (!text) return null;
  const clean = normalize(text);
  for (const [location, phrase] of Object.entries(WHATSAPP_PHRASES)) {
    if (normalize(phrase) === clean) return { ctaLocation: location === "demo" ? "demo" : location, demo: location === "demo" };
  }
  return null;
}
