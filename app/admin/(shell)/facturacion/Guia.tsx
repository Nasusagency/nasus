"use client";

import { useState } from "react";
import { caja, secundario } from "./FacturacionClient";

const PREGUNTAS = `Hola, voy a facturar en automático las membresías de mi software y otros servicios (sitios web, automatizaciones). ¿Me confirmas esto?

1. ¿Qué clave de producto o servicio del SAT uso para la membresía mensual del software? Pensaba en 81112500 con unidad E48.
2. ¿Y para sitios web y desarrollos a la medida?
3. Mis precios incluyen IVA del 16 %. ¿Es correcto?
4. Si me paga una empresa (persona moral), ¿la factura lleva retención de ISR aunque me haya pagado el precio completo?
5. A quien no me pida factura, ¿lo junto en una factura global mensual a «público en general»?
6. Si me paga alguien de otro país o en dólares, ¿cómo lo facturo?
7. ¿Qué necesitas de mí cada mes para mi declaración, y para qué día?`;

const UNA_VEZ: Array<[string, string]> = [
  ["Abre tu cuenta en Facturama", "En app.facturama.mx, con tu RFC. Llena tu perfil fiscal igual que tu constancia, agrega una sucursal con tu mismo código postal y sube ahí tu sello digital (CSD). El sello no es tu e.firma y nunca se sube aquí."],
  ["Compra la «Anualidad API»", "Está en la pestaña API de Facturama. Los paquetes normales de folios no sirven para conectar este panel."],
  ["Conéctala en Vercel", "FACTURAMA_USER y FACTURAMA_PASSWORD son los de tu cuenta; FACTURAMA_ENV lleva la palabra produccion. Después haz un redeploy."],
  ["Guarda tus datos de emisor aquí abajo", "Tal cual tu constancia. Luego presiona «Probar conexión», arriba: no timbra nada."],
  ["Haz tu primera factura con una venta real", "Vale ante el SAT desde la primera. Baja el PDF y compáralo con las que ya has hecho a mano."],
  ["Mándale las preguntas a tu contador", "Con sus respuestas llenas «Ajustes fiscales», arriba."],
  ["Enciéndela", "El botón se activa cuando los pasos de arriba están completos."],
];
const SIEMPRE: Array<[string, string]> = [
  ["Cuando te llegue el aviso por WhatsApp", "Entra a «Cobros»: cada uno dice qué pasó y trae su botón. Si no hay aviso, no tienes que hacer nada."],
  ["Cuando te paguen por transferencia o en efectivo", "Anótalo en «+ Pago recibido». Lo de Mercado Pago, PayPal y Stripe entra solo."],
  ["Los primeros días del mes", "Revisa que salió la factura global, baja «Excel para tu contador» y mándaselo."],
  ["Antes del día 17", "Es la fecha usual de la declaración mensual. Facturar no es declarar: eso lo presentan tú o tu contador en el portal del SAT."],
];
const SI_PASA: Array<[string, string]> = [
  ["Un cliente te pide factura", "Mándalo a su tablero: Ajustes → «Tu factura». Si pagó con un enlace, el formulario está en ese mismo enlace. Pídele que lo haga antes de que termine el mes."],
  ["La factura salió con un dato mal", "Cancélala con motivo 02 y haz la correcta. Si el cliente debe aceptar la cancelación, avísale: la ve en su portal del SAT."],
  ["Devolviste dinero", "Si fue todo, cancela la factura con motivo 03. Si fue una parte, haz una nota de crédito por ese monto."],
  ["Te van a pagar después o en partes", "Haz la factura como PPD y usa «Registrar pago» cada vez que te paguen."],
  ["Dice «timbrando» y no avanza", "No la repitas. Presiona «Revisar estado»: el sistema pregunta si salió."],
  ["Te piden la factura de un mes que ya cerró", "Ese pago ya está en la factura global. Pregúntale a tu contador si conviene cancelarla para sacarlo de ahí."],
];

function Lista({ titulo, items, numeros }: { titulo: string; items: Array<[string, string]>; numeros?: boolean }) {
  return <div>
    <h3 className="mb-2 font-bold text-zinc-200">{titulo}</h3>
    <ol className="space-y-2">{items.map(([t, d], i) => <li key={t} className="flex gap-2">
      {numeros && <span className="w-4 shrink-0 text-[#8a6a2f]">{i + 1}.</span>}
      <span><span className="text-zinc-300">{t}.</span> <span className="text-zinc-500">{d}</span></span>
    </li>)}</ol>
  </div>;
}

/** Qué le toca a la persona (no contador): poner en marcha, rutina y casos comunes. */
export function Guia({ abierta }: { abierta: boolean }) {
  const [copiado, setCopiado] = useState(false);
  return <details open={abierta} className={caja}>
    <summary className="cursor-pointer text-sm font-bold text-zinc-200">Guía: qué te toca a ti</summary>
    <div className="mt-4 grid gap-6 leading-relaxed lg:grid-cols-3">
      <Lista titulo="Para empezar (una sola vez)" items={UNA_VEZ} numeros />
      <Lista titulo="Tu rutina" items={SIEMPRE} />
      <Lista titulo="Qué hacer si…" items={SI_PASA} />
    </div>
    <details className="mt-2 border-t border-zinc-900 pt-3">
      <summary className="cursor-pointer text-zinc-400">Preguntas para tu contador</summary>
      <pre className="mt-3 whitespace-pre-wrap font-mono leading-relaxed text-zinc-300">{PREGUNTAS}</pre>
      <button onClick={() => navigator.clipboard?.writeText(PREGUNTAS).then(() => setCopiado(true), () => setCopiado(false))} className={`${secundario} mt-3`}>{copiado ? "Copiado" : "Copiar mensaje"}</button>
    </details>
  </details>;
}
