"use client";

import { useEffect, useRef, useState } from "react";

type Detector = { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
type DetectorCtor = new (o: { formats: string[] }) => Detector;
const FORMATOS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf", "qr_code"];

/** ¿El navegador lee códigos con la cámara? (Chrome en Android sí; Safari en iPhone todavía no). */
export const hayEscaner = () => typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;

/**
 * Lector de códigos de barras con la cámara del celular. La imagen no sale del teléfono: el navegador lee el código
 * y solo se pasa el texto. Un lector USB o Bluetooth no necesita esto: escribe el código en el buscador y da Enter.
 */
export default function Escaner({ onCodigo, onCerrar }: { onCodigo: (codigo: string) => void; onCerrar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    let flujo: MediaStream | null = null;
    let reloj: ReturnType<typeof setTimeout> | null = null;
    (async () => {
      try {
        const Ctor = (window as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector;
        const detector = new Ctor({ formats: FORMATOS });
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!vivo || !video.current) return;
        video.current.srcObject = flujo;
        await video.current.play();
        const leer = async () => {
          if (!vivo || !video.current) return;
          const r = await detector.detect(video.current).catch(() => []);
          const c = r.find((x) => x.rawValue?.trim())?.rawValue.trim();
          if (c) { navigator.vibrate?.(60); onCodigo(c); return; }
          reloj = setTimeout(leer, 200);
        };
        leer();
      } catch {
        if (vivo) setError("No se pudo abrir la cámara. Revisa el permiso del navegador.");
      }
    })();
    return () => { vivo = false; if (reloj) clearTimeout(reloj); flujo?.getTracks().forEach((t) => t.stop()); };
  }, [onCodigo]);

  return <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/90 p-4" role="dialog" aria-label="Escanear código">
    <video ref={video} playsInline muted className="w-full max-w-md rounded-xl border border-white/20" />
    <p className="text-sm text-zinc-300">{error ?? "Apunta al código de barras."}</p>
    <button type="button" onClick={onCerrar} className="rounded-full border border-white/20 px-5 py-2 text-sm text-[#f6f3ec]">Cerrar</button>
  </div>;
}
