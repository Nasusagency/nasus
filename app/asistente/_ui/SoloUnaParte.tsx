import { WHATSAPP_PHRASES } from "@/lib/acquisition/whatsapp-phrases";

/** Quien quiere una sola pieza: es un proyecto a la medida con consultoría. El plan sigue siendo lo más fácil, y se dice. */
export default function SoloUnaParte({ lugar }: { lugar: string }) {
  return <section aria-label="Solo una parte" className="rounded-2xl border border-[#c4a882]/40 bg-[#c4a882]/[.06] p-5 text-sm leading-relaxed text-zinc-300 sm:p-6">
    <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#f6f3ec]">¿Solo necesitas una parte?</h2>
    <p className="mt-2 max-w-2xl">Si tu empresa ya tiene su sistema y solo quiere, por ejemplo, el análisis de tus mensajes o el estudio de lanzamiento, lo construimos sobre lo tuyo: desarrollo a la medida más consultoría, y se cotiza aparte. Lo más fácil sigue siendo Pro Max: ya viene todo conectado.</p>
    <a href={`https://wa.me/523329621602?text=${encodeURIComponent(WHATSAPP_PHRASES.medida)}`} target="_blank" rel="noopener" data-wa="comercial" data-cta-location="medida" data-lugar={lugar} className="mi-press mt-4 inline-grid min-h-11 place-items-center rounded-lg border border-[#c4a882] px-4 font-semibold text-[#c4a882]">Cotizar solo una parte</a>
  </section>;
}
