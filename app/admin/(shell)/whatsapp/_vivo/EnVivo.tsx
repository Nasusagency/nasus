"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Trae los mensajes nuevos sin recargar: vuelve a pedir la página al servidor cada `cada` ms mientras la pestaña
 * está a la vista (lo que escribes en el cuadro de respuesta no se pierde). Con `scrollId` baja la conversación
 * al último mensaje cuando llega uno nuevo, solo si ya estabas abajo (no te mueve si estás leyendo arriba).
 */
export default function EnVivo({ cada = 5000, contador, scrollId }: { cada?: number; contador?: number; scrollId?: string }) {
  const router = useRouter();
  const primera = useRef(true);
  const abajo = useRef(true);

  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") router.refresh(); };
    const t = setInterval(tick, cada);
    const alVolver = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", alVolver);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", alVolver); };
  }, [router, cada]);

  useEffect(() => {
    if (!scrollId) return;
    const el = document.getElementById(scrollId);
    if (!el) return;
    const alMover = () => { abajo.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; };
    el.addEventListener("scroll", alMover, { passive: true });
    return () => el.removeEventListener("scroll", alMover);
  }, [scrollId]);

  useEffect(() => {
    if (!scrollId) return;
    const el = document.getElementById(scrollId);
    if (el && (primera.current || abajo.current)) el.scrollTop = el.scrollHeight;
    primera.current = false;
  }, [scrollId, contador]);

  return null;
}
