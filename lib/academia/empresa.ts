/**
 * El guion de «Una empresa»: tres semanas para sacar adelante lo que la tía Chayo dejó, con lo que vendan y en donde esté. Une los textos
 * con las cuentas de cada noche y con la fiesta del último día. Puro y sin IA: con la misma semilla y la misma empresa sale igual.
 */
import { dado, revuelve, tope } from "./azar";
import { acuerdosDe } from "./empresa-acuerdos";
import { finanzas } from "./empresa-finanzas";
import { Mayus, mundoDe, type Empresa, type Mundo, type ProblemaId } from "./empresa-mundo";
import { operaciones } from "./empresa-operaciones";
import { genteDe } from "./empresa-piezas";
import { producto } from "./empresa-producto";
import { redes } from "./empresa-redes";
import { listasDe, pingsDe, problemasDe, titularesDe } from "./empresa-sucesos";
import { ventas } from "./empresa-ventas";
import { tallerDe } from "./talleres";
import { nocheTiki, type Red } from "./tiki";
import { redDe } from "./tiki-textos";
import { visitaDe } from "./visitas";
import type { Medidas, Puesto } from "./futbol";
import type { Acuerdo, Cierre, Dia, Efecto, Guion, LineaNoche } from "./guion";
import type { Pago } from "./juegos-textos";
import type { Semana } from "./semana";

/** Cuánto se le pasa cada noche a quien pensaba algo de ti. */
const SE_PASA = 0.18;
const RENTA = 12_000, NOMINA = 38_000, MATERIAL = 21_000, IMPUESTOS = 5_000, PEDIDO = 80_000, MULTA = 10_000;
const DIAS = 15;
type E = Semana;
const tiene = (e: E, b: string) => e.banderas.includes(b);

/** Cada problema se nota desde el primer día. */
const EMPIEZA: Record<ProblemaId, { m: Medidas; debe?: number }> = {
  deuda: { m: { caja: 74_000, aficion: 46, animo: 50, confianza: 50 }, debe: 24_000 },
  desconocida: { m: { caja: 66_000, aficion: 16, animo: 52, confianza: 50 } },
  "mala-fama": { m: { caja: 66_000, aficion: 44, animo: 48, confianza: 24 } },
  rival: { m: { caja: 46_000, aficion: 42, animo: 50, confianza: 50 } },
  equipo: { m: { caja: 64_000, aficion: 44, animo: 22, confianza: 48 } },
};

