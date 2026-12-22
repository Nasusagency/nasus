"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Demo from "./Demo";
import Registro, { MARCA_REGISTRO } from "./Registro";
import type { Metodo } from "./_ui/Pagos";
import type { PlanId } from "@/lib/asistente/planes";
import { useTip } from "./tips";
import Escena, { PasoAnimado } from "@/app/_ui/Escena";
import type { Dibujo } from "@/lib/articulos/portada";
import { enlaceWhatsappAlta, esGiroAlta, type Giro } from "@/lib/asistente/giro";
import { openTrackedWhatsApp, trackAsistentePaso } from "@/app/_components/AcquisitionTracker";

const GIROS: Array<{ id: Giro; dibujo: Dibujo; nombre: string; detalle: string }> = [
  { id: "inventario", dibujo: "caja", nombre: "Inventario", detalle: "Lo que entra, lo que sale y cuánto queda" },
  { id: "pedidos", dibujo: "ticket", nombre: "Pedidos y ventas", detalle: "Lo que vendes, lo que compras y quién te debe" },
  { id: "citas", dibujo: "calendario", nombre: "Citas", detalle: "Tu agenda y el aviso a la hora de cada cita" },
];
const TITULO: Record<Giro | "inicio", [string, string]> = {
  inicio: ["Lo que entra, lo que sale y quién te debe,", "por WhatsApp."],
  inventario: ["Lo que entra, lo que sale y quién te debe,", "por WhatsApp."],
  pedidos: ["Lo que vendes, lo que compras y quién te debe,", "por WhatsApp."],
  citas: ["Tus citas y recordatorios,", "por WhatsApp."],
};

const BOLT = "M13 2 4 14h6l-1 8 9-12h-6z";
const display = "font-[family-name:var(--font-display)]";

