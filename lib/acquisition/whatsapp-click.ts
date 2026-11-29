import { reportGoogleAdsWhatsAppConversion } from "@/lib/google-ads/conversions";
import { phraseForCta } from "@/lib/acquisition/whatsapp-phrases";
import { encodeInvisibleId } from "@/lib/acquisition/invisible-id";

type TrackingResult = { attributionId: string | null };

export type WhatsAppClickDependencies = {
  trackInternal: () => Promise<TrackingResult>;
  navigate: (url: string) => void;
  reportConversion?: (onComplete: () => void) => void;
};

export async function completeTrackedWhatsAppClick(
  url: string,
  destinationType: "comercial" | "demo",
  dependencies: WhatsAppClickDependencies,
  ctaLocation?: string,
): Promise<void> {
  const result = await dependencies.trackInternal().catch(() => ({ attributionId: null }));
  const target = new URL(url);
  // Todo el sitio apunta a la línea de la Cloud API. El mensaje lleva una frase distinta por botón y,
  // además, el ID del clic escondido con caracteres de ancho cero (invisible-id.ts): no se ve ningún
  // código. Si WhatsApp los borra, el webhook liga por la frase (whatsapp-phrases.ts).
  const text = target.searchParams.get("text") || phraseForCta(destinationType, ctaLocation);
  target.searchParams.set("text", result.attributionId ? text + encodeInvisibleId(result.attributionId) : text);

  const navigate = () => dependencies.navigate(target.toString());
  // Solo los clics comerciales cuentan como conversión de Google Ads (probar la demo no).
  if (destinationType === "comercial") {
    (dependencies.reportConversion ?? reportGoogleAdsWhatsAppConversion)(navigate);
  } else {
    navigate();
  }
}