/** Algo que se decidió antes y hoy se cobra. `si`: hace falta todo eso; `no`: con eso ya no pasa. */
type Cuenta = { dia: number; si: readonly string[]; no?: readonly string[]; texto: string; x: Pick<Efecto, "caja" | "aficion" | "animo" | "confianza" | "fuerza"> };
function cuentasDe(x: Mundo): Cuenta[] {
  const c = (dia: number, si: string, texto: string, ef: Cuenta["x"], no?: string): Cuenta => ({ dia, si: si.split(" "), texto, x: ef, ...(no ? { no: no.split(" ") } : {}) });
  const Transporte = Mayus(x.transporte), Clienta = Mayus(x.clienta);
  return [
    c(3, "viejosNuevos", `Una clienta supo que lo «nuevo» no era nuevo. Hubo ${x.piezas(4)} devoluciones`, { caja: -2_000, confianza: -6, aficion: -2 }),
    c(4, "proveedorBarato", "Lo que vendió el barato salió malo. Se tiró casi la mitad", { caja: -4_000, confianza: -2, fuerza: -3 }),
    c(4, "proveedorNadie", `${x.proveedor} trajo el material, cobró todo y cobró de más`, { caja: -20_000, fuerza: -2 }),
    c(5, "resenas", "La red borró diez reseñas iguales y puso un aviso en su página", { aficion: -3, confianza: -4 }),
    c(5, "fotoFalsa", "Vino la señora que quería conocer el ventanal. No hay ventanal", { confianza: -4 }),
    c(5, "rentaMentira", "El dueño del local vino por su renta, con recargo", { caja: -13_500, confianza: -2 }),
    c(5, "berthaIgual", "Bertha se paró a media tarde. El arreglo costó el doble", { caja: -14_000, fuerza: -5, animo: -3 }),
    c(6, "callaron", "Las vecinas hablaron entre ellas y llegaron juntas a reclamar", { caja: -6_000, confianza: -8 }),
    c(6, "promesa3 ruta", "De lo prometido en tres días, casi todo llegó en cuatro", { confianza: -3 }),
    c(6, "promesa3", "De lo prometido en tres días, la mitad llegó en seis", { confianza: -7, animo: -3 }, "ruta"),
    c(7, "copiaron", `${x.rival} reconoció lo que le copiaron. Hubo que pagarle`, { caja: -7_000, confianza: -4 }),
    c(8, "inspectoraVerdad", "La inspectora vino, revisó su lista y puso un sello verde", { confianza: 3 }),
    c(8, "escondieron simulacro", "La inspectora movió una caja. Solo una. Bajó la multa porque sí sabían cómo salir", { caja: -7_000, confianza: -3 }),
    c(8, "escondieron", "La inspectora movió una caja. Solo una. Hubo multa", { caja: -12_000, confianza: -4 }, "simulacro"),
    c(8, "sobre", "La inspectora trajo el sobre y también a su jefe. Hubo multa", { caja: -16_000, confianza: -9 }),
    c(8, "seguidores", "Se esfumaron los 5,000 seguidores que no existían", { aficion: -5 }),
    c(9, "berthaParche", "El parche de Bertha aguantó hasta hoy", { caja: -9_000, fuerza: -3, animo: -1 }),
    c(9, "betoCallado", "El vecino subió el video del golpe", { confianza: -6, aficion: -1 }),
    c(9, "proveedorBarato", `${x.proveedor} vino por los $18,000 que le debía la tía. Esta vez trajo un abogado`, { caja: -18_000, confianza: -2 }),
    c(10, "pedidoExtra", "La escuela recogió su pedido y pagó", { caja: 15_000, confianza: 2 }),
    c(10, "sinAceite", "Bertha se calentó de más. Se perdió medio día", { caja: -1_500, fuerza: -3 }),
    c(11, "arriesgaron ruta", "Beto se sabía el camino: llegó con frío y con todo completo", { confianza: 3, animo: 3 }),
    c(11, "arriesgaron", `${Transporte} se quedó a medio camino. Beto está bien. Lo que llevaba, no`, { caja: -7_000, fuerza: -7, confianza: -4, animo: -2 }, "ruta"),
    c(11, "horasExtra", "Dos personas del taller se enfermaron de cansancio", { animo: -3, fuerza: -2 }),
    c(11, "sinPapeles", "El material sin papeles se echó a perder. Hubo que tirarlo", { caja: -9_000, fuerza: -5, confianza: -2 }),
    c(12, "sinAdmitir", `La mamá del niño le contó todo a ${x.reportera}`, { aficion: -6, confianza: -11 }),
    c(12, "lista", `${x.rival} supo quién compró su lista de clientes. Hay multa`, { caja: -12_000, confianza: -6 }),
    c(12, "inspectoraVerdad", "Terminaron de arreglar las nueve cosas de la lista", { caja: -5_000 }),
    c(13, "retiroDia", "Apareció otro igual. Era de otro día", { caja: -5_000, confianza: -5 }),
    c(13, "dibujoRobado", `El papá de ${x.nina} puso los dos dibujos juntos. Es el mismo sol`, { aficion: -4, confianza: -9 }),
    c(13, "fiado", "Cerró la tienda a la que le fiaron", { caja: -2_500 }),
    c(14, "dibujoRegalo", `${x.nina} vio su dibujo en la caja y preguntó por qué no dice su nombre`, { confianza: -3 }),
    c(14, "cableViejo", "Al cable de Bertha le salió una chispa. Lupe la apagó con su mandil", { caja: -5_000, fuerza: -6, animo: -3 }, "prestaron"),
    c(14, "cableCinta", "Se despegó la cinta del cable. Bertha estuvo parada dos horas", { fuerza: -2 }, "prestaron"),
    c(14, "tia", "Alguien trabajó toda la noche en el taller. Dejó una taza de café y todo en orden", { fuerza: 5 }),
    // ── La fiesta ──
    c(15, "extrasDebe", "Las horas extra que habían quedado anotadas", { caja: -4_000 }),
    c(15, "entregarAsi", "En plena fiesta salieron los malos. La ciudad pagó menos", { caja: -MULTA, aficion: -4, confianza: -10 }),
    c(15, "masRapido", "La ciudad pagó menos: no quedaron como los de antes", { caja: -MULTA, confianza: -3 }, "entregarAsi"),
    c(15, "giganteGrande maqueta", "Destaparon la pieza gigante y cinco mil personas se callaron", { caja: 22_000, aficion: 10, animo: 5 }),
    c(15, "giganteGrande sobres", "La pieza gigante se ladeó. Redes sacó un sobre y lo contó en vivo, con calma. La gente ayudó a enderezarla", { aficion: 2, confianza: 2 }, "maqueta"),
    c(15, "giganteGrande", "La pieza gigante se ladeó en vivo y nadie sabía qué decir", { aficion: -4, confianza: -4 }, "maqueta sobres"),
    c(15, "giganteSegura", "La pieza gigante aguantó de pie toda la noche", { aficion: 4 }),
    c(15, "giganteNo", "Sin pieza gigante, la ciudad pagó $15,000 menos", { caja: -15_000, aficion: -2 }),
    c(15, "azulGigante", `${Clienta} vio la pieza azul y no pudo hablar`, { confianza: 4 }, "giganteNo"),
    c(15, "azulTodo", `Toda la plaza era azul. ${Clienta} no pudo hablar`, { confianza: 4 }),
    c(15, "discursoReal", "Don Rubén contó lo que salió mal. Nadie sacó el celular", { confianza: 3 }),
    c(15, "discursoLupe", "Lupe habló un minuto. Fue suficiente", { animo: 3 }),
    c(15, "discursoLogros", "Don Rubén dijo que nunca hubo un problema. Los del banco se voltearon a ver", { confianza: -4 }),
    c(15, "seguro", "Se cayó una lámpara, sin golpear a nadie. La pagó el seguro", {}),
    c(15, "sinSeguro", "Se cayó una lámpara, sin golpear a nadie. La pagan ustedes", { caja: -6_000 }),
    c(15, "apartado", "Quien quería media empresa vino por ella. Hubo que regresarle su dinero, y más", { caja: -14_000, confianza: -3 }),
  ];
}

