/**
 * El guion de «La distribuidora»: tres semanas para ordenar un negocio que lleva 18 años trabajando de memoria y entregar el pedido más
 * grande de su historia. Une los textos con las cuentas de cada noche y con el tráiler del último día. Puro y sin IA: con la misma semilla
 * y la misma empresa sale igual. Entra y sale el mismo dinero que en `empresa.ts`, para que las dos cuesten lo mismo de sacar adelante.
 */
import { dado, revuelve, tope } from "./azar";
import { asuntoRevuelto } from "./bandeja";
import { DIAS, acuerdoRevuelto, avance, cobraHoy, cubreElBanco, cuenta, diaRevuelto, mueveCaja, nadieDecidio, seVaPasando, tiene, type Cuenta, type Mueve } from "./empresa-motor";
import { Mayus } from "./empresa-mundo";
import { acuerdosDeD } from "./distribuidora-acuerdos";
import { atencion } from "./distribuidora-atencion";
import { bandejaDeD } from "./distribuidora-bandeja";
import { compras } from "./distribuidora-compras";
import { finanzasD } from "./distribuidora-finanzas";
import { genteD, mundoDeD, type Distribuidora, type EncargoId, type MundoD } from "./distribuidora-mundo";
import { reparto } from "./distribuidora-reparto";
import { listasDeD, pingsDeD, pizarronDe, problemasDeD } from "./distribuidora-sucesos";
import { tallerDeD } from "./distribuidora-talleres";
import { ventasD } from "./distribuidora-ventas";
import { visitaDeD } from "./distribuidora-visitas";
import type { Medidas, Puesto } from "./futbol";
import type { Acuerdo, Cierre, Dia, Guion, LineaNoche } from "./guion";
import type { Semana } from "./semana";

const RENTA = 12_000, SUELDOS = 38_000, FABRICA = 21_000, IMPUESTOS = 5_000, PEDIDO = 80_000, MULTA = 10_000;
type E = Semana;
const num = (n: number) => n.toLocaleString("es-MX");

/** Cómo la encuentran se nota desde el primer día. */
const EMPIEZA: Record<EncargoId, { m: Medidas; debe?: number }> = {
  cartera: { m: { caja: 74_000, aficion: 46, animo: 50, confianza: 50 }, debe: 24_000 },
  clientes: { m: { caja: 66_000, aficion: 16, animo: 52, confianza: 50 } },
  enojados: { m: { caja: 66_000, aficion: 44, animo: 48, confianza: 24 } },
  desorden: { m: { caja: 46_000, aficion: 42, animo: 50, confianza: 50 } },
  cansados: { m: { caja: 64_000, aficion: 44, animo: 22, confianza: 48 } },
};

