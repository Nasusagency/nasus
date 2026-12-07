"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type PromptInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** «app» si ya corre instalada, «ios» en iPhone/iPad, «web» en lo demás; «servidor» al renderizar en el servidor. */
function entorno(): "app" | "ios" | "web" {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "app";
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "ios" : "web";
}
const sinCambios = () => () => {};

/** Botón «Instalar app»: Android/Chrome con el aviso del navegador; iPhone con instrucciones. Oculto si ya es app. */
export default function InstalarApp({ conClave }: { conClave: boolean }) {
  const [aviso, setAviso] = useState<PromptInstalar | null>(null);
  const donde = useSyncExternalStore(sinCambios, entorno, () => "servidor" as const);
  const [instalada, setInstalada] = useState(false);
  const [ayuda, setAyuda] = useState(false);
  const ios = donde === "ios";

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/asistente/sw.js", { scope: "/asistente/" }).catch(() => {});
    const alAviso = (e: Event) => { e.preventDefault(); setAviso(e as PromptInstalar); };
    const alInstalar = () => { setInstalada(true); setAviso(null); };
    window.addEventListener("beforeinstallprompt", alAviso);
    window.addEventListener("appinstalled", alInstalar);
    return () => { window.removeEventListener("beforeinstallprompt", alAviso); window.removeEventListener("appinstalled", alInstalar); };
  }, []);

  if (donde === "servidor" || donde === "app" || instalada || (!aviso && !ios)) return null;

  const instalar = async () => {
    if (aviso) { await aviso.prompt(); await aviso.userChoice.catch(() => null); setAviso(null); return; }
    setAyuda((v) => !v);
  };

  return <div className="w-full sm:w-auto">
    <button type="button" onClick={instalar} className="w-full rounded-lg border border-[#00f2ff] px-5 py-3 text-sm font-semibold text-[#00f2ff] sm:w-auto">
      📲 Instalar app
    </button>
    {ayuda && <div role="note" className="mt-3 rounded-lg border border-white/10 bg-white/5 p-4 text-sm text-zinc-300 sm:max-w-xs">
      <p>En tu iPhone, desde <b>Safari</b>:</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Toca <b>Compartir</b> (el cuadro con la flecha ⬆️).</li>
        <li>Elige <b>Agregar a inicio</b> y luego <b>Agregar</b>.</li>
      </ol>
      {conClave && <p className="mt-2 text-zinc-400">La primera vez que la abras te pedirá tu contraseña.</p>}
    </div>}
  </div>;
}
