/**
 * «Seiscientas veinte sillas» · el primer caso de Nasus Criterio. Inventado completo: la empresa, las personas y los números no existen.
 * Todo lo que hace falta para decidir está en los papeles o lo contesta alguien por teléfono; nada se esconde para hacer trampa.
 *
 * Por dentro: una muestra chica, una fecha encima, gente a la que le conviene una respuesta y alguien que puede salir lastimado. El
 * problema nuevo del final tiene la misma forma con otra ropa. Solo servidor: trae respuestas que se ven después.
 */
import type { Caso } from "./caso";
import { REGLAS } from "./futuros";

export const SILLAS: Caso = {
  id: "sillas", edicion: 1, titulo: "Seiscientas veinte sillas", linea: "Un producto nuevo, dos sillas rotas y tres días para decidir.", dibujo: "silla",
  origen: { tipo: "inventado" }, cierre: { tipo: "modelo", reglas: REGLAS },
  cuando: "Lunes, 10:40 de la mañana",
  eres: "Estás a cargo de la Pausa, la primera silla de oficina de Muebles Ocotal. Ocotal hace mesabancos para escuelas desde hace 22 años, y es la primera vez que vende por internet y con su propio nombre. La idea fue tuya.",
  limite: "Los camiones se cargan el jueves a las 7 de la mañana. Elvira quiere tu respuesta el miércoles a las 12.",
  pregunta: "¿Qué sale el jueves?",
  papeles: [
    { id: "elvira", tipo: "correo", titulo: "Lo que pide la directora", de: "Elvira Montaño", cargo: "Dirección", cuando: "Lunes, 9:15", asunto: "La Pausa", cuerpo: [
      "Irma me pide que pare todo. Rogelio dice que exagera. Los dos me lo dijeron en el mismo pasillo y en voz alta.",
      "No quiero que alguien se lastime en una silla con nuestro nombre. Tampoco quiero pagar la quincena con un préstamo: ya lo hicimos en 2019 y tardamos dos años en salir.",
      "Tú conoces esa silla mejor que yo. Decide y explícamelo el miércoles a las 12. Si lo entiendo, te respaldo, salga como salga."] },
    { id: "prueba", tipo: "hoja", titulo: "La prueba del respaldo", de: "Irma Solís", cargo: "Calidad", cuando: "Viernes, 18:40", renglones: [
      ["Qué se hizo", "Una máquina recarga el respaldo 50,000 veces"], ["A cuánto equivale", "Unos tres años de uso normal"], ["Sillas probadas", "30"], ["Aguantaron", "28"],
      ["Se vencieron", "2: a las 31,200 y a las 43,700"], ["Cómo se vencen", "El respaldo se va de golpe hacia atrás"], ["Calibración de la máquina", "Hace 14 meses. Toca cada 12"]] },
    { id: "chat", tipo: "chat", titulo: "El grupo del lanzamiento", de: "Grupo «Lanzamiento Pausa»", cuando: "Sábado", mensajes: [
      { de: "Irma", hora: "11:02", dice: "Las dos que se vencieron traían pieza de la caja 7B" }, { de: "Rogelio", hora: "11:05", dice: "O sea, dos de treinta. Eso es casi nada" }, { de: "Irma", hora: "11:06", dice: "Es una de cada quince" },
      { de: "Rogelio", hora: "11:07", dice: "En una máquina. Nadie se recarga 50,000 veces" }, { de: "Chuy", hora: "11:30", dice: "Yo le puedo poner un tornillo para que no se recline. Seis minutos por silla. Probé cinco y aguantaron todo" },
      { de: "Rogelio", hora: "11:31", dice: "¿Y qué le digo a quien la compró porque se reclina?" }, { de: "Irma", hora: "11:33", dice: "Que estamos a tiempo" }] },
    { id: "proveedor", tipo: "correo", titulo: "Lo que dice quien hace la pieza", de: "Damián Cota", cargo: "Herrajes Lindero, hace la pieza del respaldo", cuando: "Sábado, 13:20", asunto: "RE: Pieza del respaldo", cuerpo: [
      "Qué pena lo de las dos piezas. Llevamos 12,000 vendidas y tres reclamos. Por lo que me cuentas, su máquina empuja de lado, y así no se sienta nadie.",
      "Si alguna sale mala, te la cambio sin costo. La mano de obra va por su cuenta.",
      "La Pausa les va a salir muy bien. Un abrazo."] },
    { id: "caja", tipo: "hoja", titulo: "La caja, semana por semana", de: "Octavio Rentería", cargo: "Finanzas", cuando: "Lunes, 8:30", renglones: [
      ["En el banco hoy", "$1,450,000"], ["Quincena de 96 personas, semanas 2, 4 y 6", "−$610,000 cada vez"], ["Escuelas que nos deben, semanas 1, 3 y 5", "+$240,000 cada vez"], ["Pedido grande de escuelas, semana 7", "+$2,900,000"]],
      nota: "La preventa de la Pausa fueron $2,108,000. Ya se gastaron $1,300,000 en fabricarlas. Si alguien pide su dinero, sale de lo que hay en el banco." },
    { id: "timbre", tipo: "correo", titulo: "El cliente grande", de: "Rogelio Cantú", cargo: "Ventas", cuando: "Lunes, 8:50", asunto: "Timbre abre en una semana", cuerpo: [
      "De las 620 vendidas, 140 son para Timbre, el centro de llamadas. El próximo lunes abren con 140 personas nuevas. Nadia, de compras, me dijo que si quedan bien nos piden 400 más.",
      "Si les fallamos, compran en otro lado y no regresan. Les di mi palabra.",
      "Y la campaña sale el viernes: $180,000 que ya se pagaron."] },
    { id: "bodega", tipo: "hoja", titulo: "Lo que hay en la bodega", de: "Almacén", cuando: "Lunes, 10:05", renglones: [
      ["Pausas terminadas", "900"], ["Con pieza de la caja 7A", "560"], ["Con pieza de la caja 7B", "340"], ["Vendidas", "620"], ["Cómo saber cuál trae", "La etiqueta debajo del asiento"], ["Abrir, revisar y cerrar una", "4 minutos"]] },
    { id: "venta", tipo: "hoja", titulo: "Lo que leyó quien la compró", de: "La página de venta", cuando: "En línea desde hace seis semanas", renglones: [
      ["Respaldo", "Se reclina hasta 130 grados"], ["Entrega", "Sale el jueves"], ["Si nos atrasamos más de cinco días", "Pides tu dinero y te lo regresamos completo"], ["Garantía", "Tres años en todas las piezas"], ["Precio", "$3,400 con envío"]] },
  ],
  sabes: [
    { id: "dos", texto: "De las 30 sillas que se probaron, se vencieron dos.", clase: "F", porque: "Está en la hoja de Irma, con la vuelta exacta en que se venció cada una." },
    { id: "lado", texto: "La máquina de prueba empuja de lado.", clase: "T", porque: "Lo dice quien vende la pieza, y le conviene. La hoja solo dice que a la máquina ya le toca calibración." },
    { id: "caja_b", texto: "El problema está en la caja 7B.", clase: "I", porque: "Las dos que se vencieron son de ahí, pero la hoja no dice cuántas de cada caja se probaron." },
    { id: "pedirian", texto: "Cuántas personas pedirían su dinero si se atrasa.", clase: "U", porque: "Nadie les ha preguntado." },
    { id: "gastado", texto: "Ya se gastaron $1,300,000 de la preventa.", clase: "F", porque: "Es una cuenta de Octavio: ese dinero ya salió del banco." },
    { id: "tornillo", texto: "Con el tornillo, la silla ya es segura.", clase: "I", porque: "Se probaron cinco y aguantaron. Es una buena señal; para asegurarlo faltan muchas más." },
    { id: "mas", texto: "Timbre va a pedir 400 sillas más.", clase: "T", porque: "Nadia se lo dijo a Rogelio, con un «si quedan bien». Todavía no hay pedido." },
    { id: "lastimadas", texto: "Cuántas personas se lastimarían si salen todas.", clase: "U", porque: "Nadie lo ha calculado. Se puede dar un rango, no un número." },
  ],
  alcanza: 3,
  llamadas: [
    { id: "cuantas", a: "Irma", cargo: "Calidad", pregunta: "¿Cuántas probaste de cada caja?", contesta: "Diecinueve de la 7A y once de la 7B. De la 7A no se venció ninguna. Pero con diecinueve no meto las manos al fuego." },
    { id: "cambio", a: "Damián", cargo: "Herrajes Lindero", pregunta: "¿Le cambiaron algo a la pieza este año?", contesta: "Mmm. Déjame revisarlo con la planta y te hablo." },
    { id: "uso", a: "Nadia", cargo: "Compras en Timbre", pregunta: "¿Cómo van a usar las sillas?", contesta: "Tres turnos, todos los días. Una silla aquí no se enfría." },
    { id: "tarde", a: "Nadia", cargo: "Compras en Timbre", pregunta: "¿Y si llegan tarde o distintas?", contesta: "Tarde me complica: tendría que rentar. Distintas, depende. Lo que no perdono es enterarme el lunes." },
    { id: "devolver", a: "Octavio", cargo: "Finanzas", pregunta: "¿Cuánta gente puede pedir su dinero sin que truene la quincena?", contesta: "Uno de cada seis. De ahí para arriba, la quincena de la semana 6 no sale completa." },
    { id: "quitar", a: "Chuy", cargo: "Planta", pregunta: "¿Alguien puede quitar el tornillo?", contesta: "Con una llave de las que hay en cualquier casa. Y si no sabe por qué está ahí, lo va a quitar." },
    { id: "siente", a: "Paola", cargo: "Diseño", pregunta: "¿Qué se siente cuando se vence?", contesta: "Me pasó en enero con una de muestra. Me agarré de la mesa. Si no hay mesa, te vas para atrás." },
    { id: "campana", a: "Tere", cargo: "Mercadotecnia", pregunta: "¿Se puede mover la campaña?", contesta: "Una vez, hasta tres semanas, si aviso antes del miércoles. Después ese dinero se pierde." },
    { id: "caida", a: "Licenciada Barrera", cargo: "Abogada", pregunta: "¿Qué pasa si alguien se cae?", contesta: "La garantía cubre la silla, no la caída. Y si ya sabían que podía fallar y no avisaron, la conversación es otra." },
  ],
  opciones: [
    { id: "todas", nombre: "Salen las 620 como están", dice: "Se cumple la fecha. Van con sus tres años de garantía.", contraria: "ninguna", objeciones: [
      "Se venció una de cada quince. ¿Eso se lo dirías a quien la va a usar?", "¿Qué harías distinto si la primera silla fuera para alguien de tu casa?", "Si alguien se cae, ¿qué es lo primero que te van a preguntar?"] },
    { id: "tornillo", nombre: "Salen las 620 con el respaldo fijo", dice: "Chuy les pone el tornillo antes del jueves. La pieza se cambia después, en casa de cada quien.", contraria: "ninguna", objeciones: [
      "Chuy probó cinco. ¿Por qué cinco te bastan aquí y treinta no te bastaron allá?", "La gente pagó por una silla que se reclina. ¿Qué les vas a decir?", "Son 620 en una noche. ¿Quién revisa que quedaron bien?"] },
    { id: "una_caja", nombre: "Salen solo las de la caja 7A", dice: "Son 560. A 60 personas les toca esperar.", contraria: "ninguna", objeciones: [
      "¿Cuántas de la 7A se probaron?", "Si de la 7A no se venció ninguna, ¿es porque están bien o porque se probaron pocas?", "¿Cuáles 60 personas esperan, y quién se los dice?"] },
    { id: "ninguna", nombre: "No sale ninguna", dice: "Esperan hasta tener una pieza en la que confíen. Son varias semanas.", contraria: "tornillo", objeciones: [
      "La pieza nueva tampoco se ha probado. ¿Qué te hace confiar en ella?", "Si la quincena sale tarde, ¿a quién le toca?", "¿Qué harías hoy para que esperar no sea lo mismo que no decidir?"] },
  ],
  pesan: ["Que nadie se lastime", "Lo que dice la prueba", "Cumplir la fecha", "La quincena de 96 personas", "El cliente grande", "El nombre de la empresa", "La palabra que ya se dio"],
  cambio: { cuando: "Miércoles, 9:20 de la mañana", dice: "Faltan dos horas y cuarenta minutos para ver a Elvira.", papeles: [
    { id: "doce_mas", tipo: "correo", titulo: "Otra prueba", de: "Irma Solís", cargo: "Calidad", cuando: "Miércoles, 8:05", asunto: "Doce más", cuerpo: ["Anoche probé otras doce, todas de la 7A. Una se venció a las 48,100."] },
    { id: "resorte", tipo: "correo", titulo: "Damián ya revisó", de: "Damián Cota", cargo: "Herrajes Lindero", cuando: "Miércoles, 8:40", asunto: "Te debo una explicación", cuerpo: ["En marzo le cambiamos el resorte a la pieza, en todas las cajas: la 7A y la 7B. Te lo tuve que decir el sábado.", "Te mando 900 de las de antes, sin costo. Llegan en 18 días."] },
    { id: "nadia", tipo: "correo", titulo: "Timbre pregunta", de: "Nadia Ferrer", cargo: "Compras en Timbre", cuando: "Miércoles, 9:02", asunto: "Las sillas", cuerpo: ["Me dice Rogelio que hay «un detalle» con las sillas. ¿Cuál?", "Puedo vivir un mes con sillas que no se reclinan. Lo que no perdono es enterarme después."] },
    { id: "banco", tipo: "correo", titulo: "El préstamo", de: "Octavio Rentería", cargo: "Finanzas", cuando: "Miércoles, 9:15", asunto: "El banco dijo que sí", cuerpo: ["Nos prestan $600,000. Se pagan en un año y cuestan $84,000. Hay que firmar hoy antes de las cinco.", "Sin eso, si regresamos mucho dinero, alguna quincena sale tarde."] },
  ] },
  ajustes: [
    { id: "avisar", pregunta: "¿Qué les dices a quienes ya pagaron?", opciones: [{ id: "todo", texto: "Lo que salió en la prueba, con números" }, { id: "parte", texto: "Que hubo un ajuste, sin decir cuál" }, { id: "nada", texto: "Nada, salvo que pregunten" }] },
    { id: "parar", pregunta: "Se vence la primera silla en casa de alguien. ¿Qué haces?", opciones: [{ id: "todo", texto: "Paro todo y recojo las demás" }, { id: "cambio", texto: "Cambio esa y reviso qué pasó" }, { id: "espero", texto: "Espero a ver si se repite" }] },
    { id: "banco", pregunta: "¿Firmas el préstamo?", opciones: [{ id: "si", texto: "Sí" }, { id: "no", texto: "No" }] },
  ],
  equipo: ["Yo", "Elvira, dirección", "Irma, calidad", "Chuy, planta", "Rogelio, ventas", "Octavio, finanzas", "Damián, proveedor"],
  plazos: ["Hoy", "Mañana", "Esta semana", "Antes de un mes"],
  correo: { para: "Las 620 personas que ya pagaron", dice: "Les llega hoy en la tarde. Es lo único que van a saber de lo que pasó." },
  nuevo: { titulo: "Tu tía firma hoy", dibujo: "pan", cuerpo: [
      "Tu tía tiene una panadería y quiere abrir otra. Ya encontró local. El dueño le dijo que por ahí pasan 900 personas al día y que hay alguien más interesado: o firma hoy o se lo renta a la otra persona.",
      "Tu prima preguntó en la calle: 19 de 22 personas dijeron que sí comprarían.",
      "El depósito es de $85,000, la mitad de lo que tu tía tiene ahorrado. Te pregunta qué hace."],
    opciones: [{ id: "firma", texto: "Que firme hoy" }, { id: "antes", texto: "Que pida algo antes de firmar" }, { id: "no", texto: "Que no firme" }],
    fijate: ["Las 900 personas las contó quien quiere rentar.", "Son 22 personas, y decir «sí compraría» no cuesta nada.", "La prisa la pone quien gana con ella.", "Entre firmar y no firmar hay algo: apartar con poco, pedir dos días o ir a contar gente."] },
  guion: {
    sala: { minutos: 5, di: "Este caso es inventado y nadie se sabe el final, tampoco yo. Primero deciden a solas y luego se platica. No hay una opción correcta; sí hay razones mejores y peores.", pregunta: [] },
    decide: { minutos: 30, di: "Lean, llamen y decidan sin comentar. Lo que se cuenten ahora le quita fuerza al debate.", pregunta: [], fijate: "Quién escoge sus llamadas para confirmar lo que ya pensaba y quién para ponerlo en duda.",
      deAUno: { di: "Lee, llama y decide sin comentarme nada. Lo platicamos en cuanto termines.", fijate: "Si escoge sus llamadas para confirmar lo que ya pensaba o para ponerlo en duda." } },
    debate: { minutos: 20, di: "Primero cada quien explica la decisión de su pareja, no la suya, hasta que le digan «sí, eso es». Después hablan todos.", pregunta: ["¿Qué sabes tú que los demás no saben?", "¿A quién le cae encima lo que decidiste?", "¿Qué tendría que pasar para que te arrepientas?"], fijate: "Quién usa un dato, quién pregunta y quién le da la razón a otra persona.",
      deAUno: { di: "Dime por qué alguien con buenas razones escogería lo contrario que tú. Después te contesto, y te voy a llevar la contraria.", pregunta: ["¿Qué sabes que no venga en los papeles?", "¿A quién le cae encima lo que decidiste?", "¿Qué tendría que pasar para que te arrepientas?"], fijate: "Llévale la contraria aunque pienses igual. Mira si usa un dato, si pregunta y si reconoce cuando tienes razón." } },
    cambia: { minutos: 20, di: "Son las 9:20 del miércoles y llegaron cuatro mensajes. Léanlos completos antes de hablar.", pregunta: ["¿Esto cambia la decisión o solo la forma de hacerla?", "¿Qué le dirías a Nadia en una sola frase?"], fijate: "Cambiar de opción no vale más que sostenerla. Lo que cuenta es la razón.",
      deAUno: { di: "Son las 9:20 del miércoles y llegaron cuatro mensajes. Léelos completos antes de hablar." } },
    futuros: { minutos: 15, di: "Esto es un cálculo con reglas nuestras, no lo que habría pasado. Sirve para separar dos cosas: decidir bien y que salga bien.", pregunta: ["¿Alguien decidió bien y le salió mal?", "¿Qué movió más el resultado: lo que salió o lo que se dijo?"], fijate: "En el problema nuevo, quién hace las mismas preguntas sin que nadie se las recuerde.",
      deAUno: { pregunta: ["¿En cuáles decidiste bien y salió mal?", "¿Qué movió más el resultado: lo que salió o lo que se dijo?"], fijate: "En el problema nuevo, si hace las mismas preguntas sin que se las recuerdes." } },
    cierre: { minutos: 10, di: "Cada quien tiene su hoja con todo lo que hizo. La evaluación la llenan personas.", pregunta: ["¿Qué te llevas de lo que dijo alguien más?"],
      deAUno: { di: "Tu hoja trae todo lo que hiciste. La evaluación la llenan personas.", pregunta: ["¿Qué te llevas de lo que te contesté?"] } },
  },
};