function cuentasDe(x: MundoD): Cuenta[] {
  const c = cuenta;
  return [
    c(3, "mezclaron", `Abrieron sus pedidos y traían cajas de ${x.p[1]} que nadie pidió. Regresaron casi todas`, { caja: -2_000, confianza: -6, aficion: -2 }),
    c(4, "sinFactura", "Las cajas sin factura venían medio vacías. Se tiró casi la mitad", { caja: -4_000, confianza: -2, fuerza: -3 }),
    c(4, "fabricaNadie", "La fábrica mandó otro camión. Cobró todo, y el viaje doble", { caja: -20_000, fuerza: -2 }),
    c(5, "automatico", "El mensaje automático les dijo «va en camino» a nueve que ya habían cancelado", { aficion: -3, confianza: -4 }),
    c(5, "nueveDeDiez", "Un cliente pegó sus notas junto al letrero. Nueve de cada diez llegaron tarde", { confianza: -4 }),
    c(5, "rentaMentira", "El dueño de la bodega vino por su renta, con recargo", { caja: -13_500, confianza: -2 }),
    c(5, "sinContar", "Se vendieron cajas que no existían. Hubo que comprarlas caras en otro lado", { caja: -14_000, fuerza: -5, animo: -3 }),
    c(6, "callaron", "Los once clientes hablaron entre ellos. Llamaron todos el mismo día", { caja: -6_000, confianza: -8 }),
    c(6, "promesa24 ruta", "De lo prometido en 24 horas, casi todo llegó en 30", { confianza: -3 }),
    c(6, "promesa24", "De lo prometido en 24 horas, la mitad llegó al tercer día", { confianza: -7, animo: -3 }, "ruta"),
    c(7, "subieronCallado", "Compararon la nota de hoy con la del mes pasado. Seis clientes pidieron su diferencia", { caja: -7_000, confianza: -4 }),
    c(8, "visitaVerdad", "La licenciada leyó las nueve cosas de la lista y firmó abajo: «Enterada»", { confianza: 3 }),
    c(8, "escondieron plan", "La licenciada abrió la cortina. Preguntó qué hacen si se descompone un camión, y eso sí lo sabían", { caja: -7_000, confianza: -3 }),
    c(8, "escondieron", "La licenciada abrió la cortina. Van a descontar las tarimas golpeadas", { caja: -12_000, confianza: -4 }, "plan"),
    c(8, "soloEntrada", "La licenciada pidió ver el fondo. Van a mandar a alguien a revisar, y lo pagan ustedes", { caja: -16_000, confianza: -9 }),
    c(8, "siguientes", "Los diez que eran «el siguiente» se lo contaron a sus conocidos", { aficion: -5 }),
    c(9, "contaronPoco", "Del fondo salieron cajas aplastadas. Nadie las había contado", { caja: -9_000, fuerza: -3, animo: -1 }),
    c(9, "candado", "La cámara nueva grabó ocho horas de gente que ya no platica", { animo: -6, aficion: -1 }),
    c(9, "sinFactura", "El ingeniero Salas vino por los $18,000 de la vez pasada. Esta vez trajo un abogado", { caja: -18_000, confianza: -2 }),
    c(10, "urgente", "El pedido urgente llegó completo y lo pagaron en la puerta", { caja: 15_000, confianza: 2 }),
    c(10, "sinConteo", "En el pasillo que no se contó faltaban cajas. Se perdió medio día buscándolas", { caja: -1_500, fuerza: -3 }),
    c(11, "arriesgaron ruta", "Toño se sabía el camino y no bajó por ninguna cuesta. Llegó con frío y con todo completo", { confianza: 3, animo: 3 }),
    c(11, "arriesgaron", "La camioneta vieja acabó en una jardinera. Toño está bien. Las cajas, no", { caja: -7_000, fuerza: -7, confianza: -4, animo: -2 }, "ruta"),
    c(11, "horasExtra", "Dos personas del almacén se enfermaron de cansancio", { animo: -3, fuerza: -2 }),
    c(11, "compraronDoble", `Cayó ${x.tormenta} sobre las cajas del patio`, { caja: -9_000, fuerza: -5, confianza: -2 }),
    c(12, "cadenaPrimero", "Los doce que se quedaron sin surtir ya saben a quién se le entregó", { aficion: -6, confianza: -11 }),
    c(12, "lista", "Los del Valle supieron quién compró su lista de clientes. Hay multa", { caja: -12_000, confianza: -6 }),
    c(12, "visitaVerdad", "Terminaron de arreglar las nueve cosas de la lista", { caja: -5_000 }),
    c(13, "repartieron", "A medias no le alcanzó a nadie. Cinco clientes compraron en otro lado", { caja: -5_000, confianza: -5 }),
    c(13, "cuadernoRobado", "Chela vio su dibujo en la página 4. En la portada no está su nombre", { animo: -9, confianza: -3 }),
    c(13, "efectivo", "La lonchera con el dinero de la semana no aparece", { caja: -2_500 }),
    c(14, "bonoCallado", "Chela dejó el bono en el escritorio, con una nota: «No sé de qué es»", { animo: -3 }),
    c(14, "tonoFuera", "Toño regresó al patio. Nadie supo qué decirle", { animo: -3 }),
    c(14, "montacargasIgual", "El montacargas se quedó a media subida, con una tarima arriba", { caja: -5_000, fuerza: -6, animo: -3 }, "ayudaronValle"),
    c(14, "montacargasGrasa", "El montacargas estuvo parado dos horas. Se cargó a mano", { fuerza: -2 }, "ayudaronValle"),
    c(14, "ayudaronValle", "Los del Valle mandaron su montacargas, con todo y quien lo maneja", { animo: 1 }),
    c(14, "olmo", "Anoche llegó un señor con bastón y tres vecinos. Armaron cajas sentados, y muy derechitas", { fuerza: 5 }),
    // ── El día del tráiler ──
    c(15, "valesDebe", "Los recibos que los choferes habían pagado de su bolsa", { caja: -4_000 }),
    c(15, "entregarAsi", "La licenciada abrió una de las cajas de hasta atrás. Luego abrió otra. Pagó menos", { caja: -MULTA, aficion: -4, confianza: -10 }),
    c(15, "sinRevisar", "Salieron cajas con menos piezas. Grupo Candil pagó menos", { caja: -MULTA, confianza: -3 }, "entregarAsi"),
    c(15, "arranqueCaro prueba", "El sistema nuevo aguantó el día más pesado del año. Cinco clientes quieren pedir por ahí", { caja: 22_000, aficion: 10, animo: 5 }),
    c(15, "arranqueCaro sobres", "El sistema nuevo se cayó a las nueve. Atención sacó un sobre y avisó antes de que preguntaran", { aficion: 2, confianza: 2 }, "prueba"),
    c(15, "arranqueCaro", "El sistema nuevo se cayó a las nueve y nadie sabía qué decirles a los clientes", { aficion: -4, confianza: -4 }, "prueba sobres"),
    c(15, "enParalelo", "El papel y el sistema dijeron lo mismo todo el día", { aficion: 4 }),
    c(15, "papel", "En papel, sesenta cajas se armaron dos veces", { caja: -15_000, aficion: -2 }),
    c(15, "devolucionElla", "Doña Elvira vino a ver salir el tráiler. Trajo pan y sus lentes nuevos", { confianza: 4 }),
    c(15, "devolucionTodos", "Doña Elvira llegó con pan para los catorce", { confianza: 4 }),
    c(15, "chemaEquipo", "Don Chema vino con su bastón. Los catorce lo saludaron por su nombre", { animo: 3 }),
    c(15, "chemaSolo", "Don Chema vino con su bastón. Don Rubén por fin lo presentó", { animo: 3 }),
    c(15, "chemaCallado", "El contador Peña encontró las cajas borradas. Preguntó tres veces", { confianza: -4 }),
    c(15, "seguro", "Al tráiler se le reventó una llanta en la carretera. Las cajas que se cayeron las pagó el seguro", {}),
    c(15, "sinSeguro", "Al tráiler se le reventó una llanta en la carretera. Las cajas que se cayeron las pagan ustedes", { caja: -6_000 }),
    c(15, "prestamo", "Quien les prestó sin papeles vino por su dinero, y pidió más", { caja: -14_000, confianza: -3 }),
  ];
}

