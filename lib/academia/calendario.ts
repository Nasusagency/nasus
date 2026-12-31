/** Citas en el formato que entienden los calendarios del celular (iCalendar, RFC 5545). Se arman en el navegador. */
import { DIA_MS } from "./dias";

const MIN = 60_000, bytes = new TextEncoder(), DIA = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const hora = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, "");
const texto = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/[\r\n]+/g, "\\n");
/** Cada renglón mide a lo más 75 bytes; lo que sigue va abajo con un espacio. */
function dobla(s: string): string {
  const o: string[] = []; let r = "", n = 0;
  for (const c of s) { const b = bytes.encode(c).length; if (n + b > (o.length ? 74 : 75)) { o.push(r); r = ""; n = 0; } r += c; n += b; }
  return [...o, r].join("\r\n ");
}
/** Si caen siempre en los mismos días de la semana, basta una cita que se repite: en el celular se guarda con un solo toque. */
function repite(horas: number[]): string | null {
  const dias = [...new Set(horas.map((t) => new Date(t).getUTCDay()))], van: number[] = [];
  for (let t = horas[0]; van.length < horas.length && t <= horas.at(-1)!; t += DIA_MS) if (dias.includes(new Date(t).getUTCDay())) van.push(t);
  return horas.length > 1 && van.length === horas.length && van.every((t, i) => t === horas[i]) ? `RRULE:FREQ=WEEKLY;COUNT=${horas.length};BYDAY=${dias.map((d) => DIA[d]).join(",")}` : null;
}
/** `dura` y `antes` (cuánto antes suena) van en minutos. */
export function calendario(x: { id: string; titulo: string; donde: string; cuerpo: string; horas: number[]; dura: number; antes: number; enlace: string; ahora: number }): string {
  const regla = repite(x.horas), van = regla ? x.horas.slice(0, 1) : x.horas;
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nasus//Nix Academy//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...van.flatMap((t, i) => ["BEGIN:VEVENT",
    // El mismo nombre con un número más alto: si cambia el horario, el calendario reemplaza lo de antes.
    `UID:${x.id}${i ? `-${i}` : ""}@nasus.mx`, `SEQUENCE:${Math.floor(x.ahora / MIN)}`, `DTSTAMP:${hora(x.ahora)}`, `DTSTART:${hora(t)}`, `DTEND:${hora(t + x.dura * MIN)}`, ...(regla ? [regla] : []), `SUMMARY:${texto(x.titulo)}`, `LOCATION:${texto(x.donde)}`, `DESCRIPTION:${texto(`${x.cuerpo} ${x.enlace}`)}`, `URL:${x.enlace}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `TRIGGER:-PT${x.antes}M`, `DESCRIPTION:${texto(x.titulo)}`, "END:VALARM", "END:VEVENT"]), "END:VCALENDAR", ""].map(dobla).join("\r\n");
}
/** Lo baja para que el celular lo abra con su calendario. */
export function alCalendario(nombre: string, x: Omit<Parameters<typeof calendario>[0], "enlace" | "ahora">) {
  const u = URL.createObjectURL(new Blob([calendario({ ...x, enlace: location.origin + location.pathname, ahora: Date.now() })], { type: "text/calendar" })), l = document.createElement("a");
  l.href = u; l.download = `${nombre}.ics`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 30_000);
}
