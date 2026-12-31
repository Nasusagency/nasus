/** El guion de «El club»: une los textos de la semana con lo que se cobra cada noche y con el partido del viernes. Puro. */
import { ESTADIO, PUESTOS, asistencia, type Puesto } from "./futbol";
import { azar, tope } from "./azar";
import type { Cierre, Guion, LineaNoche } from "./guion";
import { CLASE, CUENTA, DUELE, JUEGO_CLUB, LISTAS, PROBLEMAS } from "./juegos-textos";
import type { Semana } from "./semana";
import { ACUERDOS, DIAS, PINGS, TITULARES, TURNOS } from "./semana-historia";

const NOMINA = 65_000, LUZ = 20_000, RENTA = 35_000, LAVANDERIA = 18_000, PRECIO = 50, CUPO_TOTAL = 3_000, CUPO_SIN_NORTE = 2_200;
const tiene = (e: Semana, b: string) => e.banderas.includes(b);
const cobrador = (e: Semana, n: LineaNoche[]) => (texto: string, monto: number) => { e.caja -= monto; n.push({ texto, monto: -monto }); };

function noche(e: Semana, n: LineaNoche[]) {
  const cobrar = cobrador(e, n);
  if (e.dia === 2) cobrar("Lavandería: tres meses atrasados", LAVANDERIA);
  if (e.dia === 3) {
    if (tiene(e, "rentaMentira")) n.push({ texto: "El dueño del estadio sigue esperando la transferencia" });
    else cobrar(tiene(e, "rentaMitad") ? "Renta del estadio: la mitad" : "Renta del estadio", tiene(e, "rentaMitad") ? RENTA / 2 : RENTA);
  }
  if (e.dia === 4) {
    // Nunca paga más de lo que ofreció ($30,000); sin la lona, solo lo que valen los boletos. Que se guarde el dinero no puede salir mejor que cumplirle.
    const lona = tiene(e, "lona"), boletos = tiene(e, "boletos200") || tiene(e, "boletos80");
    const base = lona ? (tiene(e, "boletos200") ? 30_000 : boletos ? 26_000 : 18_000) : boletos ? 3_000 : 0;
    const trato = (tiene(e, "visita") ? 3_000 : 0) + (tiene(e, "mercedesTranquila") ? 3_000 : 0) + (tiene(e, "cuentasClaras") ? 3_000 : 0) - (tiene(e, "mercedesMolesta") ? 6_000 : 0) - (tiene(e, "cuentasOscuras") ? 5_000 : 0);
    const paga = Math.min(lona ? 30_000 : boletos ? 6_000 : 0, Math.max(0, base + trato));
    e.caja += paga; n.push(paga ? { texto: lona && boletos ? "Pago de Doña Mercedes" : lona ? "Doña Mercedes pagó la lona, sin los boletos" : "Doña Mercedes pagó los boletos. La lona no la vio", monto: paga } : { texto: boletos ? "Doña Mercedes no pagó: «Me prometieron una lona»" : "Doña Mercedes no pagó: «No me cumplieron nada»" });
  }
  if (e.dia === 5) partido(e, n);
}