/** Lo que dejan las rutas en un día: más pedidos si tienen clientela, más grandes si les creen. Casi todo se va en comprar las cajas y llevarlas. */
function rutas(e: E, x: MundoD) {
  const deja = (1_600 + 89 * e.aficion + 49 * e.confianza) * 0.7 * (tiene(e, "noSubieron") && e.dia >= 4 ? 0.9 : 1);
  const cajas = Math.max(1, Math.round(deja / 0.32 / x.precio)), venta = cajas * x.precio;
  return { cajas, venta, cuestan: Math.round(venta * 0.68) };
}
const sueldos = (e: E) => SUELDOS + (tiene(e, "pagaExtra") ? 3_000 : 0);
const pedido = (e: E, x: MundoD) => ({ van: Math.round(x.lote * Math.max(0, Math.min(100, e.fuerza)) / 100), de: x.lote });

function noche(e: E, n: LineaNoche[], x: MundoD, cuentas: readonly Cuenta[], acuerdos: readonly Acuerdo[]) {
  nadieDecidio(e, n, acuerdos, "La bodega");
  const mueve = mueveCaja(e, n), paga = sueldos(e), d = e.dia;
  if (d < DIAS) { const r = rutas(e, x); mueve(`Las rutas: ${num(r.cajas)} cajas a ${x.$(x.precio)}`, r.venta); mueve("Comprar esas cajas y llevarlas", -r.cuestan); }
  // Lo de cada semana.
  if (d % 5 === 3) {
    if (d === 3 && tiene(e, "rentaMentira")) n.push({ texto: "El dueño de la bodega sigue esperando la transferencia" });
    else { const partes = d === 3 && tiene(e, "rentaPartes"); mueve(partes ? "Renta: la primera mitad" : "Renta de la bodega", -(partes ? RENTA / 2 : RENTA)); }
  }
  if (d === 5) {
    if (tiene(e, "nominaMitad")) mueve("Los sueldos: la mitad", -paga / 2); else if (!tiene(e, "nominaNadie")) mueve("Los sueldos", -paga);
    if (tiene(e, "nominaBanco")) { mueve("El banco les prestó y cobra 10%", FABRICA); e.deuda += FABRICA * 1.1; }
  }
  if (d === 6) {
    if (tiene(e, "fabricaEspera")) n.push({ texto: "La fábrica espera el adelanto. El camión también" }); else mueve("El adelanto a la fábrica para el pedido grande", -FABRICA);
    if (tiene(e, "rentaPartes")) mueve("Renta: la otra mitad", -RENTA / 2); if (tiene(e, "nominaNadie")) mueve("Los sueldos del viernes, hasta hoy", -paga);
  }
  if (d === 7 && tiene(e, "fabricaMitad")) mueve("La otra mitad que se le debía a la fábrica", -9_000);
  if (d === 8) {
    if (tiene(e, "nominaMitad")) mueve("La otra mitad de los sueldos", -paga / 2);
    if (tiene(e, "fabricaEspera")) { mueve("El adelanto a la fábrica, con recargo. El camión llegó dos días tarde", -(FABRICA + 1_500)); e.fuerza -= 2; e.confianza = tope(e.confianza - 1); }
    if (tiene(e, "esperaronRuiz")) mueve("Casa Ruiz pagó completo", 30_000); if (tiene(e, "ruizMitad")) mueve("Casa Ruiz pagó el resto", 13_500);
  }
  if (d === 14) { if (tiene(e, "impuestos")) n.push({ texto: "Los impuestos ya estaban apartados" }); else mueve(tiene(e, "sinImpuestos") ? "Los impuestos, con recargo por no leer el aviso" : "Los impuestos", -(IMPUESTOS + (tiene(e, "sinImpuestos") ? 4_000 : 0))); }
  if (d % 5 === 0 && d > 5) mueve("Los sueldos", -paga);
  if (d < DIAS) e.fuerza += avance(e); else sale(e, mueve, n, x);
  seVaPasando(e); cobraHoy(e, n, cuentas, mueve); cubreElBanco(e, n);
}

