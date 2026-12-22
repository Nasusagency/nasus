"use client";

/** Formas de pagar la membresía. La primera que manda el servidor es la predeterminada (Stripe: tarjeta o Link). */
export type Metodo = "mercadopago" | "paypal" | "stripe";
export const NOMBRE_PAGO: Record<Metodo, string> = { stripe: "Stripe", paypal: "PayPal", mercadopago: "Mercado Pago" };
/** Cómo se le dice a la persona en el botón grande. */
export const TEXTO_PAGO: Record<Metodo, string> = { stripe: "Tarjeta o Link", paypal: "PayPal", mercadopago: "Mercado Pago" };

/** Marca de cada forma de pago; el nombre lo lleva siempre el botón (aria-label), por eso aquí es decorativa. */
export function IconoPago({ m, className = "h-5 w-auto" }: { m: Metodo; className?: string }) {
  if (m === "stripe") return (
    <svg viewBox="0 0 24 18" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="1" y="1" width="22" height="16" rx="3" /><path d="M1 6h22M5 12.5h5" /></svg>
  );
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={m === "paypal" ? "/paypal-mark.png" : "/mercadopago-mark.svg"} alt="" className={className} />;
}

/** Elegir con qué pagar en el registro: la predeterminada en grande y las demás abajo, como íconos. */
export default function ElegirPago({ metodos, elegido, onElegir }: { metodos: Metodo[]; elegido: Metodo; onElegir: (m: Metodo) => void }) {
  const [principal, ...otros] = metodos;
  const marco = (m: Metodo) => (elegido === m ? "border-[#0d0d14] bg-white shadow-[2px_2px_0_#c4a882]" : "border-[#0d0d14]/20 bg-white hover:border-[#0d0d14]/50");
  return (
    <div role="group" aria-label="Forma de pago">
      <button type="button" aria-pressed={elegido === principal} onClick={() => onElegir(principal)}
        className={`flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left text-sm font-semibold transition ${marco(principal)}`}>
        <IconoPago m={principal} /> {TEXTO_PAGO[principal]}
        {elegido === principal && <span aria-hidden="true" className="ml-auto text-[#007f89]">✓</span>}
      </button>
      <div className="mt-2 flex items-center gap-2 text-xs text-zinc-500">
        <span>o paga con</span>
        {otros.map((m) => (
          <button key={m} type="button" aria-pressed={elegido === m} aria-label={TEXTO_PAGO[m]} title={TEXTO_PAGO[m]} onClick={() => onElegir(m)}
            className={`flex h-11 w-14 items-center justify-center rounded-lg border transition ${marco(m)}`}><IconoPago m={m} className="h-6 w-auto" /></button>
        ))}
        {elegido !== principal && <span className="font-semibold text-[#0d0d14]">{TEXTO_PAGO[elegido]} ✓</span>}
      </div>
    </div>
  );
}
