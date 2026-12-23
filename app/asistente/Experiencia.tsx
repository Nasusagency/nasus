"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { openTrackedWhatsApp, trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import { PasoAnimado } from "@/app/_ui/Escena";
import type { FinPublico } from "@/app/simulador/useSimulacion";
import { WA_ASISTENTE_NUMERO, enlaceWhatsappAlta } from "@/lib/asistente/giro";
import { giroDe, textoWhatsappPerfil } from "@/lib/asistente/perfil";
import { PRECIO_PRO, PRECIO_PROMAX, type PlanId } from "@/lib/asistente/planes";
import type { Telefono } from "@/lib/asistente/telefono-campo";
import type { Persona } from "@/lib/simulador/core";
import Recorrido from "./Recorrido";
import Registro, { MARCA_REGISTRO } from "./Registro";
import Rayo from "./_ui/Rayo";
import type { Metodo } from "./_ui/Pagos";

const display = "font-[family-name:var(--font-display)]";
/** El WhatsApp con su negocio ya cargado, por si se va a pagar y regresa. */
const MARCA_WA = "nasus_asistente_wa";
const enlace = (f: FinPublico | null, plan: PlanId = "basica") =>
  f?.perfil ? `https://wa.me/${WA_ASISTENTE_NUMERO}?text=${encodeURIComponent(textoWhatsappPerfil({ codigo: f.codigo, negocio: f.perfil.negocio, plan }))}` : enlaceWhatsappAlta(null);

/**
 * Entrada de Nasus Assistant: el marco (encabezado, animación de entrada, registro) y adentro el `Recorrido`, que ocupa
 * justo la pantalla: no se desliza. Quien no quiere pasos abre WhatsApp desde arriba. Quien llega de un anuncio no ve la animación de entrada: en el navegador de Instagram cada segundo cuenta.
 */