/** Lo que entra a la tienda en un día: más gente si los conocen, más compras si les creen. */
function tienda(e: E, x: Mundo) {
  const barato = tiene(e, "bajaron") && e.dia >= 4 && e.dia < 10, entra = 1_600 + 89 * e.aficion + 49 * e.confianza;
  const precio = Math.round(x.precio * (barato ? 0.65 : 1)), piezas = Math.max(1, Math.round(entra * (barato ? 1.65 : 1) / x.precio));
  return { piezas, precio, venta: piezas * precio, gasto: Math.round(piezas * x.precio * 0.3) };
}
/** Lo que avanza solo el pedido en un día: con el ánimo abajo, el taller va despacio, y la primera semana casi nada. Lo demás lo ponen los minijuegos de cada quien. */
const avance = (e: E) => (e.dia <= 5 ? 1.2 : 3.3) * (0.6 + e.animo / 125);

function noche(e: E, n: LineaNoche[], x: Mundo, cuentas: readonly Cuenta[], acuerdos: readonly Acuerdo[], red: Red) {
  // Lo que nadie se juntó a decidir le cuesta a todos: el taller no sabe qué hacer y espera.
  for (const a of acuerdos) if (a.dia === e.dia && e.acuerdos[a.id]?.cerrado?.como === "nadie") { e.fuerza -= 3; e.confianza = tope(e.confianza - 1); n.push({ texto: `Nadie decidió «${a.asunto}». El taller se quedó esperando` }); }
  const mueve = (texto: string, monto: number) => { e.caja += monto; n.push({ texto, monto }); };
  const t = tienda(e, x), raya = NOMINA + (tiene(e, "lupeAumento") ? 3_000 : 0);
  if (e.dia < DIAS) { mueve(`La tienda: ${t.piezas.toLocaleString("es-MX")} ${x.cosas} a ${x.$(t.precio)}`, t.venta); mueve("Material y luz del día", -t.gasto); }
  // Lo de cada semana.
  if (e.dia % 5 === 3) {
    if (e.dia === 3 && tiene(e, "rentaMentira")) n.push({ texto: "El dueño del local sigue esperando la transferencia" });
    else { const partes = e.dia === 3 && tiene(e, "rentaPartes"); mueve(partes ? "Renta: la primera mitad" : "Renta del local", -(partes ? RENTA / 2 : RENTA)); }
  }
  if (e.dia === 5) {
    if (tiene(e, "nominaMitad")) mueve("Nómina: la mitad", -raya / 2); else if (tiene(e, "nominaTaller")) mueve("Nómina del taller", -(raya - 8_000)); else if (!tiene(e, "nominaNadie")) mueve("Nómina", -raya);
    if (tiene(e, "nominaBanco")) { mueve("El banco les prestó y cobra 10%", MATERIAL); e.deuda += MATERIAL * 1.1; }
  }
  if (e.dia === 6) { mueve("Material para el pedido de la fiesta", -MATERIAL); if (tiene(e, "rentaPartes")) mueve("Renta: la otra mitad", -RENTA / 2); if (tiene(e, "nominaNadie")) mueve("La nómina del viernes, hasta hoy", -raya); }
  if (e.dia === 7 && tiene(e, "proveedorMitad")) mueve(`La otra mitad que se le debía a ${x.proveedor}`, -9_000);
  if (e.dia === 8) {
    if (tiene(e, "nominaMitad")) mueve("La otra mitad de la nómina", -raya / 2); if (tiene(e, "nominaTaller")) mueve("El sueldo que les faltaba a ustedes cinco", -8_000);
    if (tiene(e, "pagoCompleto")) mueve("La cadena de tiendas pagó completo", 30_000); if (tiene(e, "pagoMitad")) mueve("La cadena de tiendas pagó el resto", 13_500);
  }
  if (e.dia === 14) { if (tiene(e, "impuestos")) n.push({ texto: "Los impuestos ya estaban apartados" }); else mueve(tiene(e, "sinImpuestos") ? "Los impuestos, con recargo por no leer el aviso" : "Los impuestos", -(IMPUESTOS + (tiene(e, "sinImpuestos") ? 4_000 : 0))); }
  if (e.dia % 5 === 0 && e.dia > 5) mueve("Nómina", -raya);
  if (e.dia < DIAS) e.fuerza += avance(e); else fiesta(e, mueve, n, x);
  nocheTiki(e, red, n);
  // El entusiasmo y el enojo se van pasando solos. Lo que piensan de ti también: en tres semanas nadie vive de lo que hizo el primer lunes.
  if (e.dia < DIAS) { e.animo = tope(e.animo + (50 - e.animo) * 0.08); for (const j of Object.values(e.jugadores)) { j.jefe = tope(j.jefe + (50 - j.jefe) * SE_PASA); j.equipo = tope(j.equipo + (50 - j.equipo) * SE_PASA); } }
  for (const c of cuentas) {
    if (c.dia !== e.dia || !c.si.every((b) => tiene(e, b)) || c.no?.some((b) => tiene(e, b))) continue;
    if (c.x.caja) mueve(c.texto, c.x.caja); else n.push({ texto: c.texto });
    for (const k of ["aficion", "animo", "confianza"] as const) e[k] = tope(e[k] + (c.x[k] ?? 0));
    e.fuerza += c.x.fuerza ?? 0;
  }
  e.fuerza = Math.max(0, Math.min(100, e.fuerza));
  if (e.caja < 0) { const falta = -e.caja; e.deuda += Math.round(falta * (tiene(e, "credito") ? 1.05 : 1.1)); e.caja = 0; e.confianza = tope(e.confianza - 2); n.push({ texto: `No alcanzó: lo cubrió el banco y cobra ${tiene(e, "credito") ? 5 : 10}%`, monto: falta }); }
  e.deuda = Math.round(e.deuda);
}