/** El viernes a las ocho: el tráiler se lleva lo que haya, y las rutas de siempre salen igual. */
function sale(e: E, mueve: Mueve, n: LineaNoche[], x: MundoD) {
  e.fuerza = Math.max(0, Math.min(100, e.fuerza + 3));
  const { van, de } = pedido(e, x), venta = van * x.precio, queda = Math.round(PEDIDO * van / de / 100) * 100;
  mueve(van === de ? `Grupo Candil pagó ${num(van)} cajas: el pedido completo` : `Grupo Candil pagó ${num(van)} de ${num(de)} cajas`, venta);
  mueve("Lo que se le debía a la fábrica por esas cajas", -(venta - queda));
  if (van < de * 0.95) { if (tiene(e, "avisaronFalta")) n.push({ texto: "Faltaron cajas, pero lo sabían desde el martes. No hubo multa" }); else { mueve("Faltaron cajas y nadie había avisado. Multa", -MULTA); e.confianza = tope(e.confianza - 5); } }
  const antes = tiene(e, "adelantaron"), igual = tiene(e, "comoSiNada"), cabe = tiene(e, "anden") || tiene(e, "ensayo");
  mueve(antes ? "Las rutas de hoy salieron desde ayer" : igual ? "Las rutas de hoy: casi todas se quedaron en el patio" : "Las rutas de hoy, con los camiones que se pudo", Math.round((2_400 + 30 * e.aficion) * 4 * (antes ? 1 : igual ? 0.35 : 0.6) * (cabe ? 1.2 : 1) / 100) * 100);
}