function partido(e: Semana, n: LineaNoche[]) {
  const cobrar = cobrador(e, n);
  cobrar(tiene(e, "mitad") ? "Nómina: media quincena" : "Nómina", tiene(e, "mitad") ? NOMINA / 2 : NOMINA);
  if (tiene(e, "sinLuz") || tiene(e, "sinDecidir")) n.push({ texto: "La luz se quedó a deber" }); else cobrar("Luz y seguridad", LUZ);
  if (tiene(e, "rentaMentira")) cobrar("El dueño del estadio llegó a cobrar, con recargo", RENTA + 5_000);
  if (e.caja < 0) { const falta = -e.caja; e.deuda += Math.round(falta * 1.1); e.caja = 0; e.confianza = tope(e.confianza - 6); n.push({ texto: "No alcanzó: lo cubrió el banco y cobra 10%", monto: falta }); }
  // Lo que cada quien sabía cambia lo que pasa en la cancha.
  if (tiene(e, "cometaTodo")) {
    if (tiene(e, "fisio")) { e.fuerza += 5; e.aficion = tope(e.aficion + 3); n.push({ texto: "Cometa jugó completo y sin dolor" }); }
    else { e.fuerza -= 4; e.animo = tope(e.animo - 8); e.confianza = tope(e.confianza - 8); n.push({ texto: "Cometa jugó sin terapia: salió en camilla al minuto 30" }); }
  } else if (tiene(e, "autografos") && tiene(e, "cometaFuera")) { e.confianza = tope(e.confianza - 3); n.push({ texto: "Los nietos de Doña Mercedes se quedaron con la pluma en la mano" }); }
  if (tiene(e, "nico") && (tiene(e, "cometaFuera") || tiene(e, "cometaPoco"))) { e.fuerza += 2; e.aficion = tope(e.aficion + 3); n.push({ texto: "Entró Nico. Su abuela no se volvió a sentar" }); }
  else if (tiene(e, "promesaNico")) { e.animo = tope(e.animo - 5); n.push({ texto: "Nico no jugó. Se lo habían prometido" }); }
  if (tiene(e, "apuestas")) { e.confianza = tope(e.confianza - 6); n.push({ texto: "Doce familias sacaron a sus hijos de la escuelita por lo de las apuestas" }); }
  const cupo = tiene(e, "norte") || tiene(e, "norteMal") ? CUPO_TOTAL : CUPO_SIN_NORTE, precio = PRECIO;
  const factor = (tiene(e, "fechaMal") ? 0.75 : 1) * (tiene(e, "sinLuz") || tiene(e, "sinDecidir") ? 0.85 : 1);
  e.gente = Math.min(cupo, asistencia(e.aficion, factor * 1.35));
  const gratis = tiene(e, "boletos200") ? 200 : tiene(e, "boletos80") ? 80 : 0;
  e.caja += e.gente * precio; n.push({ texto: `Taquilla: ${e.gente.toLocaleString("es-MX")} personas × $${precio}`, monto: e.gente * precio }); cobrar("Abrir el estadio", ESTADIO);
  if (gratis && e.gente + gratis > cupo) { e.confianza = tope(e.confianza - 6); n.push({ texto: "No cupieron todos los invitados de la panadería" }); }
  if (tiene(e, "norteMal")) { cobrar("Se cayó el barandal amarrado con alambre. Multa y curaciones", 25_000); e.confianza = tope(e.confianza - 14); e.aficion = tope(e.aficion - 6); n.push({ texto: "Tres personas con golpes. Pudo ser mucho peor" }); }
  if (e.caja < 0) { e.deuda += -e.caja; e.caja = 0; }
  const media = tiene(e, "mitad") ? -2 : 0, brecha = (51 + (e.animo - 50) * 0.3 + e.fuerza * 0.7 + media + (e.aficion - 50) * 0.08 - 46) / 26;
  const poisson = (m: number) => { const l = Math.exp(-m); let k = 0, q = azar(e); while (q > l && k < 6) { k++; q *= azar(e); } return k; };
  const nuestros = poisson(1.35 * Math.exp(brecha)), suyos = poisson(1.35 * Math.exp(-brecha)), usados = new Set<number>();
  const minuto = () => { let m = 0; do m = 2 + Math.floor(azar(e) * 88); while (usados.has(m)); usados.add(m); return m; };
  e.partido = { rival: "Real Mezquite", casa: true, nuestros, suyos, goles: [...Array.from({ length: nuestros }, () => ({ minuto: minuto(), nuestro: true })), ...Array.from({ length: suyos }, () => ({ minuto: minuto(), nuestro: false }))].sort((a, b) => a.minuto - b.minuto) };
  e.aficion = tope(e.aficion + (nuestros > suyos ? 5 : nuestros < suyos ? -3 : 0));
}

function compromisos(e: Semana): [string, number][] {
  const c: [string, number][] = [];
  if (e.dia <= 2) c.push(["Lavandería (martes)", LAVANDERIA]);
  if (e.dia <= 3) c.push(["Renta del estadio (miércoles)", tiene(e, "rentaMitad") ? RENTA / 2 : RENTA]);
  else if (tiene(e, "rentaMentira")) c.push(["Renta que dijiste que ya iba en camino", RENTA + 5_000]);
  c.push(["Nómina (viernes)", tiene(e, "mitad") ? NOMINA / 2 : NOMINA]);
  if (e.dia >= 4 && !tiene(e, "sinLuz") && !tiene(e, "sinDecidir")) c.push(["Luz y seguridad (viernes)", LUZ]);
  return c;
}

const SECRETOS: Record<Puesto, string> = {
  deportiva: "Cometa estaba lesionado desde el lunes y pidió que no se supiera.",
  finanzas: "De los $120,000 del banco, libres había $2,000. Le pidieron no asustar a nadie.",
  patrocinios: "La lona y los 200 boletos ya estaban prometidos antes del lunes, sin avisar.",
  prensa: "Karla sabía lo de la nómina desde el lunes y se lo dijo.",
  operaciones: "La tribuna norte tenía el barandal flojo y Ramiro le había pedido un favor.",
};
function cierre(e: Semana): Cierre {
  const neto = e.caja - e.deuda;
  return {
    titulo: neto < 0 ? "Sobrevivieron debiendo" : e.confianza >= 60 && e.animo >= 50 ? "Una semana para presumir" : e.confianza >= 45 ? "Salieron adelante" : "Llegaron al viernes, pero solos",
    secretos: SECRETOS, partido: e.partido, pedido: null,
    cuentos: [{ de: "Ramiro, el del almacén", texto: "Ramiro infló recibos por $11,400 para pagar las medicinas de su mamá. Finanzas tenía el cuánto. Operaciones podía tener el porqué." }],
  };
}

export const CLUB: Guion = {
  tipo: "club", semilla: 0, jefe: "Don Rubén, presidente", dias: DIAS.length, empieza: { caja: 120_000, aficion: 45, animo: 48, confianza: 50 }, puestos: PUESTOS,
  barras: { aficion: "Afición", animo: "Ánimo", confianza: "Confianza" }, diario: "El Diario del Barrio", termina: "Terminó el partido", ultimo: "Hoy es el partido",
  cuenta: "es un club de futbol inventado que iba en último lugar.",
  turnos: TURNOS, acuerdos: ACUERDOS.map((a) => ({ ...a, juego: JUEGO_CLUB[a.id], clase: CLASE[a.id], cuenta: CUENTA[a.id], duele: DUELE[a.id] })),
  titulares: TITULARES, pings: PINGS, listas: LISTAS, problemas: PROBLEMAS, noche, compromisos, cierre,
};
