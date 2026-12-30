import type { Metadata, Viewport } from "next";
import { Chakra_Petch, Silkscreen, Space_Mono } from "next/font/google";
import SinMenores from "./_components/SinMenores";
import Analitica from "./_components/Analitica";
import Script from "next/script";
import { META_PIXEL_ID, metaPixelSnippet } from "@/lib/meta/pixel";
import { TIKTOK_PIXEL_ID, tiktokPixelSnippet } from "@/lib/tiktok/pixel";

/** Verificación del dominio en el Business Manager de Meta (opcional, por variable de entorno). */
const META_DOMAIN_VERIFICATION = process.env.NEXT_PUBLIC_META_DOMAIN_VERIFICATION?.trim().match(/^[a-z0-9]{10,64}$/i)?.[0];
import VoiceAssistant from "./_components/VoiceAssistant";
import AcquisitionTracker from "./_components/AcquisitionTracker";
import { Suspense } from "react";
import "./globals.css";

// Chakra Petch para titulares (letras de bloque con esquinas cortadas, a juego
// con el logo), Space Mono para el texto corrido, datos y etiquetas.
// Se cargan con next/font (self-host + preload) en vez del <link> a Google
// que trae el prototipo: evita una petición bloqueante a otro dominio.
const displayBlock = Chakra_Petch({
  variable: "--font-display-block",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Pixelada: solo para etiquetas muy pequeñas (el toque arcade); nunca para texto.
const pixel = Silkscreen({
  variable: "--font-pixel",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
});

const monoSpace = Space_Mono({
  variable: "--font-mono-space",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
});

const TITLE = "Nasus — CRM con IA para WhatsApp y automatización";
const DESCRIPTION =
  "Nasus es la empresa mexicana de software detrás de Nasus Assistant: lleva inventario, ventas, cobros y clientes por WhatsApp. También páginas web, CRMs y automatización a la medida.";

export const metadata: Metadata = {
  title: {
    default: TITLE,
    template: "%s — Nasus",
  },
  description: DESCRIPTION,
  keywords: [
    "Nasus Assistant",
    "Nasus CRM",
    "CRM con IA para WhatsApp",
    "páginas web a medida México",
    "desarrollo de aplicaciones web y móviles",
    "CRM a medida",
    "automatización de procesos",
    "empresa de IA México",
    "validador documentos México",
    "extractor facturas Google Ads Excel",
    "validar INE CURP RFC",
  ],
  metadataBase: new URL("https://nasus.mx"),
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
  // Sin título ni descripción: cada página comparte los suyos, no los de Inicio.
  openGraph: {
    type: "website",
    siteName: "Nasus",
    locale: "es_MX",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Nasus — Menos trabajo manual. Más clientes atendidos.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/og-image.png"],
  },
  ...(META_DOMAIN_VERIFICATION ? { other: { "facebook-domain-verification": META_DOMAIN_VERIFICATION } } : {}),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#050508",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`${displayBlock.variable} ${monoSpace.variable} ${pixel.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#050508] text-white">
        {children}
        <Suspense fallback={null}><AcquisitionTracker /></Suspense>
        {/* Única acción flotante permanente: el asistente IA. */}
        <VoiceAssistant />
        <Analitica />
      </body>
      <SinMenores>
      <Script
        src="https://www.googletagmanager.com/gtag/js?id=AW-18354242244"
        strategy="afterInteractive"
      />
      <Script id="google-ads-tag" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'AW-18354242244');`}
      </Script>
      {META_PIXEL_ID && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {metaPixelSnippet(META_PIXEL_ID)}
        </Script>
      )}
      {TIKTOK_PIXEL_ID && (
        <Script id="tiktok-pixel" strategy="afterInteractive">
          {tiktokPixelSnippet(TIKTOK_PIXEL_ID)}
        </Script>
      )}
      <Script id="microsoft-clarity" strategy="afterInteractive">
        {`(function(c,l,a,r,i,t,y){
c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", "y72szzmdhx");`}
      </Script>
      </SinMenores>
    </html>
  );
}
