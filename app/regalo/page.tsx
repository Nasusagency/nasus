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
  return (
    <div className={`${serif.variable} ${sans.variable}`}>
      <Regalo />
    </div>
  );
}