function fiesta(e: E, mueve: (texto: string, monto: number) => void, n: LineaNoche[], x: Mundo) {
  e.fuerza = Math.max(0, Math.min(100, e.fuerza + 3));
  const p = pedido(e, x), paga = Math.round(PEDIDO * p.van / p.de / 100) * 100;
  mueve(p.van === p.de ? `Entregaron ${x.piezas(100)}: el pedido completo` : `Entregaron ${p.van.toLocaleString("es-MX")} de ${x.piezas(100)}`, paga);
  if (p.van < p.de * 0.95) { if (tiene(e, "avisaronFalta")) n.push({ texto: "Faltaron, pero ya lo sabían desde el martes. No hubo multa" }); else { mueve("Faltaron y nadie había avisado. Multa", -MULTA); e.confianza = tope(e.confianza - 5); } }
  e.gente = Math.round((2_400 + 30 * e.aficion) / 10) * 10;
  const lleva = tiene(e, "cuantos") ? 1 : tiene(e, "deMas") ? 0.35 : 0.6, puesto = Math.round(e.gente * 4 * lleva * (tiene(e, "mapa") ? 1.2 : 1) / 100) * 100;
  mueve(`El puesto de la fiesta: pasaron ${e.gente.toLocaleString("es-MX")} personas`, puesto);
}
const pedido = (e: E, x: Mundo) => ({ van: Math.round(x.lote * Math.max(0, Math.min(100, e.fuerza)) / 100), de: x.lote });

