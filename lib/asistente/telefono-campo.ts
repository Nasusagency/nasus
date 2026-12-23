/** Campo de WhatsApp con lada (puro): lo usan el registro y el estudio del simulador. */
/** Lada + bandera. México primero; el resto, los países donde más se usa WhatsApp para vender. */
export const LADAS: Array<[string, string, string]> = [
  ["52", "🇲🇽", "México"], ["1", "🇺🇸", "EE. UU. / Canadá"], ["57", "🇨🇴", "Colombia"], ["502", "🇬🇹", "Guatemala"], ["503", "🇸🇻", "El Salvador"],
  ["504", "🇭🇳", "Honduras"], ["505", "🇳🇮", "Nicaragua"], ["506", "🇨🇷", "Costa Rica"], ["507", "🇵🇦", "Panamá"], ["51", "🇵🇪", "Perú"],
  ["56", "🇨🇱", "Chile"], ["54", "🇦🇷", "Argentina"], ["593", "🇪🇨", "Ecuador"], ["58", "🇻🇪", "Venezuela"], ["591", "🇧🇴", "Bolivia"],
  ["595", "🇵🇾", "Paraguay"], ["598", "🇺🇾", "Uruguay"], ["34", "🇪🇸", "España"],
];

/** Solo dígitos; si pegan el número con la lada incluida, se la quitamos. */
export function limpiarNumero(valor: string, lada: string): string {
  let d = valor.replace(/\D/g, "");
  if (lada === "52" && d.length > 10) d = d.replace(/^521?(?=\d{10}$)/, "");
  else if (d.length > 10 && d.startsWith(lada)) d = d.slice(lada.length);
  return d.slice(0, lada === "52" ? 10 : 12);
}
/** Se acomoda solo: 33 1234 5678 en Guadalajara, CDMX y Monterrey; 222 123 4567 en el resto. */
export function formatearNumero(d: string, lada: string): string {
  const grupos = lada === "52" && /^(33|55|81)/.test(d) ? [2, 4, 4] : d.length <= 10 ? [3, 3, 4] : [3, 3, 3, 3];
  const out: string[] = [];
  let i = 0;
  for (const g of grupos) { if (i >= d.length) break; out.push(d.slice(i, i + g)); i += g; }
  if (i < d.length) out.push(d.slice(i));
  return out.join(" ");
}
export interface Telefono { lada: string; digitos: string }
export const numeroValido = ({ lada, digitos: d }: Telefono) => (lada === "52" ? d.length === 10 : d.length >= 7 && d.length <= 12);
