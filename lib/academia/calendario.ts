/** Una cita en el formato que entienden los calendarios del celular (iCalendar, RFC 5545). Se arma en el navegador. */
const MIN = 60_000, bytes = new TextEncoder();
const hora = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, "");
const texto = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/[\r\n]+/g, "\\n");
/** Cada renglón mide a lo más 75 bytes; lo que sigue va abajo con un espacio. */
function dobla(s: string): string {
  const o: string[] = []; let r = "", n = 0;
  for (const c of s) { const b = bytes.encode(c).length; if (n + b > (o.length ? 74 : 75)) { o.push(r); r = ""; n = 0; } r += c; n += b; }
  return [...o, r].join("\r\n ");
}
export function calendario(x: { id: string; titulo: string; donde: string; desde: number; enlace: string; ahora: number }): string {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nasus//Academia//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${x.id}@nasus.mx`, `DTSTAMP:${hora(x.ahora)}`, `DTSTART:${hora(x.desde)}`, `DTEND:${hora(x.desde + 30 * MIN)}`, `SUMMARY:${texto(x.titulo)}`, `LOCATION:${texto(x.donde)}`, `DESCRIPTION:${texto(`Quince minutos juntos y se firma. Entra aquí: ${x.enlace}`)}`, `URL:${x.enlace}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT10M", `DESCRIPTION:${texto(x.titulo)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].map(dobla).join("\r\n");
}