function compromisos(e: E, x: Mundo): [string, number][] {
  const c: [string, number][] = [], s = Math.ceil(e.dia / 5), hoy = (e.dia - 1) % 5 + 1, raya = NOMINA + (tiene(e, "lupeAumento") ? 3_000 : 0);
  if (hoy <= 3) c.push(["Renta (miércoles)", s === 1 && tiene(e, "rentaPartes") ? RENTA / 2 : RENTA]);
  else if (s === 1 && tiene(e, "rentaMentira")) c.push(["La renta que dijeron que ya iba en camino", RENTA + 1_500]);
  if (s === 1 && tiene(e, "rentaPartes") && hoy > 3) c.push(["La otra mitad de la renta (lunes)", RENTA / 2]);
  c.push(["Nómina (viernes)", raya]);
  if (e.dia <= 6) c.push(["Material para la fiesta (lunes)", MATERIAL]);
  if (e.dia > 5 && e.dia <= 8 && tiene(e, "nominaMitad")) c.push(["La otra mitad de la nómina (miércoles)", raya / 2]);
  if (e.dia > 5 && e.dia <= 8 && tiene(e, "nominaTaller")) c.push(["El sueldo de ustedes cinco (miércoles)", 8_000]);
  if (e.dia > 2 && e.dia <= 7 && tiene(e, "proveedorMitad")) c.push(["La otra mitad del proveedor (martes)", 9_000]);
  if (e.dia > 2 && e.dia <= 9 && tiene(e, "proveedorBarato")) c.push([`Lo que la tía le quedó a deber a ${x.proveedor}`, 18_000]);
  if (e.dia > 10 && tiene(e, "extrasDebe")) c.push(["Las horas extra que quedaron anotadas (viernes)", 4_000]);
  if (e.dia >= 8 && e.dia <= 14 && !tiene(e, "impuestos")) c.push([s === 2 ? "Impuestos (el otro jueves)" : "Impuestos (jueves)", IMPUESTOS]);
  return c;
}

