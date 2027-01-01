import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import Regalo from "./Regalo";

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--rg-serif",
});
const sans = Jost({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--rg-sans" });

export const metadata: Metadata = {
  title: "Para ti ✦",
  description: "Un regalo de Navidad.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const viewport: Viewport = { themeColor: "#1a0f0a" };

export default function Page() {
  // Párrafos separados por una línea en blanco. Vive en Vercel, no en el repositorio.
  const carta = (process.env.REGALO_CARTA ?? "").replace(/\\n/g, "\n").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  return (
    <div className={`${serif.variable} ${sans.variable}`}>
      <Regalo carta={carta} />
    </div>
  );
}
