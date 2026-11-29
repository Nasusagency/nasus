import { reportGoogleAdsWhatsAppConversion } from "@/lib/google-ads/conversions";
import { phraseForCta } from "@/lib/acquisition/whatsapp-phrases";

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
  await dependencies.trackInternal().catch(() => ({ attributionId: null }));
  const target = new URL(url);
  // Todo el sitio apunta a la línea de la Cloud API. Ya no se agrega el token [N:...] al mensaje:
  // un código visible hacía dudar a la gente antes de enviar. El clic se sigue registrando
  // (trackInternal); el webhook sigue aceptando el token por si queda algún enlace viejo en circulación.
  if (!target.searchParams.get("text")) {
    target.searchParams.set("text", phraseForCta(destinationType, ctaLocation));
  }

  const navigate = () => dependencies.navigate(target.toString());
  // Solo los clics comerciales cuentan como conversión de Google Ads (probar la demo no).
  if (destinationType === "comercial") {
    (dependencies.reportConversion ?? reportGoogleAdsWhatsAppConversion)(navigate);
  } else {
    navigate();
  }
}
