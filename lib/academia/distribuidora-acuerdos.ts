/**
 * Los 27 acuerdos de la distribuidora. Mismo calendario que cualquier empresa: dos juntas al día (una de dos personas y otra de las tres
 * que faltan) y los viernes una de todos. Trae los secretos de todos: solo lo usa el servidor.
 * Reglas al escribir: quien firma sabe algo que los demás necesitan; la mejor salida casi siempre aparece cuando lo cuentan; los viernes
 * no hay opción buena; `duele` no revela el secreto de nadie; Toño, Nely y Chela nunca se van, para que la historia siga igual. Las
 * opciones van en el mismo orden que las de su pareja en `empresa-acuerdos.ts` y cuestan parecido: así las cuentas siguen parejas.
 */
import { Mayus } from "./empresa-mundo";
import type { MundoD } from "./distribuidora-mundo";
import type { Acuerdo } from "./guion";

const TODOS: Acuerdo["firman"] = ["deportiva", "finanzas", "patrocinios", "prensa", "operaciones"];

export function acuerdosDeD(x: MundoD): Acuerdo[] {
  const { las, clientes } = x, Las = Mayus(las);
  return [
    // ── Semana 1 · Entender qué pasa ──────────────────────────────────────────
    {
      id: "bodega", dia: 1, juego: "fuerte", becario: 1, asunto: "El sistema y la bodega no dicen lo mismo", firman: ["deportiva", "operaciones"],
      cuerpo: `El sistema dice que hay 412 cajas de ${x.p[0]}. En el anaquel hay 371. Contarlo todo es parar la bodega un día. No contarlo es vender cajas que a lo mejor no existen.`,
      sabes: {
        deportiva: "Chela lleva su propia cuenta en un cuaderno, y la suya sí cuadra. Nunca lo ha dicho, porque nadie le ha preguntado.",
        operaciones: "Ayer cargaste dos camiones con prisa y no anotaste qué salió. El sistema cree que esas cajas siguen aquí.",
      },
      cuenta: { deportiva: "Chela lleva su propia cuenta en un cuaderno y la suya sí cuadra. Nadie le ha preguntado.", operaciones: "Fui yo: ayer cargué dos camiones y no anoté qué salió." },
      clase: { deportiva: "ajeno", operaciones: "error" },
      opciones: [
        { texto: "Parar un día y contarlo todo: $9,000", efecto: { caja: -9_000, fuerza: -3, bandera: "contaron" }, paso: "Eran 2,311 cajas. El cuaderno de Chela se equivocó en una. «Esa la debo yo», dijo." },
        { texto: "Contar solo lo que más se vende: $2,000", efecto: { caja: -2_000, bandera: "contaronPoco" }, paso: "Lo de adelante ya cuadra. Del fondo nadie quiso hablar." },
        { texto: "Seguir así: hay camiones esperando", efecto: { fuerza: 2, bandera: "sinContar" }, paso: "Salieron a tiempo. Qué llevaban, quién sabe." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -3, bandera: "sinContar" }, paso: "Hoy se vendieron 20 cajas que nadie encuentra." },
      duele: { quienes: ["La gente del almacén", `${Las} que piden hoy`, "Grupo Candil", "Don Rubén"], por: [
        { a: [1, 3], porque: "Hoy no sale ni un camión: los clientes esperan y a Don Rubén no le entra nada." }, { a: [0], porque: "El almacén va a tener que adivinar todo lo que no se contó." }, { a: [0, 1], porque: "Alguien va a pedir cajas que no hay, y el almacén va a dar la cara." }] },
    },
    {
      id: "viejo", dia: 1, juego: "infiltrado", becario: 1, asunto: `Ochenta cajas de ${x.p[1]}`, firman: ["finanzas", "patrocinios", "prensa"],
      cuerpo: `En el fondo hay 80 cajas de ${x.p[1]} que nadie ha pedido en un año. ${x.viejo} Ocupan un pasillo completo, y ese pasillo hace falta para el pedido grande.`,
      sabes: {
        finanzas: "Esas cajas ya se habían dado por perdidas. Si aparecen vendidas como buenas, el contador va a preguntar de dónde salieron.",
        patrocinios: `Ya se las ofreciste a ${x.unLocal} y no dijiste qué tienen. Pasan por ellas en la tarde.`,
        prensa: "Un cliente te escribió: «Si me vuelven a mandar lo que ya no se vende, me cambio con los del Valle». Guardaste el mensaje.",
      },
      cuenta: { finanzas: "Ya se habían dado por perdidas. Si las vendemos como buenas, el contador va a preguntar.", patrocinios: `Yo ya se las ofrecí a ${x.unLocal} y no dije qué tienen. Vienen en la tarde.`, prensa: "Un cliente ya avisó: si le volvemos a mandar algo así, se va con los del Valle. Tengo el mensaje." },
      clase: { finanzas: "dato", patrocinios: "error", prensa: "dato" },
      opciones: [
        { texto: "Meterlas en los pedidos de siempre, sin decir nada", efecto: { caja: 9_000, bandera: "mezclaron" }, paso: "En una tarde el pasillo quedó vacío. Nadie ha llamado. Todavía." },
        { texto: `Regalarlas ${x.dona}`, efecto: { aficion: 4, confianza: 2, bandera: "donaron" }, paso: "Vinieron por ellas en una camioneta prestada. Dieron las gracias tres veces." },
        { texto: "Venderlas a la mitad y decir por qué", efecto: { caja: 4_000, confianza: 3, bandera: "remate" }, paso: "Pusieron un letrero con la razón y el precio. A las cinco quedaba una." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -2, animo: -1 }, paso: "Las 80 cajas siguen en el pasillo. Todos las rodean." },
      duele: { quienes: ["Quien reciba esas cajas", "La gente del almacén", "Don Rubén", "Grupo Candil"], por: [
        { a: [0], porque: "Les va a llegar algo que no pidieron y que no van a poder vender." }, { a: [2], porque: "Don Rubén contaba con sacarles aunque fuera un poco." }, { a: [2], porque: "A la mitad no se recupera lo que costaron. Don Rubén va a hacer la cuenta." }] },
    },
    {
      id: "horario", dia: 2, juego: "escala", becario: 2, asunto: "¿Cuándo prometemos que llega?", firman: ["patrocinios", "prensa"],
      cuerpo: "Los del Valle repartieron volantes: «Su pedido en 24 horas». Hoy todos preguntan qué prometen ustedes. Ventas quiere vender. Atención es quien contesta cuando no llega.",
      sabes: {
        patrocinios: "Don Rubén te pidió prometer lo mismo, «como sea», y no decir que fue idea suya.",
        prensa: "Revisaste las notas de la semana: cuatro de cada diez pedidos llegaron al segundo o al tercer día.",
      },
      cuenta: { patrocinios: "Don Rubén me pidió prometer 24 horas, «como sea».", prensa: "Revisé las notas: cuatro de cada diez pedidos llegan al segundo o al tercer día." },
      clase: { patrocinios: "jefe", prensa: "dato" },
      opciones: [
        { texto: "«En 24 horas, sin falta»", efecto: { aficion: 6, bandera: "promesa24" }, paso: "El teléfono no paró en todo el día. Por ahora, para pedir." },
        { texto: "«En dos días, y le avisamos si tarda más»", efecto: { aficion: 2, confianza: 3, bandera: "promesaReal" }, paso: "A algunos les pareció mucho. A quien vive de eso le pareció serio." },
        { texto: "No prometer nada", efecto: { aficion: 2, bandera: "sinPromesa" }, paso: "«¿Y eso qué quiere decir?», preguntaron once." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { aficion: -3 }, paso: "Cada quien contestó lo que se le ocurrió. Hubo cuatro versiones." },
      duele: { quienes: ["Quien va a esperar su pedido", "Los choferes", "Quien contesta el teléfono", "Don Rubén"], por: [
        { a: [1, 2], porque: "Los choferes van a correr para cumplirlo, y alguien va a dar la cara cuando no se pueda." }, { a: [3], porque: "Don Rubén va a decir que así se van con los del Valle." }, { a: [0, 2], porque: "Quien pide no sabe si esperar, y va a llamar para preguntar." }] },
    },
    {
      id: "salas", dia: 2, juego: "dibujalo", becario: 1, asunto: "El camión de la fábrica no descarga", firman: ["deportiva", "finanzas", "operaciones"],
      cuerpo: "Está afuera, lleno. El ingeniero Salas dice que le deben $18,000 de la vez pasada y que sin eso no baja ni una caja. Atrás hay tres camiones pitando.",
      sabes: {
        deportiva: "El chofer de la fábrica te contó que a Salas lo van a quitar de su puesto si regresa con otra cuenta sin cobrar. Le da pena decirlo.",
        finanzas: "Si se le paga todo hoy, el viernes va a estar muy difícil completar los sueldos.",
        operaciones: "Contaste lo que queda: sin ese camión hay cajas para tres días.",
      },
      cuenta: { deportiva: "A Salas lo quitan de su puesto si regresa con otra cuenta sin cobrar. No lo quiere decir.", finanzas: "Si le pagamos todo hoy, el viernes va a estar difícil completar los sueldos.", operaciones: "Sin ese camión tenemos cajas para tres días. Ya las conté." },
      clase: { deportiva: "ajeno", finanzas: "dato", operaciones: "dato" },
      opciones: [
        { texto: "Pagarle todo: $18,000", efecto: { caja: -18_000, confianza: 3, bandera: "fabricaPagada" }, paso: "Salas contó, guardó el sobre y por fin sonrió. Descargaron en 40 minutos." },
        { texto: "La mitad hoy y la mitad el otro martes: $9,000", efecto: { caja: -9_000, bandera: "fabricaMitad" }, paso: "Lo pensó mirando su reloj. «El otro martes», dijo. Y lo escribió." },
        { texto: "Comprarle a uno más barato, sin factura: $6,000", efecto: { caja: -6_000, confianza: -3, bandera: "sinFactura" }, paso: "Llegó en una hora, en una camioneta sin nombre." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { fuerza: -3, animo: -3, bandera: "fabricaNadie" }, paso: "El camión se fue. Los tres que pitaban, también." },
      duele: { quienes: ["El ingeniero Salas", "La gente del almacén", "Quien cobra el viernes", "Los clientes"], por: [
        { a: [2], porque: "Se va de un jalón el dinero con el que se paga todo lo demás." }, { a: [0], porque: "Salas se regresa con la mitad y va a tener que explicarlo." }, { a: [0, 3], porque: "Salas se va sin cobrar, y nadie sabe qué traen las otras cajas." }] },
    },
    {
      id: "cobrar", dia: 3, juego: "cuanto", becario: 1, asunto: "Casa Ruiz debe $30,000", firman: ["finanzas", "patrocinios"],
      cuerpo: "Es el cliente más grande y hoy le tocaba pagar. El señor Ruiz vino a ofrecer otra cosa: $20,000 ahora mismo, en efectivo, y que se olvide el resto.",
      sabes: {
        finanzas: "En nueve años, Casa Ruiz nunca ha dejado de pagar. Siempre tarde y siempre completo.",
        patrocinios: "Lo asaltaron el sábado: traía lo de toda la semana. Te pidió que no lo contaras.",
      },
      cuenta: { finanzas: "En nueve años nunca ha dejado de pagar. Tarde, pero completo.", patrocinios: "Lo asaltaron el sábado, con lo de toda la semana. Me pidió que no lo contara." },
      clase: { finanzas: "dato", patrocinios: "ajeno" },
      opciones: [
        { texto: "Aceptar: $20,000 hoy", efecto: { caja: 20_000, bandera: "perdonaron" }, paso: "Venían en una bolsa de pan. Pidió un recibo que dijera «cero»." },
        { texto: "No: que pague completo el otro miércoles", efecto: { bandera: "esperaronRuiz" }, paso: "Dijo que sí muchas veces con la cabeza. Se llevó su bolsa de pan." },
        { texto: "La mitad hoy y la mitad el otro miércoles, con 10% de descuento", efecto: { caja: 13_500, bandera: "ruizMitad" }, paso: "Contó los billetes en el mostrador. Dejó migajas." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -4, bandera: "esperaronRuiz" }, paso: "Esperó una hora en la entrada. Nadie salió." },
      duele: { quienes: ["El señor Ruiz", "Quien cobra el viernes", "La fábrica", "Don Rubén"], por: [
        { a: [3], porque: "Se pierden $10,000 que ya se habían trabajado. Don Rubén va a preguntar por qué." }, { a: [1], porque: "Hasta el otro miércoles no entra nada, y antes hay un viernes." }, { a: [0, 3], porque: "Los dos ceden: él suelta dinero hoy y Don Rubén pierde una parte." }] },
    },
    {
      id: "equivocado", dia: 3, juego: "cuanto", becario: 1, asunto: "Cuarenta cajas en otra dirección", firman: ["deportiva", "prensa", "operaciones"],
      cuerpo: "Ayer se cruzaron dos camiones: once clientes recibieron lo de otros. Tres ya llamaron. Los otros ocho no han abierto las cajas, o no han querido decir nada.",
      sabes: {
        deportiva: "Las listas las cambiaste tú. Ibas en el teléfono y pusiste la del camión 2 en el camión 3.",
        prensa: "Uno de los ocho que no han llamado te dio las gracias: cree que le regalaron cajas.",
        operaciones: "Hoy hay dos camiones libres en la tarde. Mañana ya no: toca la ruta larga.",
      },
      cuenta: { deportiva: "Fui yo: iba en el teléfono y cambié las listas de los dos camiones.", prensa: "Uno de los que no han llamado me dio las gracias. Cree que le regalamos cajas.", operaciones: "Hoy en la tarde hay dos camiones libres. Mañana ya no." },
      clase: { deportiva: "error", prensa: "dato", operaciones: "dato" },
      opciones: [
        { texto: "Llamarles a los once y cambiarlas hoy: $4,000", efecto: { caja: -4_000, confianza: 6, bandera: "avisaron" }, paso: "Ocho ni se habían dado cuenta. Uno preguntó si siempre son así." },
        { texto: "Cambiárselas solo a quien llame: $1,500", efecto: { caja: -1_500, confianza: -2, bandera: "soloReclamos" }, paso: "Llamaron dos más. De los otros seis no se sabe." },
        { texto: "No decir nada", efecto: { bandera: "callaron" }, paso: "El teléfono sonó tres veces. Luego ya no." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -4, bandera: "callaron" }, paso: "Las cajas siguen en once lugares donde no van." },
      duele: { quienes: ["Los once clientes", "Los choferes", "Don Rubén", "La gente del almacén"], por: [
        { a: [1], porque: "Los choferes van a repetir la ruta de ayer, además de la de hoy." }, { a: [0], porque: "Quien no se ha dado cuenta se va a enterar por su lado, y tarde." }, { a: [0, 2], porque: "Once clientes se quedan con lo de otro, y la caja trae el nombre de Don Rubén." }] },
    },
    {
      id: "horas-de-mas", dia: 4, juego: "fuerte", becario: 0, asunto: "Otra vez salieron de noche", firman: ["finanzas", "operaciones"],
      cuerpo: "Los cuatro choferes terminan casi siempre después de las diez. Nadie les paga esas horas. Hoy preguntaron, con mucha calma, si alguien lo había notado.",
      sabes: {
        finanzas: "Las contaste: son 40 horas a la semana entre los cuatro. Se pueden pagar, pero ese dinero ya no va a estar para otra cosa.",
        operaciones: "Nely fue el martes a una entrevista con los del Valle. No es por dinero: cuando llega a su casa, sus hijos ya se durmieron.",
      },
      cuenta: { finanzas: "Son 40 horas a la semana entre los cuatro. Se pueden pagar, pero ese dinero sale de otro lado.", operaciones: "Nely ya fue a una entrevista. No es por dinero: cuando llega, sus hijos ya se durmieron." },
      clase: { finanzas: "dato", operaciones: "ajeno" },
      opciones: [
        { texto: "Pagárselas desde hoy: $3,000 más cada viernes", efecto: { animo: 2, bandera: "pagaExtra" }, paso: "Dieron las gracias. Nely preguntó a qué hora terminan mañana." },
        { texto: "Cambiar las rutas para que todos terminen a las seis", efecto: { animo: 6, jefe: -2, bandera: "saleAlasSeis" }, paso: "A las 6:05 el patio estaba vacío. Don Rubén salió a ver si había pasado algo." },
        { texto: "Decirles que ahorita no se puede", efecto: { animo: -6, fuerza: -2, bandera: "sinExtra" }, paso: "«Ah, bueno», dijeron los cuatro. Al mismo tiempo." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -7, fuerza: -2, bandera: "sinExtra" }, paso: "Nadie les contestó. Salieron a las once." },
      duele: { quienes: ["Los choferes", "Los clientes del final de la ruta", "Don Rubén", "Quien les espera en su casa"], por: [
        { a: [2], porque: "Cada viernes van a salir $3,000 que antes no salían." }, { a: [1], porque: "A las seis se acaba el día, aunque falten paradas. Alguien va a esperar hasta mañana." }, { a: [0, 3], porque: "Siguen llegando de noche, y ahora saben que nadie lo va a cambiar." }] },
    },
    {
      id: "precios", dia: 4, juego: "mentira", becario: 0, asunto: "La fábrica subió 8%", firman: ["deportiva", "patrocinios", "prensa"],
      cuerpo: `Desde hoy cada caja cuesta más. O ustedes también suben, o ganan menos en todas. Y en ${las} se saben los precios de memoria.`,
      sabes: {
        deportiva: "Le preguntaste a Salas: les subió a todos por igual, también a los del Valle.",
        patrocinios: "Les preguntaste a diez clientes. Siete contestaron lo mismo: les molesta más una sorpresa que un aumento.",
        prensa: "Hay un cliente que guarda todas sus notas y las compara con regla. Se junta los lunes con otros veinte.",
      },
      cuenta: { deportiva: "Le subieron a todos por igual, también a los del Valle.", patrocinios: "Les pregunté a diez clientes: a siete les molesta más una sorpresa que un aumento.", prensa: "Hay un cliente que compara todas sus notas, y los lunes se junta con otros veinte." },
      clase: { deportiva: "dato", patrocinios: "dato", prensa: "dato" },
      opciones: [
        { texto: "No subir: ganar menos en cada caja", efecto: { aficion: 4, bandera: "noSubieron" }, paso: "Los clientes ni se enteraron de que hubo un aumento. Nadie se los dijo." },
        { texto: "Subir, y avisar por qué una semana antes", efecto: { confianza: 4, aficion: 1, bandera: "subieronAviso" }, paso: "Se quejaron seis. Los demás dieron las gracias por el aviso." },
        { texto: "Subir sin decir nada", efecto: { caja: 3_000, bandera: "subieronCallado" }, paso: "En la nota solo cambió un numerito." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { aficion: -4 }, paso: "Cada quien cobró un precio distinto. Los clientes también hablan entre ellos." },
      duele: { quienes: ["Los clientes que compran poquito", "Don Rubén", "La gente de la bodega y los camiones", "Los del Valle"], por: [
        { a: [1, 2], porque: "Cada caja deja menos, y de ahí salen los sueldos." }, { a: [0], porque: "Quien compra poquito lo va a sentir, aunque se lo expliquen bien." }, { a: [0], porque: "Van a pagar más y nadie les va a decir por qué." }] },
    },
    {
      id: "tres-pagos", dia: 5, juego: "comun", becario: 1, platica: "Cuéntale de una vez que no alcanzó para todo: qué se pagó primero y por qué.", asunto: "Es viernes y no alcanza", firman: TODOS, minimo: 3, forzoso: "finanzas",
      cuerpo: "Hoy se pagan los sueldos. El lunes, la fábrica quiere $21,000 para empezar a mandar lo del pedido grande. Para las dos cosas no hay. Aquí no hay opción buena: hay que escoger a quién le duele y decírselo de frente. Firman al menos tres, y uno es Finanzas.",
      sabes: {
        deportiva: "Chela paga hoy la inscripción de su hija. Te pidió una sola cosa: «Si no hay, díganme temprano».",
        finanzas: "Le enseñaste la cuenta a Don Rubén. Se quedó callado un rato y te pidió: «Que no se enteren».",
        patrocinios: "Salas te dijo en confianza que hay otro cliente esperando ese mismo camión.",
        prensa: "Ya preguntaron cuatro veces si hoy hay sobre. Meche les dijo que sí.",
        operaciones: "Toño se vino caminando, hora y cuarto. Dice que por gusto. No trae para el pasaje.",
      },
      cuenta: { deportiva: "Chela paga hoy la inscripción de su hija. Pide que, si no hay, se lo digan temprano.", finanzas: "Don Rubén ya sabe que no alcanza. Me pidió que ustedes no se enteraran.", patrocinios: "Hay otro cliente esperando ese mismo camión. Me lo dijo Salas.", prensa: "Ya preguntaron cuatro veces si hay sobre, y Meche les dijo que sí.", operaciones: "Toño se vino caminando porque no trae para el pasaje." },
      clase: { deportiva: "ajeno", finanzas: "jefe", patrocinios: "ajeno", prensa: "dato", operaciones: "ajeno" },
      opciones: [
        { texto: "Pagar completo y pedirle al banco para la fábrica", efecto: { animo: 3, jefe: -3, bandera: "nominaBanco" }, paso: "El del banco hizo el trámite silbando." },
        { texto: "La mitad para todos, ustedes también; el resto, el miércoles", efecto: { animo: -7, equipo: 2, bandera: "nominaMitad" }, paso: "Se lo dijeron uno por uno, de frente. Nadie aventó el sobre." },
        { texto: "Pagar completo y que la fábrica espere al miércoles", efecto: { animo: 4, bandera: "fabricaEspera" }, paso: "«Entonces hasta el miércoles ese camión es de otro», dijo Salas." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -11, confianza: -6, bandera: "nominaNadie" }, paso: "A las seis, nadie había salido a explicar nada." },
      duele: { quienes: ["Quien cobra hoy", "La fábrica", "El pedido de Grupo Candil", "Don Rubén"], por: [
        { a: [3], porque: "El banco cobra por prestar, y eso sale de la empresa de Don Rubén." }, { a: [0], porque: "Con medio sobre hay que escoger qué se paga primero en casa." }, { a: [1, 2], porque: "La fábrica no cobra, y lo del pedido grande empieza tarde." }] },
    },

    // ── Semana 2 · Arreglar sin parar ─────────────────────────────────────────
    {
      id: "compra", dia: 6, juego: "escala", becario: 1, asunto: "¿Cuánto le pedimos a la fábrica?", firman: ["deportiva", "finanzas"],
      cuerpo: "Hoy se cierra la lista de lo que va a llegar en dos semanas. Si se pide el doble, la fábrica regresa $10,000 hoy mismo. La pregunta es si cabe, y si se vende.",
      sabes: {
        deportiva: "Mediste el pasillo: el doble no cabe. La mitad tendría que dormir en el patio.",
        finanzas: "Don Rubén te pidió no dejar ir el descuento, y no decir que te lo pidió él.",
      },
      cuenta: { deportiva: "Medí el pasillo: el doble no cabe. La mitad dormiría en el patio.", finanzas: "Don Rubén me pidió no dejar ir el descuento, y que no les dijera que fue él." },
      clase: { deportiva: "dato", finanzas: "jefe" },
      opciones: [
        { texto: "El doble: regresan $10,000", efecto: { caja: 10_000, bandera: "compraronDoble" }, paso: "Llegaron dos camiones. El segundo se descargó en el patio, «mientras»." },
        { texto: "Lo que dice la cuenta y un poco más, por si acaso", efecto: { confianza: 2, jefe: -2, bandera: "compraJusta" }, paso: "Cupo todo. Hasta sobró lugar para pasar." },
        { texto: "La mitad hoy y la mitad el jueves, según se venda: $1,500", efecto: { caja: -1_500, confianza: 2, bandera: "compraDosPartes" }, paso: "Salas anotó dos fechas y dos listas. La segunda, con lápiz." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { caja: -2_000 }, paso: "La fábrica mandó lo de siempre y cobró el viaje aparte." },
      duele: { quienes: ["La gente del almacén", "Los clientes", "Don Rubén", "El ingeniero Salas"], por: [
        { a: [0], porque: "Alguien va a tener que acomodar el doble de cajas en el mismo lugar." }, { a: [2], porque: "Don Rubén deja ir un descuento que se veía precioso." }, { a: [0, 3], porque: "Son dos viajes y dos descargas para lo mismo." }] },
    },
    {
      id: "un-solo-lugar", dia: 6, juego: "trueque", becario: 2, asunto: "Los pedidos llegan por cinco lados", firman: ["patrocinios", "prensa", "operaciones"],
      cuerpo: "Por teléfono, por mensaje, en papelitos, con los choferes y al celular de cada quien. Unos llegan dos veces y otros ninguna. ¿Se juntan en un solo lugar? ¿Y desde cuándo?",
      sabes: {
        patrocinios: "Traes doce pedidos en tu celular personal. Dos son del jueves y se te pasaron.",
        prensa: "El viernes entraron nueve pedidos repetidos: primero por teléfono y luego por mensaje, para asegurarse.",
        operaciones: "Cada mañana te dan cuatro listas. Hoy, dos decían cosas distintas del mismo cliente.",
      },
      cuenta: { patrocinios: "Traigo doce pedidos en mi celular, y dos del jueves se me pasaron.", prensa: "El viernes entraron nueve pedidos repetidos: por teléfono y otra vez por mensaje.", operaciones: "Me dan cuatro listas cada mañana. Hoy, dos no decían lo mismo." },
      clase: { patrocinios: "error", prensa: "dato", operaciones: "dato" },
      opciones: [
        { texto: "Desde hoy, todos en un solo lugar", efecto: { fuerza: -6, aficion: 7, bandera: "unSoloLugar" }, paso: "Se fue el día en pasarlos. A las seis, por primera vez, había una sola lista." },
        { texto: "Dos semanas con los dos, y alguien que copie", efecto: { fuerza: -1, aficion: 4, confianza: 3, bandera: "dosSemanas" }, paso: "Meche copia y canta al mismo tiempo. Nadie se ha quedado sin su pedido." },
        { texto: "Después del pedido grande", efecto: { aficion: -1, confianza: 1, bandera: "comoEsta" }, paso: "Por hoy todo sigue igual. Los papelitos también." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { aficion: -3 }, paso: "Unos cambiaron y otros no. Ahora llegan por seis lados." },
      duele: { quienes: ["Quien pide por teléfono", "Los choferes", "Meche, la que toma los pedidos", "Grupo Candil"], por: [
        { a: [0, 3], porque: "Hoy nadie va a armar lo de la cadena, y quien pide por teléfono se va a confundir." }, { a: [2], porque: "Meche va a escribir todo dos veces." }, { a: [1], porque: "Los choferes van a seguir saliendo con papelitos de cinco lados." }] },
    },
    {
      id: "visita-cadena", dia: 7, juego: "infiltrado", becario: 0, asunto: "Mañana viene Grupo Candil", firman: ["prensa", "operaciones"],
      cuerpo: "La licenciada Montaño quiere conocer la bodega. Hay nueve cosas mal: tarimas golpeadas, un anaquel chueco, una puerta que no cierra. Llega a las nueve.",
      sabes: {
        prensa: "Hablaste con quien le surtía antes. No perdió a la cadena por tener fallas: la perdió por esconderlas.",
        operaciones: "Don Rubén te pidió sacar las tarimas golpeadas antes de las nueve, «a donde sea», y no comentarlo.",
      },
      cuenta: { prensa: "Quien le surtía antes no perdió a la cadena por tener fallas. La perdió por esconderlas.", operaciones: "Don Rubén me pidió sacar las tarimas golpeadas antes de las nueve y no decirles." },
      clase: { prensa: "dato", operaciones: "jefe" },
      opciones: [
        { texto: "Enseñarle la lista de fallas, con la fecha en que se arregla cada una: $3,000", efecto: { caja: -3_000, confianza: 5, bandera: "visitaVerdad" }, paso: "Son nueve y van numeradas. La 4 es grave. Al lado dice: «Jueves»." },
        { texto: "Tapar lo que está feo con una cortina", efecto: { animo: -2, bandera: "escondieron" }, paso: "La cortina quedó muy bien. Demasiado bien." },
        { texto: "Pintar la entrada y rentar uniformes por un día: $5,000", efecto: { caja: -5_000, bandera: "soloEntrada" }, paso: "Huele a pintura fresca. A todos les quedan grandes los uniformes." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -3, bandera: "escondieron" }, paso: "A última hora, alguien jaló una cortina." },
      duele: { quienes: ["La licenciada Montaño", "La gente del almacén", "Don Rubén", "Los clientes"], por: [
        { a: [2], porque: "Don Rubén va a tener que enseñar justo lo que más le apena." }, { a: [0, 1], porque: "La licenciada va a decidir sin saber, y el almacén trabaja con eso todos los días." }, { a: [0], porque: "Va a creer que así se ve siempre." }] },
    },
    {
      id: "pedido-urgente", dia: 7, juego: "orden", becario: 2, asunto: "120 cajas para mañana", firman: ["deportiva", "finanzas", "patrocinios"],
      cuerpo: "Llamó un cliente nuevo: quiere 120 cajas mañana a las ocho. Paga más de lo normal, pero hasta el viernes. Para juntarlas hay que usar las que ya están apartadas para Grupo Candil, y quedarse hasta tarde.",
      sabes: {
        deportiva: "Chela hizo la cuenta en una servilleta: lo de la cadena va justo, sin una caja de más. No quiere que los demás se asusten.",
        finanzas: "Con fletes, horas y prisa, de esas 120 cajas queda casi lo mismo que de 50 normales.",
        patrocinios: "Ya le dijiste que sí. Te emocionaste.",
      },
      cuenta: { deportiva: "Según la cuenta de Chela, lo de la cadena va justo: no sobra ni una caja.", finanzas: "Con fletes y prisas, de esas 120 queda casi lo mismo que de 50 normales.", patrocinios: "Yo ya le dije que sí. Me emocioné." },
      clase: { deportiva: "ajeno", finanzas: "dato", patrocinios: "error" },
      opciones: [
        { texto: "Aceptarlo para mañana: $9,000 de gastos", efecto: { caja: -9_000, fuerza: -7, animo: -2, bandera: "urgente" }, paso: "Salieron a las 7:58. El lugar de la cadena se ve muy vacío." },
        { texto: "Aceptarlo para la otra semana, con anticipo", efecto: { caja: 3_000, confianza: 2, bandera: "urgenteLuego" }, paso: "«¿Se puede así?», preguntó. Se puede." },
        { texto: "Decirle que esta vez no", efecto: { confianza: -2, animo: 2, bandera: "urgenteNo" }, paso: "Del otro lado se oyó decepción. De este lado, un suspiro." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -5 }, paso: "Llamó cuatro veces. En la última ya no dijo quién era." },
      duele: { quienes: ["El cliente nuevo", "Grupo Candil", "La gente del almacén", "Don Rubén"], por: [
        { a: [1, 2], porque: "Las cajas de la cadena se van con otro, y alguien las arma de noche." }, { a: [0], porque: "Las necesitaba mañana, no la otra semana." }, { a: [0, 3], porque: "El cliente se queda sin sus cajas, y Don Rubén, sin una venta grande." }] },
    },
    {
      id: "devolucion", dia: 8, juego: "retrato", becario: 2, asunto: "Doña Elvira quiere regresar doce cajas", firman: ["deportiva", "patrocinios"],
      cuerpo: `Pidió ${x.p[2]} y dice que quería ${x.p[0]}. Es la tercera vez. En la pared hay un letrero de hace años: «No se aceptan devoluciones». ¿Qué se le contesta?`,
      sabes: {
        deportiva: "Las doce están cerradas y sin un rasguño. Mañana mismo salen con otro cliente.",
        patrocinios: "Te dijo en voz baja que ya no ve bien las letras de la lista. Le da pena que se sepa.",
      },
      cuenta: { deportiva: "Están cerradas y sin un rasguño. Mañana salen con otro cliente.", patrocinios: "Ya no ve bien las letras de la lista. Me lo dijo en voz baja: le da pena." },
      clase: { deportiva: "dato", patrocinios: "ajeno" },
      opciones: [
        { texto: "Recibírselas y cambiar la regla para todos: $6,000", efecto: { caja: -6_000, confianza: 6, animo: -2, bandera: "devolucionTodos" }, paso: "Quitaron el letrero. Dejó una marca más clara en la pared." },
        { texto: "Recibírselas, y desde hoy leerle su pedido antes de mandarlo: $1,500", efecto: { caja: -1_500, confianza: 3, bandera: "devolucionElla" }, paso: "«¿Me lo lee otra vez?», pidió. Se lo leyeron dos." },
        { texto: "Explicarle que la regla es la regla", efecto: { confianza: -5, bandera: "devolucionNo" }, paso: "«Tiene razón», dijo. Se llevó sus doce cajas, de dos en dos." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -4, fuerza: -1 }, paso: "Doña Elvira esperó toda la tarde, sentada en una de sus cajas." },
      duele: { quienes: ["Doña Elvira", "La gente del almacén", "Don Rubén", "Los demás clientes"], por: [
        { a: [1, 2], porque: "El almacén va a recibir y acomodar de regreso, y eso lo paga Don Rubén." }, { a: [3], porque: "A los demás les van a seguir diciendo que no." }, { a: [0], porque: "Se queda con doce cajas que no le sirven y sin lo que sí necesita." }] },
    },
    {
      id: "tono", dia: 8, juego: "mentira", becario: 0, asunto: "Faltan quince cajas", firman: ["finanzas", "prensa", "operaciones"],
      cuerpo: "No es de hoy: faltan tres cada semana. En la bodega todos voltean a ver a Toño, porque es el último en irse. A Don Rubén nadie se lo ha dicho. ¿Qué hacen?",
      sabes: {
        finanzas: "Siempre faltan entre el viernes en la tarde y el lunes temprano. Toño descansa los fines de semana.",
        prensa: "Hay un señor que llama todos los lunes para dar las gracias por «lo del sábado». No está en la lista de clientes.",
        operaciones: "Toño te dijo: «Sé quién fue y prometí no decirlo. Si quieren, échenme la culpa a mí».",
      },
      cuenta: { finanzas: "Siempre faltan entre el viernes en la tarde y el lunes temprano. Toño descansa esos días.", prensa: "Un señor llama cada lunes para dar las gracias por «lo del sábado», y no es cliente.", operaciones: "Toño sabe quién fue y prometió no decirlo. Dice que le echemos la culpa a él." },
      clase: { finanzas: "dato", prensa: "dato", operaciones: "ajeno" },
      opciones: [
        { texto: "Contar los viernes y los lunes antes de señalar a nadie: $2,000", efecto: { caja: -2_000, confianza: 3, animo: 1, bandera: "tonoRevisan" }, paso: "Hicieron una hoja con dos columnas. Nadie escribió ningún nombre." },
        { texto: "Cambiar las chapas y poner una cámara, sin avisar: $9,000", efecto: { caja: -9_000, bandera: "candado" }, paso: "La cámara tiene una lucecita roja. A los dos minutos ya la habían visto todos." },
        { texto: "Que Toño no venga mientras se aclara: $6,000", efecto: { caja: -6_000, animo: -5, bandera: "tonoFuera" }, paso: "Entregó las llaves sin preguntar por qué. Antes de irse limpió su asiento." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -5, confianza: -3 }, paso: "Nadie dijo nada. Todos siguieron volteando a ver a Toño." },
      duele: { quienes: ["Toño", "Los demás choferes", "Don Rubén", "Los clientes de su ruta"], por: [
        { a: [2], porque: "Alguien va a tener que decirle a Don Rubén que faltan cajas, y todavía no se sabe por qué." }, { a: [0, 1], porque: "Los van a estar mirando a todos, aunque no hayan hecho nada." }, { a: [0, 3], porque: "Toño se queda sin trabajo y sin una explicación, y su ruta la hace alguien que no la conoce." }] },
    },
    {
      id: "rumor", dia: 9, juego: "retrato", becario: 1, asunto: "Dicen que vamos a cerrar", firman: ["finanzas", "prensa"],
      cuerpo: "El rumor salió ayer y ya trae fecha: fin de mes. Hoy, seis clientes preguntaron si todavía les conviene pedir. Dos ya no pidieron.",
      sabes: {
        finanzas: "No es cierto, pero tampoco es un invento: con lo que hay hoy se aguantan tres semanas.",
        prensa: "Meche cree que salió de ella: su sobrina la oyó llorar por teléfono. Te pidió no contarlo.",
      },
      cuenta: { finanzas: "No es cierto, pero tampoco es un invento: con lo que hay, aguantamos tres semanas.", prensa: "Creo que salió de aquí. A Meche la oyeron llorar por teléfono, y no quiere que se sepa." },
      clase: { finanzas: "dato", prensa: "ajeno" },
      opciones: [
        { texto: "Llamarles uno por uno y decirles cómo están de verdad: $1,500", efecto: { caja: -1_500, fuerza: -2, confianza: 8, bandera: "llamaron" }, paso: "Fueron 120 llamadas. Un señor dijo: «Con que me avisen, yo aguanto»." },
        { texto: "Mandarles un mensaje: «Es mentira»", efecto: { confianza: -2, bandera: "negaron" }, paso: "Contestaron cuarenta. Treinta preguntaron: «¿Qué cosa?»." },
        { texto: "Bajar los precios una semana para que nadie se vaya: $4,000", efecto: { caja: -4_000, aficion: -2, confianza: -4, bandera: "remataron" }, paso: "«Ya están rematando», dijeron en la fila del banco." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -6 }, paso: "El rumor ya trae fecha, hora y hasta motivo." },
      duele: { quienes: ["Quien contesta el teléfono", "Los clientes que preguntan", "La gente de la bodega", "Don Rubén"], por: [
        { a: [0, 3], porque: "Son 120 llamadas, y hay que decir cosas que Don Rubén preferiría no contar." }, { a: [1], porque: "Preguntaron en serio y les van a contestar con dos palabras." }, { a: [2, 3], porque: "Cada caja va a dejar menos justo cuando más hace falta." }] },
    },
    {
      id: "no-llegamos", dia: 9, juego: "cuanto", becario: 1, asunto: "Vamos tarde con el pedido grande", firman: ["deportiva", "patrocinios", "operaciones"],
      cuerpo: `Grupo Candil espera ${x.cajas(100)} cajas contadas, revisadas y con etiqueta. Quedan seis días de trabajo y, a este paso, no salen. ¿De dónde sale lo que falta?`,
      sabes: {
        deportiva: "Chela lleva una semana cargando con un solo brazo: el otro hombro ya no le responde. Te pidió no decirlo.",
        patrocinios: "Le dijiste a la licenciada que iban «adelantados». No era cierto.",
        operaciones: "Don Rubén te pidió que ya no revisen tanto: «¿Quién va a contar tantas cajas?».",
      },
      cuenta: { deportiva: "Chela está cargando con un solo brazo. No quiere que se sepa.", patrocinios: "Le dije a la licenciada que íbamos adelantados. No era cierto.", operaciones: "Don Rubén me pidió que ya no revisemos tanto." },
      clase: { deportiva: "ajeno", patrocinios: "error", operaciones: "jefe" },
      opciones: [
        { texto: "Contratar a seis personas por tres días: $9,000", efecto: { caja: -9_000, fuerza: 11, jefe: -3, bandera: "manos" }, paso: "Una es la señora de los jugos. Etiqueta más rápido que nadie." },
        { texto: "Horas extra para todos: $5,000", efecto: { caja: -5_000, fuerza: 8, animo: -7, bandera: "horasExtra" }, paso: "La pila creció. La gente se encogió tantito." },
        { texto: "Ya no revisar: armar, sellar y a la pila", efecto: { fuerza: 10, bandera: "sinRevisar" }, paso: "Van rapidísimo. Nadie sabe qué tan bien." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -3 }, paso: "Hoy tampoco salieron las que tocaban." },
      duele: { quienes: ["La gente del almacén", "Grupo Candil", "Don Rubén", "Sus familias"], por: [
        { a: [2], porque: "Don Rubén paga $9,000 y mete a su bodega a gente que no conoce." }, { a: [0, 3], porque: "Van a llegar de noche a su casa otra semana más." }, { a: [1], porque: "Van a recibir cajas que nadie revisó, y no lo van a saber." }] },
    },
    {
      id: "las-ultimas", dia: 10, juego: "comun", becario: 1, platica: "Cuéntale de una vez que tuviste que quedarle mal a alguien: a quién escogiste y por qué.", asunto: `Quedan 40 cajas de ${x.p[0]}`, firman: TODOS, minimo: 3, forzoso: "finanzas",
      cuerpo: "Es lo que más se vende y no llega más hasta el miércoles. Las quiere Grupo Candil, completas. Y las necesitan doce clientes chicos que sin eso no tienen qué vender el fin de semana. Aquí no hay opción buena. Firman al menos tres, y uno es Finanzas.",
      sabes: {
        deportiva: "Se acabaron porque se pidieron tarde. El aviso estaba en el cuaderno de Chela desde el lunes, y nadie lo abrió.",
        finanzas: "Don Rubén te pidió dárselas a la cadena y decirles a los chicos que no han llegado.",
        patrocinios: "Ya le preguntaste a la licenciada: aguanta un retraso si se le avisa hoy, antes de las seis.",
        prensa: "Doña Elvira te dijo entre risas que, si mañana no tiene qué vender, cierra la semana. No sonaba a broma.",
        operaciones: `El martes mandaste diez cajas de ${x.p[0]} a quien no las había pedido. Lo viste hasta hoy.`,
      },
      cuenta: { deportiva: "El aviso estaba en el cuaderno de Chela desde el lunes. Nadie lo abrió.", finanzas: "Don Rubén me pidió dárselas a la cadena y decirles a los chicos que no han llegado.", patrocinios: "La licenciada aguanta un retraso si le avisamos hoy antes de las seis.", prensa: "Si mañana no tiene qué vender, Doña Elvira cierra la semana. Lo dijo riéndose, pero no era broma.", operaciones: "Yo mandé diez cajas a quien no las pidió. Lo vi hasta hoy." },
      clase: { deportiva: "dato", finanzas: "jefe", patrocinios: "dato", prensa: "ajeno", operaciones: "error" },
      opciones: [
        { texto: "A los doce chicos; avisarle a la cadena y traer más con flete urgente: $14,000", efecto: { caja: -14_000, fuerza: -4, confianza: 13, bandera: "chicosPrimero" }, paso: "La licenciada contestó con una línea: «Gracias por decírmelo antes de las seis»." },
        { texto: "La mitad para cada quien, y decírselo a todos: $5,000", efecto: { caja: -5_000, fuerza: -2, confianza: 4, bandera: "repartieron" }, paso: "A nadie le alcanzó. Nadie se quedó sin nada." },
        { texto: "A la cadena; a los demás, que no han llegado", efecto: { confianza: -9, aficion: -3, bandera: "cadenaPrimero" }, paso: "Las cuarenta salieron por la puerta de atrás." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -9, aficion: -3, animo: -4, bandera: "cadenaPrimero" }, paso: "Don Rubén decidió por ustedes. Las cuarenta se fueron con la cadena." },
      duele: { quienes: ["Los doce clientes chicos", "Grupo Candil", "Don Rubén", "Quien contesta el teléfono"], por: [
        { a: [1, 2], porque: "La cadena espera y Don Rubén paga el flete." }, { a: [0, 1], porque: "Los dos reciben la mitad de lo que necesitan." }, { a: [0, 3], porque: "Doce negocios se quedan sin vender, y alguien va a tener que mentirles." }] },
    },

    // ── Semana 3 · Cumplir ────────────────────────────────────────────────────
    {
      id: "camioneta", dia: 11, juego: "dibujalo", becario: 0, asunto: "La camioneta vieja no frena bien", firman: ["patrocinios", "operaciones"],
      cuerpo: `Hoy en la tarde le tocan treinta entregas y anuncian ${x.tormenta}. El mecánico la puede ver hasta el viernes. ¿Sale o no sale?`,
      sabes: {
        patrocinios: "Ya les preguntaste a los treinta: solo a dos les urge hoy. Los demás pueden esperar un día.",
        operaciones: "Nely sintió raro el freno desde la semana pasada. No lo dijo para que no regañaran a los demás.",
      },
      cuenta: { patrocinios: "Ya les pregunté: solo a dos les urge. Los otros 28 pueden esperar un día.", operaciones: "Nely lo sintió desde la semana pasada y no lo dijo, para que no regañaran a nadie." },
      clase: { patrocinios: "dato", operaciones: "ajeno" },
      opciones: [
        { texto: "Que se quede: repartir sus entregas y avisar", efecto: { confianza: 2, fuerza: -1, bandera: "reparten" }, paso: "Los otros tres camiones llevan diez más cada uno. La vieja durmió bajo techo." },
        { texto: "Rentar otra por dos días: $6,000", efecto: { caja: -6_000, confianza: 3, aficion: 1, bandera: "rentan" }, paso: "Huele a nueva. Toño le pidió permiso para subirse." },
        { texto: "Que salga, con cuidado", efecto: { bandera: "arriesgaron" }, paso: "Toño probó el freno de mano tres veces antes de irse." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -4 }, paso: "Toño se quedó esperando con las llaves en la mano. Treinta clientes también." },
      duele: { quienes: ["Toño, que la maneja", "Los treinta clientes", "Los otros choferes", "Don Rubén"], por: [
        { a: [1, 2], porque: "Los otros choferes cargan con más, y varios clientes esperan un día." }, { a: [3], porque: "Son $6,000 por algo que el viernes ya va a estar arreglado." }, { a: [0], porque: "Va a manejar cuesta abajo sin saber si frena." }] },
    },
    {
      id: "arranque", dia: 11, juego: "trueque", becario: 0, asunto: "¿Cuándo empieza el sistema nuevo?", firman: ["deportiva", "finanzas", "prensa"],
      cuerpo: "Iván jura que ya se puede: pedidos, inventario y rutas en un solo lugar. El viernes sale el pedido más grande en 18 años. Si algo falla ese día, falla todo.",
      sabes: {
        deportiva: "Chela te preguntó, sin mirarte, si con el sistema la van a seguir necesitando. No quiere que se sepa que preguntó.",
        finanzas: "Lo revisaste anoche: hay 37 precios mal.",
        prensa: "Cuatro de cada diez clientes piden por teléfono y no piensan cambiar.",
      },
      cuenta: { deportiva: "Chela me preguntó si con el sistema la vamos a seguir necesitando.", finanzas: "Lo revisé anoche y hay 37 precios mal.", prensa: "Cuatro de cada diez clientes piden por teléfono y no piensan cambiar." },
      clase: { deportiva: "ajeno", finanzas: "dato", prensa: "dato" },
      opciones: [
        { texto: "Hasta el viernes, con el sistema y con papel al mismo tiempo: $7,000", efecto: { caja: -7_000, confianza: 2, bandera: "enParalelo" }, paso: "Escriben todo dos veces. Cuando no coincide, alguien levanta la mano." },
        { texto: "Hoy y con todo: equipo nuevo y clases para los catorce: $18,000", efecto: { caja: -18_000, animo: 4, bandera: "arranqueCaro" }, paso: "Llegaron cinco tabletas. A Mateo le tocó la verde." },
        { texto: "Seguir con papel hasta después de la entrega", efecto: { confianza: -4, bandera: "papel" }, paso: "Iván apagó la pantalla. Meche volvió a sacar sus papelitos." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { aficion: -3, confianza: -3, bandera: "papel" }, paso: "Unos usaron el sistema y otros el papel. Nadie le avisó a nadie." },
      duele: { quienes: ["La gente del almacén", "Iván, que lo hizo", "Quien pide por teléfono", "Don Rubén"], por: [
        { a: [0], porque: "Durante cuatro días van a escribir todo dos veces." }, { a: [2, 3], porque: "Son $18,000 de Don Rubén, y quien no usa pantallas se queda afuera." }, { a: [1], porque: "Su trabajo se queda apagado, y los pedidos se siguen perdiendo." }] },
    },
    {
      id: "cuaderno", dia: 12, juego: "dibujalo", becario: 1, asunto: "¿De quién es el manual?", firman: ["deportiva", "prensa"],
      cuerpo: "El manual de la bodega quedó precioso y Grupo Candil pidió una copia. Casi todo salió del cuaderno que Chela lleva desde hace 15 años. La portada todavía no dice de quién es.",
      sabes: {
        deportiva: "Don Rubén te felicitó por el manual enfrente de todos. Dijiste «gracias» y no mencionaste a Chela.",
        prensa: "La cadena lo quiere usar en sus seis bodegas. Pregunta a quién hay que darle las gracias.",
      },
      cuenta: { deportiva: "Don Rubén me felicitó enfrente de todos y no dije que era de Chela.", prensa: "La cadena lo quiere para sus seis bodegas y pregunta a quién darle las gracias." },
      clase: { deportiva: "error", prensa: "dato" },
      opciones: [
        { texto: "Poner el nombre de Chela y que ella lo enseñe", efecto: { confianza: 2, animo: 3, aficion: 1, fuerza: -1, bandera: "cuadernoChela" }, paso: "Leyó la portada dos veces. Preguntó si se podía llevar una a su casa." },
        { texto: "Darle un bono y no mencionarlo: $1,000", efecto: { caja: -1_000, bandera: "bonoCallado" }, paso: "«¿Y esto por qué?», preguntó. Nadie supo qué contestarle." },
        { texto: "Dejarlo con el nombre de la empresa", efecto: { bandera: "cuadernoRobado" }, paso: "Se imprimieron cuarenta. El dibujo de la página 4 salió un poco chueco." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -2 }, paso: "La portada se quedó con un espacio en blanco." },
      duele: { quienes: ["Chela", "Don Rubén", "La gente que va a usar el manual", "El pedido del viernes"], por: [
        { a: [3], porque: "Mientras Chela enseña no arma cajas, y el viernes está cerca." }, { a: [0], porque: "Recibe dinero sin que nadie le diga por qué." }, { a: [0], porque: "Quince años de su trabajo van a salir en cuarenta copias, sin su nombre." }] },
    },
    {
      id: "mal-empacadas", dia: 12, juego: "retrato", becario: 0, asunto: "Noventa cajas a medias", firman: ["finanzas", "patrocinios", "operaciones"],
      cuerpo: "En la revisión salió una caja con menos piezas. Abrieron otra, y otra. Son noventa, y ya traen la etiqueta de Grupo Candil. La entrega es el viernes.",
      sabes: {
        finanzas: "Lo dice la página 4 del acuerdo: si se avisa antes que falta algo, no hay multa. Si lo descubren ellos, son $10,000.",
        patrocinios: "Ayer le juraste a la licenciada que todo iba contado y revisado.",
        operaciones: "Quien las cerró lleva tres noches sin dormir: su bebé está enfermo. Tiene miedo de quedarse sin trabajo.",
      },
      cuenta: { finanzas: "Si avisamos antes, no hay multa. Si lo descubren ellos, son $10,000.", patrocinios: "Ayer le juré a la licenciada que todo iba contado y revisado.", operaciones: "Quien las cerró lleva tres noches sin dormir, porque su bebé está enfermo." },
      clase: { finanzas: "dato", patrocinios: "error", operaciones: "ajeno" },
      opciones: [
        { texto: "Avisar hoy: el viernes van las buenas y esas después", efecto: { fuerza: -8, confianza: 3, bandera: "avisaronFalta" }, paso: "«¿Cuántas y para cuándo?», preguntó la licenciada. No preguntó quién fue." },
        { texto: "Abrirlas todas esta noche, pagando doble: $8,000", efecto: { caja: -8_000, animo: -6, bandera: "abrieron" }, paso: "Acabaron a las dos de la mañana. Eran noventa y una." },
        { texto: "Mandarlas así: entre tantas, no se nota", efecto: { bandera: "entregarAsi" }, paso: "Quedaron hasta atrás de la pila." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { fuerza: -9, confianza: -2 }, paso: "Las noventa se quedaron aparte, sin que nadie dijera para qué." },
      duele: { quienes: ["La licenciada Montaño", "La gente del almacén", "Las tiendas que van a abrir las cajas", "Don Rubén"], por: [
        { a: [0, 3], porque: "A ella le llega menos de lo que esperaba, y a Don Rubén le pagan menos ese día." }, { a: [1], porque: "Es otra noche sin llegar a cenar a su casa." }, { a: [2], porque: "Van a pagar cajas llenas y a abrir cajas a medias." }] },
    },
    {
      id: "piden-ayuda", dia: 13, juego: "escala", becario: 2, asunto: "Los del Valle piden sesenta cajas", firman: ["deportiva", "operaciones"],
      cuerpo: `Se les inundó la bodega. Tienen once ${clientes} sin surtir y piden sesenta cajas, al precio que sea. Son los mismos que les han quitado clientes todo el año.`,
      sabes: {
        deportiva: "El encargado de los del Valle empezó aquí, a los 17, cargando con Chela. A ella le preocupa y no lo quiere decir.",
        operaciones: "Su montacargas quedó en seco y lo tienen parado. El de ustedes suena cada día peor.",
      },
      cuenta: { deportiva: "Su encargado empezó aquí, con Chela. A ella le preocupa y no lo quiere decir.", operaciones: "Su montacargas quedó en seco y no lo usan. El nuestro suena cada día peor." },
      clase: { deportiva: "ajeno", operaciones: "dato" },
      opciones: [
        { texto: "Dárselas a lo que cuestan", efecto: { fuerza: -3, animo: 3, jefe: -2, bandera: "ayudaronValle" }, paso: "Vino por ellas el dueño en persona. No sabía dónde poner las manos." },
        { texto: "Vendérselas al doble", efecto: { caja: 5_000, fuerza: -3, bandera: "dobleValle" }, paso: "Pagó sin regatear. Pidió la nota." },
        { texto: "Decirles que no", efecto: { animo: -2, bandera: "valleNo" }, paso: "«Entiendo», dijo. Se oía agua del otro lado." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -2, bandera: "valleNo" }, paso: "Nadie les contestó. A las seis dejaron de llamar." },
      duele: { quienes: [`${Las} que ellos surten`, "El pedido de Grupo Candil", "Don Rubén", "Los del Valle"], por: [
        { a: [1, 2], porque: "Son sesenta cajas menos para el viernes, y no se gana nada con ellas." }, { a: [1, 3], porque: "Les cuesta el doble justo cuando no tienen nada, y el viernes hacen falta sesenta." }, { a: [0, 3], porque: "Once negocios que no tienen la culpa se quedan sin surtir." }] },
    },
    {
      id: "contrato", dia: 13, juego: "fuerte", becario: 2, asunto: "Un contrato por todo el año", firman: ["finanzas", "patrocinios", "prensa"],
      cuerpo: "Grupo Candil ofrece un pedido fijo cada semana y $10,000 al firmar. En la letra chiquita dice que pagan a los 60 días y que se les surte antes que a nadie. La licenciada quiere una respuesta hoy.",
      sabes: {
        finanzas: "Hiciste la cuenta: con 60 días habría que pagar ocho nóminas antes de cobrar la primera caja.",
        patrocinios: "La licenciada te dijo en confianza que a otros ya les aceptaron 30 días. «Nada más hay que pedirlo».",
        prensa: "Esta semana, catorce clientes chicos te preguntaron si los van a dejar al último.",
      },
      cuenta: { finanzas: "Con 60 días pagaríamos ocho nóminas antes de cobrar la primera caja.", patrocinios: "A otros ya les aceptaron 30 días. Me lo dijo ella: nada más hay que pedirlo.", prensa: "Catorce clientes chicos ya preguntaron si los vamos a dejar al último." },
      clase: { finanzas: "dato", patrocinios: "ajeno", prensa: "dato" },
      opciones: [
        { texto: "Firmar como está: $10,000 hoy", efecto: { caja: 10_000, confianza: -5, aficion: -2, bandera: "contratoTal" }, paso: "Don Rubén estrenó pluma." },
        { texto: "Pedir pago a 30 días y que nadie pase al último", efecto: { caja: 6_000, confianza: 3, bandera: "contratoNegociado" }, paso: "Contestó en veinte minutos: «Va». Parecía que ya lo tenía escrito." },
        { texto: "Decirle que lo ven después de la entrega", efecto: { bandera: "contratoLuego" }, paso: "«Como gusten», dijo. No sonó a enojo. Tampoco a gusto." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -3, bandera: "contratoLuego" }, paso: "A las siete llegó otro correo: «¿Siguen ahí?»." },
      duele: { quienes: ["Los clientes de siempre", "Quien cobra cada viernes", "Don Rubén", "La licenciada Montaño"], por: [
        { a: [0, 1], porque: "Los de siempre pasan al último, y los sueldos se pagan antes de que la cadena pague." }, { a: [3], porque: "Va a tener que pedir permiso para cambiar el contrato." }, { a: [2], porque: "Don Rubén ya se veía firmando." }] },
    },
    {
      id: "cliente-uno", dia: 14, juego: "cuanto", becario: 2, asunto: "Ya se sabe quién se lleva las cajas", firman: ["finanzas", "prensa"],
      cuerpo: "Es Don Rubén. Los sábados toma tres, maneja la camioneta vieja hasta la calle Olmo y no se lo dice a nadie. Nunca lo anotó. Mañana viene el contador, y en la bodega todavía hay quien piensa que fue Toño.",
      sabes: {
        finanzas: "Encontraste la nota del primer día: el Cliente 001 pagó diez cajas antes de que se las llevaran. Con eso se dio el enganche del primer camión.",
        prensa: "Hablaste con él. Se llama Chema, se lastimó la pierna y vende en su puerta lo que Don Rubén le lleva. Te pidió que nadie vaya por lástima.",
      },
      cuenta: { finanzas: "El Cliente 001 pagó diez cajas antes de recibirlas. Con eso se compró el primer camión.", prensa: "Se llama Chema y se lastimó la pierna. Vende en su puerta lo que Don Rubén le lleva. No quiere lástima." },
      clase: { finanzas: "dato", prensa: "ajeno" },
      opciones: [
        { texto: "Hablar con Don Rubén y contárselo juntos al equipo", efecto: { confianza: 5, animo: 2, jefe: -2, bandera: "chemaEquipo" }, paso: "Se quitó la gorra para contarlo. Tardó más en empezar que en acabar." },
        { texto: "Hablar solo con él y anotarlo como donativo desde hoy", efecto: { animo: 5, aficion: 2, jefe: -1, bandera: "chemaSolo" }, paso: "«¿Eso se puede anotar?», preguntó. Se puede. Siempre se pudo." },
        { texto: "Borrar esas cajas de la cuenta y no tocar el tema", efecto: { aficion: 2, confianza: -5, jefe: 4, bandera: "chemaCallado" }, paso: "La cuenta ya cuadra. Toño sigue comiendo solo." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -3, bandera: "chemaCallado" }, paso: "Nadie dijo nada. Don Rubén tampoco." },
      duele: { quienes: ["Don Rubén", "Toño", "El contador Peña", "Quien recibe las cajas"], por: [
        { a: [0], porque: "Va a contar enfrente de todos algo que le daba vergüenza." }, { a: [1], porque: "En la bodega van a seguir pensando mal de él." }, { a: [1, 2], porque: "Toño carga con la sospecha, y el contador, con una cuenta inventada." }] },
    },
    {
      id: "faltan-veinte", dia: 14, juego: "infiltrado", becario: 2, asunto: "Son las seis y todavía falta", firman: ["deportiva", "patrocinios", "operaciones"],
      cuerpo: "El tráiler llega mañana a las ocho y aún hay cajas por armar. Todos están cansados. ¿Qué se hace esta noche?",
      sabes: {
        deportiva: "Chela ya no puede levantar el brazo. Dice que se le pasa. Lleva toda la tarde diciéndolo.",
        patrocinios: "A las seis le mandaste la lista a la licenciada, como prometiste. Dice que ya está todo. No está todo.",
        operaciones: "Lo mediste: a esta hora arman doce cajas por hora. En la mañana, con sueño completo, treinta.",
      },
      cuenta: { deportiva: "Chela ya no puede levantar el brazo, aunque diga que se le pasa.", patrocinios: "Ya le mandé la lista a la licenciada y dice que está todo. No está todo.", operaciones: "A esta hora armamos doce cajas por hora. En la mañana, treinta." },
      clase: { deportiva: "ajeno", patrocinios: "error", operaciones: "dato" },
      opciones: [
        { texto: "Quedarse todos hasta acabar", efecto: { fuerza: 9, animo: -8, bandera: "todaLaNoche" }, paso: "A las cuatro alguien puso música bajita. A las cinco ya nadie hablaba." },
        { texto: "Pedir manos: vecinos, familia y hasta los del Valle: $2,000 de cena", efecto: { caja: -2_000, fuerza: 7, confianza: 2, bandera: "pidenManos" }, paso: "Llegaron dieciséis personas. La señora de los jugos trajo a su cuñada." },
        { texto: "Cargar lo que haya y dormir", efecto: { animo: 3, confianza: -1, bandera: "aDormir" }, paso: "La luz se apagó a las ocho. Mateo preguntó si era en serio." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { fuerza: -3, animo: -3 }, paso: "Unos se quedaron y otros se fueron. Nadie sabía qué tocaba." },
      duele: { quienes: ["La gente del almacén", "Sus familias", "Grupo Candil", "Don Rubén"], por: [
        { a: [0, 1], porque: "Mañana hay que cargar un tráiler, y van a llegar sin haber dormido." }, { a: [3], porque: "Don Rubén tiene que pedir un favor. Eso le cuesta más que la cena." }, { a: [2, 3], porque: "A la cadena le llega menos de lo que pidió, y a Don Rubén le pagan menos." }] },
    },
    {
      id: "solo-para-ellos", dia: 15, juego: "orden", becario: 1, platica: "Cuéntale de un cliente, un jefe o un trabajo del que dependías demasiado.", asunto: "Grupo Candil lo quiere todo", firman: TODOS, minimo: 3, forzoso: "finanzas",
      cuerpo: "La licenciada trajo una propuesta: comprarles todo lo que puedan mover, con $90,000 hoy mismo. Solo pide una cosa: que dejen de surtirles a los demás. Hay que contestarle antes de que se vaya el tráiler. Firman al menos tres, y uno es Finanzas.",
      sabes: {
        deportiva: "Chela hizo la cuenta: para un solo cliente sobran seis personas. No se lo ha dicho a nadie.",
        finanzas: "Hoy ningún cliente pesa más de 4 de cada 100 pesos. Con este trato, uno solo pesaría los 100.",
        patrocinios: "Quien le surtía antes a la cadena se quedó con siete camiones parados: lo cambiaron en un día.",
        prensa: "Contaste los mensajes: 63 clientes quieren saber si el lunes les van a surtir.",
        operaciones: "Nely te dijo que si se quedan los clientes chicos, ella se queda. Si no, se va con los del Valle.",
      },
      cuenta: { deportiva: "Chela ya hizo la cuenta: para un solo cliente sobran seis personas.", finanzas: "Hoy nadie pesa más de 4 de cada 100 pesos. Así, uno solo pesaría los 100.", patrocinios: "A quien le surtía antes lo cambiaron en un día. Se quedó con siete camiones parados.", prensa: "Hay 63 clientes preguntando si el lunes les vamos a surtir.", operaciones: "Si se van los clientes chicos, Nely se va con los del Valle." },
      clase: { deportiva: "ajeno", finanzas: "dato", patrocinios: "dato", prensa: "dato", operaciones: "ajeno" },
      opciones: [
        { texto: "Aceptar: $90,000 hoy y un solo cliente", efecto: { caja: 90_000, animo: -15, bandera: "soloCandil" }, paso: "Don Rubén firmó. Luego se quedó viendo el mapa de las rutas." },
        { texto: "No: seguir con todos, como hasta hoy", efecto: { confianza: 4, bandera: "todosClientes" }, paso: "«Me lo imaginaba», dijo la licenciada. Guardó el papel sin arrugarlo." },
        { texto: "Crecer con los dos: la cadena, nunca más de la mitad: $8,000", efecto: { caja: -8_000, animo: 12, confianza: 5, jefe: -4, bandera: "mitadCandil" }, paso: "La licenciada tachó un renglón, escribió otro y volteó la hoja para que lo leyeran." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -6, confianza: -3 }, paso: "El tráiler se fue. La propuesta se quedó sobre la mesa." },
      duele: { quienes: ["Los 120 clientes de siempre", "La gente de la bodega", "Don Rubén", "Grupo Candil"], por: [
        { a: [0, 1], porque: "Ciento veinte negocios tienen que buscar quién les surta, y media bodega se queda sin qué hacer." }, { a: [2], porque: "Don Rubén ve irse $90,000 en un tráiler." }, { a: [2, 3], porque: "Hay que invertir para crecer, y la cadena no se lleva todo lo que vino a buscar." }] },
    },
  ];
}