function Rayo({ className = "", relleno = false }: { className?: string; relleno?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={BOLT} className={relleno ? "asi-bolt-fill" : "asi-bolt"} fill={relleno ? "#00f2ff" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" pathLength={1} />
    </svg>
  );
}

/**
 * Una sola pantalla, sin scroll: 1) eliges qué llevar y lo pruebas en el chat, 2) lo abres en WhatsApp (la prueba
 * empieza ahí, sin tarjeta). El registro con plan y tarjeta queda como segunda opción.
 * Quien llega de un anuncio no ve la animación de entrada: en el navegador de Instagram cada segundo cuenta.
 */
export default function Experiencia({ metodos, precioBasica, tarjetaOk, deAnuncio, registroInicial = false, planInicial = null }: { metodos: Record<PlanId, Metodo[]>; precioBasica: number; tarjetaOk: boolean; deAnuncio: boolean; registroInicial?: boolean; planInicial?: PlanId | null }) {
  const [intro, setIntro] = useState<"carga" | "sale" | "fin">(tarjetaOk || deAnuncio ? "fin" : "carga");
  const [registro, setRegistro] = useState(tarjetaOk || registroInicial);
  const [activada, setActivada] = useState(tarjetaOk);
  const [giro, setGiro] = useState<Giro | null>(null);
  const tip = useTip();
  const [t1, t2] = TITULO[giro ?? "inicio"];

  useEffect(() => {
    if (tarjetaOk || deAnuncio) return;
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = setTimeout(() => setIntro("sale"), reducido ? 0 : 1500);
    const b = setTimeout(() => setIntro("fin"), reducido ? 0 : 2100);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [tarjetaOk, deAnuncio]);

  const abrirWhatsapp = (lugar: string) => {
    trackAsistentePaso("whatsapp", { lugar, giro: giro ?? "ninguno" });
    void openTrackedWhatsApp(enlaceWhatsappAlta(giro), "comercial", lugar, "Probar gratis en WhatsApp");
  };
  const abrirRegistro = (lugar: string) => { trackAsistentePaso("registro_abierto", { lugar }); setRegistro(true); };
  const elegirGiro = (g: Giro | null) => { if (g) trackAsistentePaso("giro", { giro: g }); setGiro(g); };

  // Volvió de pagar (o se salió con «atrás»): ya está registrado, se le dice y se le da el WhatsApp.
  useEffect(() => {
    const revisar = () => {
      let marcado = false;
      try {
        const v = sessionStorage.getItem(MARCA_REGISTRO);
        marcado = !!v;
        if (esGiroAlta(v)) setGiro(v); // el WhatsApp de la pantalla final lleva el texto de su giro
        sessionStorage.removeItem(MARCA_REGISTRO);
      } catch { /* sin almacenamiento */ }
      if (marcado || new URLSearchParams(window.location.search).get("tarjeta") === "ok") { setActivada(true); setRegistro(true); }
    };
    const t = setTimeout(revisar, 0);
    window.addEventListener("pageshow", revisar);
    return () => { clearTimeout(t); window.removeEventListener("pageshow", revisar); };
  }, []);

  return (
    <main className="fixed inset-0 flex flex-col overflow-hidden bg-[#f6f3ec] text-[#0d0d14]">
      <PasoAnimado />
      <style>{`
        .asi-bolt{stroke-dasharray:1;stroke-dashoffset:1;animation:asi-draw 1s ease-out .15s forwards}
        .asi-bolt-fill{stroke-dasharray:1;stroke-dashoffset:0;animation:asi-flash 2.4s ease-in-out infinite}
        .asi-bar{transform-origin:left;transform:scaleX(0);animation:asi-bar 1.35s cubic-bezier(.5,0,.2,1) forwards}
        .asi-in{animation:asi-in .35s ease-out both}
        .asi-up{animation:asi-in .6s ease-out both}
        .asi-pulse{animation:asi-pulse 1.6s ease-in-out infinite}
        @keyframes asi-draw{to{stroke-dashoffset:0}}
        @keyframes asi-bar{to{transform:scaleX(1)}}
        @keyframes asi-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        @keyframes asi-pulse{50%{opacity:.35}}
        @keyframes asi-flash{0%,100%{filter:drop-shadow(0 0 0 #00f2ff)}50%{filter:drop-shadow(0 0 5px #00f2ff)}}
        @media (prefers-reduced-motion:reduce){.asi-bolt,.asi-bar,.asi-in,.asi-up,.asi-pulse,.asi-bolt-fill{animation:none!important;stroke-dashoffset:0;transform:none}}
      `}</style>

      {intro !== "fin" && (
        <div className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-[#0d0d14] text-[#00f2ff] transition-transform duration-500 ease-in ${intro === "sale" ? "-translate-y-full" : ""}`}>
          <Rayo className="h-16 w-16" />
          <p className={`${display} text-sm font-bold tracking-[.3em] text-[#f6f3ec]`}>NASUS ASSISTANT</p>
          <div className="h-[3px] w-48 overflow-hidden rounded bg-white/15"><div className="asi-bar h-full bg-[#00f2ff]" /></div>
        </div>
      )}

      <header className="flex shrink-0 items-center justify-between px-5 py-3 sm:px-8">
        <Link href="/" aria-label="Volver a nasus.mx" className={`${display} flex items-center gap-2 text-xs font-bold tracking-[.2em]`}><Rayo relleno className="h-4 w-4 text-[#0d0d14]" />NASUS ASSISTANT</Link>
        <Link href="/asistente/planes" className="text-xs font-semibold text-zinc-700 underline underline-offset-4">Ver planes</Link>
      </header>

      <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-4 px-5 pb-5 sm:px-8 lg:grid-cols-[.9fr_1.1fr] lg:grid-rows-1 lg:items-center lg:gap-10 lg:pb-8">
        <section className="asi-up">
          <p className="mb-2 text-[10px] uppercase tracking-[.25em] text-[#94702f] sm:text-xs">Tu negocio por WhatsApp</p>
          <h1 className={`${display} text-[1.55rem] font-bold leading-[1.1] sm:text-4xl lg:text-5xl`}>
            {t1}{" "}<span className="inline-block bg-[#00f2ff] px-2">{t2}</span>
          </h1>
          <p key={tip} aria-live="polite" className="asi-in mt-3 flex items-start gap-2 text-xs text-zinc-700 sm:text-sm"><span className="text-[#007f89]">⚡</span>{tip}</p>
          <p className="mt-4 hidden max-w-md text-sm leading-relaxed text-zinc-700 lg:block lg:text-base">
            Escríbele como a un empleado o mándale un audio. Lo anota, te dice cuánto queda y quién te debe. Sin app nueva. 5 días gratis; cancelas cuando quieras.
          </p>
          <button type="button" onClick={() => abrirWhatsapp("asistente_hero")} className="mi-cta mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0d0d14] px-6 py-3.5 [--mi-brillo:rgba(0,242,255,0.35)] text-sm font-bold text-[#f6f3ec] shadow-[4px_4px_0_#00f2ff] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#00f2ff] lg:mt-6 lg:w-auto lg:text-base">
            <span aria-hidden="true">💬</span> Probar gratis en WhatsApp <span aria-hidden="true" className="mi-flecha">→</span>
          </button>
          <p className="mt-2 text-center text-[11px] text-zinc-600 lg:text-left">Se abre WhatsApp con el mensaje listo. Sin tarjeta, cancelas cuando quieras.</p>
          <button type="button" onClick={() => abrirRegistro("asistente_hero")} className="mi-cta mi-press mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-[#0d0d14] px-6 py-3 [--mi-brillo:transparent] text-sm font-bold text-[#0d0d14] transition hover:bg-[#0d0d14]/5">
            Elegir plan y pagar <span aria-hidden="true" className="mi-flecha">→</span>
          </button>
        </section>
        <section className="asi-up min-h-0 [animation-delay:.15s] max-lg:h-full lg:h-[min(640px,100%)]">
          {giro ? (
            <div className="flex h-full min-h-0 flex-col gap-2">
              <button type="button" onClick={() => elegirGiro(null)} className="self-start text-xs text-zinc-600 underline">← Cambiar: {GIROS.find((g) => g.id === giro)?.nombre}</button>
              <div className="min-h-0 flex-1"><Demo key={giro} giro={giro} onProbar={() => abrirWhatsapp("asistente_demo")} /></div>
            </div>
          ) : (
            <div className="flex h-full flex-col justify-center gap-3 rounded-2xl border border-[#0d0d14] bg-[#0d0d14] p-5 text-[#f6f3ec] shadow-[6px_6px_0_#c4a882]">
              <p className={`${display} text-lg font-bold sm:text-xl`}>¿Qué quieres llevar por WhatsApp?</p>
              <p className="-mt-1 text-xs text-zinc-400">Elige uno y pruébalo aquí mismo.</p>
              {GIROS.map((g) => (
                <button key={g.id} type="button" onClick={() => elegirGiro(g.id)}
                  className="mi-press group flex items-center gap-4 rounded-xl border border-white/15 bg-white/5 p-2.5 pr-4 text-left transition hover:border-[#00f2ff] focus-visible:border-[#00f2ff] focus-visible:outline-none">
                  <Escena dibujo={g.dibujo} clave={`giro-${g.id}`} className="h-14 w-14 shrink-0 rounded-lg sm:h-16 sm:w-28" />
                  <span><span className="block font-semibold">{g.nombre}</span><span className="block text-xs text-zinc-400">{g.detalle}</span></span>
                  <span className="ml-auto text-[#00f2ff] transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {registro && <Registro key={activada ? "activada" : "registro"} onCerrar={() => { setRegistro(false); setActivada(false); }} metodos={metodos} precioBasica={precioBasica} tarjetaOk={activada} giro={giro} planInicial={planInicial} />}
    </main>
  );
}