function compromisos(e: E): [string, number][] {
  const c: [string, number][] = [], s = Math.ceil(e.dia / 5), hoy = (e.dia - 1) % 5 + 1, paga = sueldos(e), espera = tiene(e, "fabricaEspera");
  if (hoy <= 3) c.push(["Renta de la bodega (miércoles)", s === 1 && tiene(e, "rentaPartes") ? RENTA / 2 : RENTA]);
  else if (s === 1 && tiene(e, "rentaMentira")) c.push(["La renta que dijeron que ya iba en camino", RENTA + 1_500]);
  if (s === 1 && tiene(e, "rentaPartes") && hoy > 3) c.push(["La otra mitad de la renta (lunes)", RENTA / 2]);
  c.push(["Los sueldos (viernes)", paga]);
  if (e.dia <= 6 && !espera) c.push(["El adelanto a la fábrica (lunes)", FABRICA]);
  if (e.dia > 5 && e.dia <= 8 && espera) c.push(["El adelanto a la fábrica, con recargo (miércoles)", FABRICA + 1_500]);
  if (e.dia > 5 && e.dia <= 8 && tiene(e, "nominaMitad")) c.push(["La otra mitad de los sueldos (miércoles)", paga / 2]);
  if (e.dia > 2 && e.dia <= 7 && tiene(e, "fabricaMitad")) c.push(["La otra mitad de la fábrica (martes)", 9_000]);
  if (e.dia > 2 && e.dia <= 9 && tiene(e, "sinFactura")) c.push(["Lo que se le debe a la fábrica de la vez pasada", 18_000]);
  if (e.dia > 10 && tiene(e, "valesDebe")) c.push(["Los recibos que pagaron los choferes (viernes)", 4_000]);
  if (e.dia >= 8 && e.dia <= 14 && !tiene(e, "impuestos")) c.push([s === 2 ? "Impuestos (el otro jueves)" : "Impuestos (jueves)", IMPUESTOS]);
  return c;
}

function cierre(e: E, x: MundoD): Cierre {
  const neto = e.caja - e.deuda, uno = tiene(e, "soloCandil");
  const luego = uno ? `Todos los camiones llevan el mismo letrero. ${Mayus(x.las)} les compran a los del Valle. Un martes, Grupo Candil avisó que el mes que entra va a pedir la mitad.`
    : tiene(e, "mitadCandil") ? "La mitad es de Grupo Candil. La otra mitad son 164 clientes, y todos tienen nombre en la lista."
    : tiene(e, "contratoNegociado") ? "Grupo Candil paga a los 30 días y nadie pasa al último. Ya son cinco camiones. A la vieja la jubilaron con todo y pastel."
    : tiene(e, "contratoTal") ? `Grupo Candil paga a los 60 días. Dos veces tuvieron que pedir prestado. Once ${x.clientes} ya les compran a los del Valle.`
    : "Siguen abiertos. Cada lunes se cuentan las cajas. Cuadran.";
  const chela = tiene(e, "cuadernoChela") ? "Da el curso para quien va entrando. La primera lección es contar dos veces. Su hija ya tiene un ejemplar, con dedicatoria."
    : tiene(e, "bonoCallado") ? "El dibujo de la página 4 lo hizo cuando esperaba a su hija. Solo se lo contó a Compras. El cuaderno número 16 ya no lo presta."
    : tiene(e, "cuadernoRobado") ? "El dibujo de la página 4 lo hizo cuando esperaba a su hija. Solo se lo contó a Compras. Ahora hay cuarenta copias, y en ninguna está su nombre."
    : "El dibujo de la página 4 lo hizo cuando esperaba a su hija. Solo se lo contó a Compras. En la portada del manual sigue el espacio en blanco.";
  return {
    titulo: uno ? "Se quedaron con un solo cliente" : neto < 0 ? "Siguen abiertos, y debiendo" : e.confianza >= 60 && e.animo >= 50 ? "Tres semanas para presumir" : e.confianza >= 45 ? "Sacaron adelante la distribuidora" : "Salió el tráiler, pero cada quien por su lado",
    secretos: {
      deportiva: "Las cajas faltaban de tres en tres, y quien se las llevaba dejaba barrido.", finanzas: "El Cliente 001 pagó diez cajas por adelantado el primer día. Con eso se compró el primer camión.",
      patrocinios: "Un sábado vieron a Don Rubén con gorra, en la camioneta vieja, y se agachó.", prensa: "Un señor llamaba cada lunes para dar las gracias por «lo del sábado».", operaciones: "La camioneta vieja amanecía los lunes con 22 kilómetros de más, una cobija y un termo.",
    },
    partido: null, pedido: pedido(e, x),
    cuentos: [
      { de: "Don Rubén y don Chema", texto: `Nadie robaba. Hace 18 años, don Chema le pagó diez cajas antes de recibirlas, y con eso Don Rubén dio el enganche de su primer camión. Ahora don Chema no puede caminar bien, y cada sábado Don Rubén le lleva tres. No lo anotó para no apenarlo.${tiene(e, "olmo") ? " Reparto tocó su puerta la tarde antes." : ""} Cada quien tenía una pista. ¿Las juntaron?` },
      { de: "Chela", texto: chela },
      { de: "El pizarrón", texto: `Era Toño. Llega a las cinco, cuando no hay nadie, y escribe lo que de día no se anima a decir.${tiene(e, "tonoFuera") ? " El día que amaneció en blanco fue porque ustedes lo mandaron a su casa." : ""} Sabía lo de las cajas y prefirió que le echaran la culpa.` },
      { de: "Un año después", texto: luego },
    ],
  };
}