export default function Experiencia({ gente, correoListo, metodos, precioBasica, tarjetaOk, deAnuncio, registroInicial = false, planInicial = null }: {
  gente: Persona[]; correoListo: boolean; metodos: Record<PlanId, Metodo[]>; precioBasica: number; tarjetaOk: boolean; deAnuncio: boolean; registroInicial?: boolean; planInicial?: PlanId | null;
}) {
  const [intro, setIntro] = useState<"carga" | "sale" | "fin">(tarjetaOk || deAnuncio ? "fin" : "carga");
  const [registro, setRegistro] = useState(tarjetaOk || registroInicial);
  const [activada, setActivada] = useState(tarjetaOk);
  const [plan, setPlan] = useState<PlanId | null>(planInicial);
  const [fin, setFin] = useState<FinPublico | null>(null);
  const [contacto, setContacto] = useState<{ tel: Telefono; correo: string } | null>(null);
  const [waGuardado, setWaGuardado] = useState<string | null>(null);
  const precios: Record<PlanId, number> = { basica: precioBasica, pro: PRECIO_PRO, promax: PRECIO_PROMAX };

  useEffect(() => {
    if (tarjetaOk || deAnuncio) return;
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = setTimeout(() => setIntro("sale"), reducido ? 0 : 900);
    const b = setTimeout(() => setIntro("fin"), reducido ? 0 : 1400);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [tarjetaOk, deAnuncio]);

  // El teclado del celular tapa la página sin achicarla: se mide lo que queda a la vista para que el botón y la gente sigan ahí.
  const marco = useRef<HTMLElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const medir = () => {
      const m = marco.current, abierto = vv.scale < 1.05 && window.innerHeight - vv.height > 140;
      if (!m) return;
      m.toggleAttribute("data-teclado", abierto);
      if (abierto) { m.style.height = `${vv.height}px`; window.scrollTo(0, 0); } else m.style.height = "";
    };
    vv.addEventListener("resize", medir);
    return () => vv.removeEventListener("resize", medir);
  }, []);

  const abrirWhatsapp = (lugar: string, p?: PlanId) => {
    trackAsistentePaso("whatsapp", { lugar, giro: fin?.perfil ? giroDe(fin.perfil) : "ninguno" });
    void openTrackedWhatsApp(enlace(fin, p), "comercial", lugar, "Probar gratis en WhatsApp");
  };
  const pagar = (p: PlanId) => {
    trackAsistentePaso("registro_abierto", { lugar: "asistente_simulador" });
    try { sessionStorage.setItem(MARCA_WA, enlace(fin, p)); } catch { /* sin almacenamiento */ }
    setPlan(p); setRegistro(true);
  };

  // Volvió de pagar (o se salió con «atrás»): ya está registrado, se le dice y se le da el WhatsApp con su negocio.
  useEffect(() => {
    const revisar = () => {
      let marcado = false;
      try {
        marcado = !!sessionStorage.getItem(MARCA_REGISTRO);
        const wa = sessionStorage.getItem(MARCA_WA);
        if (wa?.startsWith(`https://wa.me/${WA_ASISTENTE_NUMERO}?`)) setWaGuardado(wa);
        sessionStorage.removeItem(MARCA_REGISTRO);
      } catch { /* sin almacenamiento */ }
      if (marcado || new URLSearchParams(window.location.search).get("tarjeta") === "ok") { setActivada(true); setRegistro(true); }
    };
    const t = setTimeout(revisar, 0);
    window.addEventListener("pageshow", revisar);
    return () => { clearTimeout(t); window.removeEventListener("pageshow", revisar); };
  }, []);

  return (
    <main ref={marco} className="as-marco flex h-dvh flex-col overflow-hidden bg-[#050508] text-[#f6f3ec] [background-image:radial-gradient(60rem_28rem_at_50%_-8rem,rgba(0,242,255,.12),transparent)]">
      <PasoAnimado />
      <style>{`
        .asi-in{animation:asi-in .35s ease-out both}
        .asi-pulse{animation:asi-pulse 1.6s ease-in-out infinite}
        @keyframes asi-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        @keyframes asi-pulse{50%{opacity:.35}}
        html{overscroll-behavior:none}
        .as-marco{-webkit-tap-highlight-color:transparent}
        .as-marco[data-teclado] :is(.as-cabeza,.as-nota,.as-ejemplos,.as-apoyo){display:none}
        @media (max-height:740px) and (max-width:639px){.as-marco:has([data-larga]) :is(.as-cabeza,.as-corto){display:none}}
        .as-palabra{display:inline-block;white-space:pre;animation:as-palabra .5s cubic-bezier(.23,1,.32,1) both}
        .as-pantalla{animation:as-ida .34s cubic-bezier(.23,1,.32,1) both}
        .as-pantalla[data-dir=vuelta]{animation-name:as-vuelta}
        .as-entra{animation:asi-in .24s cubic-bezier(.23,1,.32,1) both}
        .as-tiembla{animation:as-tiembla .34s ease-out}
        @keyframes as-palabra{from{opacity:0;transform:translateY(.55em) rotate(3deg)}}
        @keyframes as-ida{from{opacity:0;transform:translateX(34px)}}
        @keyframes as-vuelta{from{opacity:0;transform:translateX(-34px)}}
        @keyframes as-tiembla{25%{transform:translateX(-7px)}50%{transform:translateX(6px)}75%{transform:translateX(-3px)}}
        @media (prefers-reduced-motion:reduce){.asi-in,.asi-pulse,.as-palabra,.as-pantalla,.as-entra,.as-tiembla{animation:none}}
      `}</style>

      {intro !== "fin" && (
        <div aria-hidden="true" className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-[#0d0d14] text-[#00f2ff] transition-transform duration-500 ease-in ${intro === "sale" ? "-translate-y-full" : ""}`}>
          <Rayo modo="dibuja" className="h-16 w-16" />
          <p className={`${display} text-sm font-bold tracking-[.3em] text-[#f6f3ec]`}>NASUS ASSISTANT</p>
        </div>
      )}

      <header className="as-cabeza flex shrink-0 items-center justify-between gap-3 px-5 py-3 sm:px-8">
        <Link href="/" aria-label="Volver a nasus.mx" className={`${display} flex min-h-11 items-center gap-2 text-xs font-bold tracking-[.2em]`}><Rayo relleno className="h-4 w-4 text-[#00f2ff]" /><span>NASUS<span className="max-sm:hidden"> ASSISTANT</span></span></Link>
        <nav className="flex items-center gap-4 text-xs">
          <Link href="/asistente/planes" className="grid min-h-11 place-items-center text-zinc-300 underline underline-offset-4 hover:text-white">Planes</Link>
          <button type="button" onClick={() => abrirWhatsapp("asistente_hero", fin?.plan?.id)} className="mi-press min-h-11 rounded-lg border border-[#00f2ff]/60 px-3 font-semibold text-[#00f2ff] hover:bg-[#00f2ff]/10">Probar en WhatsApp</button>
        </nav>
      </header>

      <Recorrido gente={gente} correoListo={correoListo} precios={precios} onFin={setFin} onContacto={setContacto} onWhatsapp={(p, lugar) => abrirWhatsapp(lugar, p)} onPagar={pagar} />

      {!fin && <footer className="as-nota shrink-0 px-5 py-2.5 text-center text-[11px] leading-snug text-zinc-500">
        Personas simuladas con IA a partir de la ENIGH 2024 del INEGI, que no participa ni avala esto. <Link href="/asistente/simulador" className="underline">Cómo funciona</Link> · <Link href="/privacidad#simulador" className="underline">Privacidad</Link>
      </footer>}

      {registro && <Registro key={activada ? "activada" : `registro-${plan ?? ""}`} onCerrar={() => { setRegistro(false); setActivada(false); }} metodos={metodos} precioBasica={precioBasica} tarjetaOk={activada} giro={fin?.perfil ? giroDe(fin.perfil) : null} whatsapp={fin ? enlace(fin, plan ?? "basica") : waGuardado ?? undefined} contacto={contacto} planInicial={plan} />}
    </main>
  );
}
