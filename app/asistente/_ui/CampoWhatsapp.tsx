import { LADAS, formatearNumero, limpiarNumero, type Telefono } from "@/lib/asistente/telefono-campo";

/** Número de WhatsApp con lada: se acomoda solo y acepta que lo peguen completo. */
export default function CampoWhatsapp({ valor, onCambiar, etiqueta, campo }: { valor: Telefono; onCambiar: (t: Telefono) => void; etiqueta: string; campo: string }) {
  const { lada, digitos } = valor;
  return <div><span className={etiqueta}>Tu WhatsApp</span>
    <div className="flex gap-2">
      <select value={lada} onChange={(e) => onCambiar({ lada: e.target.value, digitos: limpiarNumero(digitos, e.target.value) })} aria-label="Lada del país" className="w-[6.5rem] shrink-0 rounded-lg border border-[#0d0d14]/25 bg-white px-2 py-3 text-base text-[#0d0d14] focus:border-[#007f89] focus:outline-none">
        {LADAS.map(([c, f, n]) => <option key={`${c}-${n}`} value={c}>{f} +{c}</option>)}
      </select>
      <input value={formatearNumero(digitos, lada)} onChange={(e) => onCambiar({ lada, digitos: limpiarNumero(e.target.value, lada) })} inputMode="tel" autoComplete="tel-national" placeholder={lada === "52" ? "33 1234 5678" : "Tu número"} aria-label="Número de WhatsApp" className={`${campo} min-w-0 flex-1`} />
    </div></div>;
}