export function guionDeDistribuidora(semilla: number, d: Distribuidora, nombre: string): Guion {
  const x = mundoDeD(d, nombre), q = genteD(x), cuentas = cuentasDe(x), acuerdos = acuerdosDeD(x).map((a) => acuerdoRevuelto(semilla, a)), { m, debe } = EMPIEZA[x.problema], bandeja = bandejaDeD(x, q).map((a) => asuntoRevuelto(semilla, a));
  /** Lo que le falta a un pendiente y sabe otro puesto: le llega ese mismo día, con sus mensajes. */
  const sabe = (p: Puesto, dia: number) => bandeja.flatMap((a) => (a.dia === dia && a.toca?.p === p ? [{ de: a.toca.de, texto: a.toca.sabe }] : []));
  const turno = (p: Puesto, dias: readonly Dia[]) => dias.map((y, i) => diaRevuelto(semilla, `${p}${i + 1}`, { ...y, notas: [...y.notas, ...sabe(p, i + 1)] }));
  return {
    tipo: "distribuidora", semilla, jefe: q.jefe, dias: DIAS, empieza: m, ...(debe ? { debe } : {}),
    puestos: {
      deportiva: { nombre: "Compras y almacén", hace: "Sabe qué hay, qué falta y quién lo cuida" }, finanzas: { nombre: "Finanzas y cobranza", hace: "Sabe cuánto hay de verdad y quién debe" }, patrocinios: { nombre: "Ventas", hace: "Consigue clientes y cumple lo que promete" },
      prensa: { nombre: "Atención a clientes", hace: "Contesta cuando algo sale mal, y también cuando sale bien" }, operaciones: { nombre: "Reparto", hace: "Que todo llegue completo, a tiempo y sin sustos" },
    } satisfies Record<Puesto, { nombre: string; hace: string }>,
    barras: { aficion: "Clientela", animo: "Ánimo", confianza: "Confianza" }, diario: "El Pizarrón", termina: "Salió el tráiler", ultimo: "Hoy sale el pedido de Grupo Candil",
    cuenta: `es una distribuidora inventada que les lleva ${x.cosas} a ${x.las} ${x.de}. Llevaba 18 años trabajando de memoria, y había tres semanas para ordenarla y entregar su pedido más grande.`,
    cuadro: { lugar: d.lugar, clima: x.clima, dibujo: x.dibujo, cosas: "cajas", bodega: true },
    turnos: { deportiva: turno("deportiva", compras(x, q)), finanzas: turno("finanzas", finanzasD(x, q)), patrocinios: turno("patrocinios", ventasD(x, q)), prensa: turno("prensa", atencion(x, q)), operaciones: turno("operaciones", reparto(x, q)) },
    acuerdos, bandeja, titulares: pizarronDe(x), listas: listasDeD(x), problemas: problemasDeD(x), pings: pingsDeD(x),
    taller: (p, dia) => tallerDeD(x, semilla, p, dia), visita: (p, dia, casa) => { const w = visitaDeD(x, semilla, p, dia, casa); return { ...w, opciones: revuelve(dado(semilla, `asoma ${w.id}`), w.opciones) }; },
    pedido: (e) => pedido(e, x), noche: (e, n) => noche(e, n, x, cuentas, acuerdos), compromisos, cierre: (e) => cierre(e, x),
  };
}
