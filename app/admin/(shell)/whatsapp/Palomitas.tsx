import type { VistaEntrega } from "@/lib/whatsapp/entrega";
import { fechaHoraMx } from "@/lib/format/fecha";

/** ✓ enviado, ✓✓ entregado, ✓✓ azul leído, rojo si no se entregó. `corto` = solo el ícono (lista del inbox). */
export default function Palomitas({ vista, cuando, corto = false }: { vista: VistaEntrega | null; cuando?: string | null; corto?: boolean }) {
  if (!vista) return null;
  const color = vista.tono === "azul" ? "text-blue-600" : vista.tono === "rojo" ? "text-red-700" : "";
  const icono = vista.palomitas || (vista.tono === "rojo" ? "⚠" : "◷");
  const cuandoTxt = cuando ? ` ${fechaHoraMx(cuando)}` : "";
  return <span className={`${color} ${corto ? "mr-1.5" : ""} whitespace-nowrap`} title={`${vista.texto}${cuandoTxt}`}>
    <span aria-hidden className="tracking-[-0.25em] pr-[0.25em] font-bold">{icono}</span>
    {corto ? <span className="sr-only">{vista.texto}: </span> : <> {vista.texto}</>}
  </span>;
}