function cierre(e: E, x: Mundo): Cierre {
  const neto = e.caja - e.deuda, vendio = tiene(e, "vendieron");
  const luego = vendio ? `El taller es un estacionamiento. Lupe vende ${x.cosas} en la entrada de su casa. Los sábados hay fila.`
    : tiene(e, "deTodos") ? "Hay ocho nombres en la puerta. Discuten mucho. No se ha ido nadie."
    : tiene(e, "anualNegociado") ? "Siguen abiertos. Cobran a los 15 días y le venden a quien quiera comprar."
    : tiene(e, "anualTal") ? "La ciudad paga a los 60 días. Dos veces tuvieron que pedir prestado. Las cuatro tiendas chicas ahora venden otra cosa."
    : "Siguen abiertos. Cada mes es una aventura. Hasta ahora, cada mes ha salido.";
  const lupe = tiene(e, "lupeJefa") ? `Guardó la carta de ${x.rival} en un cajón. En la puerta ya no se lee bien su nombre, de tanta gente que le toma foto.`
    : tiene(e, "lupeAumento") ? "No quería irse por dinero. En 22 años nadie le había dado las gracias, y solo se lo contó a Operaciones."
    : "Se quedó hasta la fiesta, por Bertha. En 22 años nadie le había dado las gracias, y solo se lo contó a Operaciones.";
  const beto = tiene(e, "betoSeguro") ? "Le enseña a manejar a quien va entrando. La primera lección es que el celular va en el cajón."
    : tiene(e, "betoParado") ? "Iba viendo el celular. Lo contó llorando, y le costó tres semanas volver a verlos a los ojos."
    : "Iba viendo el celular. Se lo contó llorando a Operaciones. Los demás se enteraron por un video.";
  return {
    titulo: vendio ? "Vendieron la empresa" : neto < 0 ? "Siguen abiertos, y debiendo" : e.confianza >= 60 && e.animo >= 50 ? "Tres semanas para presumir" : e.confianza >= 45 ? "Sacaron adelante la empresa" : "Llegaron a la fiesta, pero solos",
    secretos: {
      deportiva: "Lupe dijo que la tía se marea hasta en la bañera.", finanzas: "La renta de la casa del 14, la de enfrente, la pagaba la tía.", patrocinios: `Desde que se fue la tía, alguien compraba ${x.uno} diario, a las 4 en punto.`,
      prensa: "Las postales del Caribe traían el sello de aquí.", operaciones: "Lo que compraban a las 4 lo llevaba un niño a la casa del 14.",
    },
    partido: null, pedido: pedido(e, x),
    cuentos: [
      { de: "La tía Chayo", texto: `Nunca se subió a ningún crucero. Vivía en la casa de enfrente, y cada tarde mandaba por ${x.uno} para ver cómo iban. Quería saber si podían sin ella.${tiene(e, "tia") ? " Operaciones tocó su puerta la noche antes." : ""} Cada quien tenía una pista. ¿Las juntaron?` },
      { de: "Lupe", texto: lupe }, { de: "Beto", texto: beto }, { de: "Un año después", texto: luego },
    ],
  };
}

/**
 * Los textos están escritos en orden: primero lo que cuesta y al final lo fácil. Aquí se revuelven, distinto en cada partida: ni en la
 * pantalla ni en lo que viaja al navegador puede estar siempre en el mismo lugar la opción que conviene, a quién le duele o la frase que sirve.
 */
