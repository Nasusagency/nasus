import { useEffect, useState } from "react";

/** Detallitos que van apareciendo mientras la persona elige: lo que gana sin decírselo todo de golpe. */
export const TIPS = [
  "No pierdas tiempo registrando: mándale un audio y listo.",
  "Manda foto de la nota o remisión y la anota por ti.",
  "Tus recordatorios te llegan solos por WhatsApp.",
  "Tus clientes y lo que te deben, sin estar pegado a la compu.",
  "Tu reporte en Excel cuando lo pidas.",
  "Tu equipo escribe como habla: sin app nueva.",
];

/** Índice que avanza cada `ms` (el primero se ve de inmediato). */
export function useTip(ms = 3500): string {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % TIPS.length), ms);
    return () => clearInterval(t);
  }, [ms]);
  return TIPS[i];
}
