"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { openTrackedWhatsApp, trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import { PasoAnimado } from "@/app/_ui/Escena";
import Simulador, { type FinPublico } from "@/app/simulador/Simulador";
import { WA_ASISTENTE_NUMERO, enlaceWhatsappAlta } from "@/lib/asistente/giro";
import { giroDe, textoWhatsappPerfil } from "@/lib/asistente/perfil";
import { PRECIO_PRO, PRECIO_PROMAX, type PlanId } from "@/lib/asistente/planes";
import type { Telefono } from "@/lib/asistente/telefono-campo";
import type { Persona } from "@/lib/simulador/core";
import Estudio from "./Estudio";
import Registro, { MARCA_REGISTRO } from "./Registro";
import TuAsistente from "./TuAsistente";
import Rayo from "./_ui/Rayo";
import type { Metodo } from "./_ui/Pagos";

const display = "font-[family-name:var(--font-display)]";
/** El WhatsApp con su negocio ya cargado, por si se va a pagar y regresa. */
const MARCA_WA = "nasus_asistente_wa";
const enlace = (f: FinPublico | null, plan: PlanId = "basica") =>
  f?.perfil ? `https://wa.me/${WA_ASISTENTE_NUMERO}?text=${encodeURIComponent(textoWhatsappPerfil({ codigo: f.codigo, negocio: f.perfil.negocio, plan }))}` : enlaceWhatsappAlta(null);

/**
 * Entrada de Nasus Assistant: cuentas tu negocio o tu idea → 100 personas simuladas opinan → te mandamos el estudio → ves
 * tu asistente ya armado para ese negocio, con el plan que te toca → WhatsApp. Quien no quiere pasos abre WhatsApp desde
 * arriba. Quien llega de un anuncio no ve la animación de entrada: en el navegador de Instagram cada segundo cuenta.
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
    <main className="flex min-h-dvh flex-col bg-[#050508] text-[#f6f3ec] [background-image:radial-gradient(60rem_28rem_at_50%_-8rem,rgba(0,242,255,.12),transparent)]">
      <PasoAnimado />
      <style>{`
        .asi-in{animation:asi-in .35s ease-out both}
        .asi-pulse{animation:asi-pulse 1.6s ease-in-out infinite}
        @keyframes asi-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        @keyframes asi-pulse{50%{opacity:.35}}
        @media (prefers-reduced-motion:reduce){.asi-in,.asi-pulse{animation:none}}
      `}</style>

      {intro !== "fin" && (
        <div aria-hidden="true" className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-[#0d0d14] text-[#00f2ff] transition-transform duration-500 ease-in ${intro === "sale" ? "-translate-y-full" : ""}`}>
          <Rayo modo="dibuja" className="h-16 w-16" />
          <p className={`${display} text-sm font-bold tracking-[.3em] text-[#f6f3ec]`}>NASUS ASSISTANT</p>
        </div>
      )}

      <header className="flex items-center justify-between gap-3 px-5 py-3 sm:px-8">
        <Link href="/" aria-label="Volver a nasus.mx" className={`${display} flex min-h-11 items-center gap-2 text-xs font-bold tracking-[.2em]`}><Rayo relleno className="h-4 w-4 text-[#00f2ff]" /><span>NASUS<span className="max-sm:hidden"> ASSISTANT</span></span></Link>
        <nav className="flex items-center gap-4 text-xs">
          <Link href="/asistente/planes" className="grid min-h-11 place-items-center text-zinc-300 underline underline-offset-4 hover:text-white">Planes</Link>
          <button type="button" onClick={() => abrirWhatsapp("asistente_hero", fin?.plan?.id)} className="mi-press min-h-11 rounded-lg border border-[#00f2ff]/60 px-3 font-semibold text-[#00f2ff] hover:bg-[#00f2ff]/10">Probar en WhatsApp</button>
        </nav>
      </header>

      <Simulador gente={gente} alCambiar={setFin} encabezado={
        <div className="px-5 pb-5 pt-2 text-center sm:pt-6">
          <h1 className={`${display} text-[2rem] font-bold leading-[1.05] text-balance sm:text-6xl`}>Cuéntame de tu negocio o de tu idea</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">100 personas simuladas te dicen si te comprarían. Y te enseño el asistente que lo lleva por WhatsApp, armado para ti.</p>
        </div>}
        alFinal={(f) => <>
          {correoListo && f.codigo && <Estudio key={f.codigo} codigo={f.codigo} onListo={setContacto} />}
          {f.perfil && f.plan ? <TuAsistente key={`${f.perfil.negocio}-${f.plan.id}`} perfil={f.perfil} sugerencia={f.plan} producto={f.resultado?.nombre ?? null} precios={precios} onWhatsapp={(p, lugar) => abrirWhatsapp(lugar, p)} onPagar={pagar} />
            : <section className="rounded-2xl bg-[#f6f3ec] p-5 text-[#0d0d14] shadow-[6px_6px_0_#00f2ff] sm:p-8">
              <h2 className={`${display} text-2xl font-bold sm:text-3xl`}>Ahora llévalo por WhatsApp</h2>
              <p className="mt-2 text-sm text-zinc-700">Le escribes lo que vendes y lleva tus cuentas, tus pedidos y quién te debe. 5 días gratis, sin tarjeta.</p>
              <button type="button" onClick={() => abrirWhatsapp("asistente_simulador")} className="mi-cta mi-press mt-4 w-full rounded-xl bg-[#0d0d14] px-6 py-4 font-bold text-[#f6f3ec] sm:w-auto">Probar gratis en WhatsApp</button>
            </section>}
        </>} />

      <footer className="px-5 py-5 text-center text-[11px] leading-relaxed text-zinc-500">
        Personas simuladas con IA. Edad, ingreso, estudios y lugar: INEGI, Encuesta Nacional de Ingresos y Gastos de los Hogares (ENIGH) 2024. El INEGI no participa ni avala este simulador. <Link href="/asistente/simulador" className="underline">Cómo funciona</Link> · <Link href="/privacidad#simulador" className="underline">Privacidad</Link>
      </footer>

      {registro && <Registro key={activada ? "activada" : `registro-${plan ?? ""}`} onCerrar={() => { setRegistro(false); setActivada(false); }} metodos={metodos} precioBasica={precioBasica} tarjetaOk={activada} giro={fin?.perfil ? giroDe(fin.perfil) : null} whatsapp={fin ? enlace(fin, plan ?? "basica") : waGuardado ?? undefined} contacto={contacto} planInicial={plan} />}
    </main>
  );
}