const tres = <T,>(x: readonly [T, T, T], o: readonly number[]) => o.map((i) => x[i]) as [T, T, T];
function acuerdoRevuelto(semilla: number, a: Acuerdo): Acuerdo {
  const az = dado(semilla, `opciones ${a.id}`), o = revuelve(az, [0, 1, 2]), q = revuelve(az, [0, 1, 2, 3]);
  return { ...a, opciones: tres(a.opciones, o), becario: o.indexOf(a.becario) as 0 | 1 | 2, duele: { quienes: q.map((i) => a.duele.quienes[i]) as [string, string, string, string], por: tres(a.duele.por, o).map((p): Pago => ({ ...p, a: p.a.map((i) => q.indexOf(i)) })) as [Pago, Pago, Pago] } };
}
function diaRevuelto(semilla: number, clave: string, d: Dia): Dia {
  const t = d.tarea, o = revuelve(dado(semilla, `tarea ${clave}`), [0, 1, 2]);
  if (t.opciones) return { ...d, tarea: { ...t, opciones: tres(t.opciones, o), sin: [o.indexOf(1), o.indexOf(2)] } };
  return t.arma ? { ...d, tarea: { ...t, arma: { ...t.arma, frases: revuelve(dado(semilla, `frases ${clave}`), t.arma.frases) } } } : d;
}

export function guionDeEmpresa(semilla: number, empresa: Empresa, nombre: string): Guion {
  const x = mundoDe(empresa, nombre), q = genteDe(x), red = redDe(x, semilla), cuentas = cuentasDe(x), acuerdos = acuerdosDe(x).map((a) => acuerdoRevuelto(semilla, a)), turno = (p: Puesto, dias: readonly Dia[]) => dias.map((d, i) => diaRevuelto(semilla, `${p}${i + 1}`, d)), { m, debe } = EMPIEZA[x.problema];
  return {
    tipo: "empresa", semilla, jefe: q.jefe, dias: DIAS, empieza: m, ...(debe ? { debe } : {}),
    puestos: {
      deportiva: { nombre: "Producto", hace: "Cuida lo que se hace y a quien lo hace" }, finanzas: { nombre: "Finanzas", hace: "Sabe cuánto hay de verdad" }, patrocinios: { nombre: "Ventas", hace: "Consigue clientes y cumple lo que promete" },
      prensa: { nombre: "Redes y prensa", hace: "Cuenta lo que pasa, sin inventar" }, operaciones: { nombre: "Operaciones", hace: "Que todo llegue, funcione y sea seguro" },
    } satisfies Record<Puesto, { nombre: string; hace: string }>,
    barras: { aficion: "Fama", animo: "Ánimo", confianza: "Confianza" }, diario: "El Diario", termina: "Terminó la fiesta", ultimo: `Hoy es ${x.fiesta}`,
    cuenta: `es una empresa inventada que vende ${x.cosas} ${x.en}. La heredó alguien que no sabía nada del negocio y había tres semanas para sacarla adelante.`,
    cuadro: { lugar: empresa.lugar, clima: x.clima, dibujo: x.dibujo, cosas: x.cosas },
    turnos: { deportiva: turno("deportiva", producto(x, q)), finanzas: turno("finanzas", finanzas(x, q)), patrocinios: turno("patrocinios", ventas(x, q)), prensa: turno("prensa", redes(x, q)), operaciones: turno("operaciones", operaciones(x, q)) },
    acuerdos, titulares: titularesDe(x), listas: listasDe(x), problemas: problemasDe(x), pings: pingsDe(),
    taller: (p, dia) => tallerDe(x, semilla, p, dia), visita: (p, dia, casa) => { const w = visitaDe(x, semilla, p, dia, casa); return { ...w, opciones: revuelve(dado(semilla, `asoma ${w.id}`), w.opciones) }; }, tiki: red,
    pedido: (e) => pedido(e, x), noche: (e, n) => noche(e, n, x, cuentas, acuerdos, red), compromisos: (e) => compromisos(e, x), cierre: (e) => cierre(e, x),
  };
}
