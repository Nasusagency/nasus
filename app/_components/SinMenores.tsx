"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** En la academia pueden jugar menores: ahí no se cargan los píxeles de anuncios ni Clarity. */
export default function SinMenores({ children }: { children: ReactNode }) {
  return /^\/academia(\/|$)/.test(usePathname() ?? "") ? null : children;
}
