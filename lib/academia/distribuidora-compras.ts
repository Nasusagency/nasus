/**
 * Compras y almacén en la distribuidora: quince días de saber qué hay, qué falta y qué sobra. Trae lo que solo sabe ese puesto. Como en
 * la otra empresa, en cada tarea la opción 0 es la que cuesta, la 1 la que haría el becario y la 2 la fácil que se paga después (la
 * pantalla las revuelve).
 */
import type { GenteD, MundoD } from "./distribuidora-mundo";
import { arma, elige, n, o, oye } from "./empresa-piezas";
import type { Dia } from "./guion";

export function compras(x: MundoD, q: GenteD): readonly Dia[] {
  return [
    {
      notas: [n(q.chela, "Los viernes cuento y los lunes faltan tres cajas. Siempre tres, y siempre de lo básico. Ya ni lo digo."), oye("Junto a la cafetera", "Ventas anda feliz con el pedido de Grupo Candil. Nadie ha leído el acuerdo completo.")],
      tarea: elige(q.chela, "Primero carga un camión", "Chela lleva 15 años en la bodega. Te dio una faja y un diablito: «Quien decide qué se compra, primero carga un camión».",
        o("Cargar uno completo, de la primera caja a la última", 5, { fuerza: 1, animo: 2, equipo: 1 }, "Eran 84 cajas. En la 50 entendiste por qué lo pesado va abajo."),
        o("Verla cargar y tomar notas", 2, { fuerza: 1 }, "Llenaste dos hojas. La primera línea dice: «Lo pesado va abajo». Está subrayada tres veces."),
        o("Decirle que lo tuyo es decidir, no cargar", 1, { animo: -3 }, "«Ah», dijo Chela. Y se llevó la faja.", "Le dijiste a Chela que lo tuyo no era cargar")),
    },
    {
      notas: [n(q.chela, "¿Buscas algo? Pregúntame a mí. Está todo en mi cabeza. Cuando me fui de vacaciones, cerraron.")],
      tarea: elige("La bodega", "Solo Chela sabe dónde está cada cosa", "Los anaqueles no tienen nombre ni número. Si un día falta Chela, nadie encuentra nada.",
        o("Ponerle nombre a cada anaquel, con ella", 4, { fuerza: 3, bandera: "anaqueles" }, "Son 46 letreros. Uno dice «Aquí no va nada». Siempre hay algo ahí."),
        o("Dibujar un mapa de memoria", 2, { fuerza: 1 }, "Quedó casi bien. El pasillo 3 resultó ser dos pasillos."),
        o("Dejarlo para cuando haya tiempo", 1, { fuerza: -2 }, "Hoy se tardaron veinte minutos en encontrar una caja. Estaba en la entrada.", "Nadie más que Chela sabe dónde está cada cosa")),
    },
    {
      notas: [n("Un papel en la puerta", "«Se cuenta dos veces: en el anaquel y en la puerta». Es la letra de Don Rubén, de hace muchos años. Hace meses que nadie lo hace."), oye("En la bodega", "Alguien dijo que ayer salió un camión con las cajas de otro.")],
      tarea: elige("La puerta de la bodega", "¿Quién cuenta lo que sale?", "Antes, cada pedido se contaba dos veces. Un día hubo prisa, y desde entonces se cuenta una. O ninguna.",
        o("Volver a contar en la puerta", 5, { confianza: 3, animo: -2, bandera: "puerta" }, "De cada cien cajas, cuatro iban a otra dirección. Hoy no. Nadie te dio las gracias."),
        o("Contar uno de cada diez pedidos", 2, { confianza: 1 }, "Dos iban mal. Quién sabe cuántos se te fueron."),
        o("Confiar en que salen bien", 1, { confianza: -2, animo: 2 }, "Los camiones salieron temprano, y todos contentos. Qué llevaban es otra cosa.", "Los pedidos siguen saliendo sin que nadie los cuente")),
    },
    {
      notas: [n(q.nely, "¿Es cierto que mañana no va a haber para todos? Los demás me preguntan a mí. ¿Yo qué les digo?")],
      tarea: elige("El almacén", "Mateo se equivoca de pasillo", "Esta semana mandó cuatro cajas a donde no iban. Los demás ya hacen bromas. Nadie le ha preguntado cómo lo hace.",
        o("Pasar una mañana con él, viendo cómo surte", 3, { animo: 3, equipo: 2, bandera: "mateo" }, "Hay dos pasillos con el número 3. Llevaba un mes echándose la culpa. Se arregló con un plumón."),
        o("Pedirles a todos más atención", 1, {}, "Todos dijeron que sí. A las doce volvió a pasar."),
        o("Llamarle la atención frente a los demás", 1, { animo: -5 }, "Pidió perdón. Al rato se volvió a equivocar, ahora con miedo.", "Se le llamó la atención a Mateo frente a todos")),
    },
    {
      notas: [n(q.chela, "Hoy hay caras largas. Si no va a alcanzar, díganlo temprano. Esperar es lo peor.")],
      tarea: arma(q.salas, "¿Qué necesita?", "Buenas tardes. Mañana cierro la lista de lo que sale la próxima semana. ¿Me escribe qué necesita?",
        "Escríbele para que el martes llegue justo lo que hace falta.", ["Dice cuántas cajas y de qué", "Dice para cuándo y por qué", "Pide que le confirmen"], [
          [`Necesito 120 cajas de ${x.p[0]} y 80 de ${x.p[2]}.`, 0],
          ["Las necesito el martes antes de las diez: a esa hora cargamos los camiones.", 1],
          ["¿Me confirma hoy si puede? Si no, busco otra forma con tiempo.", 2],
          ["Esperamos que se encuentre muy bien.", "paja"],
          ["Somos sus clientes desde hace 18 años.", "paja"],
          ["Mándeme lo de siempre.", "mal"],
          ["Lo antes posible, porque urge.", "mal"],
        ],
        [{ fuerza: 3, animo: 2 }, "El camión llegó el martes a las 9:40. Chela contó dos veces, de puro gusto."],
        [{ fuerza: 1 }, "Contestó con tres preguntas. Buenas preguntas. Se fue un día en eso."],
        [{ fuerza: -2, animo: -1 }, "Llegó lo de siempre. Lo de siempre era lo que sobraba."]),
    },
    {
      notas: [n(q.chela, "Tres menos que el viernes. Como cada lunes. Y quien se las lleva sabe cuáles son las buenas."), n(q.chela, "Desde que contamos todo ya no me duermo repasando anaqueles.", "contaron"), n(q.chela, "Ayer fui por una caja que, según el papel, estaba. No estaba. Nada más te digo.", "sinContar"),
        oye("En la entrada", "Vino un señor a ofrecer cajas sin factura. Don Rubén lo saludó como si lo conociera.")],
      tarea: elige("La lista de Chela", "Lo que piden y no hay", "Chela apunta todo lo que le piden y no venden. Lleva ocho años apuntando. Nadie le ha pedido la lista.",
        o("Contarla con ella y traer las tres cosas más pedidas", 5, { aficion: 4, animo: 1, bandera: "nuevo" }, "De una ya nadie se acordaba. Las otras dos se acabaron el mismo día."),
        o("Traer una y ver qué pasa", 3, { aficion: 2 }, "Se vendió. Chela preguntó por las otras dos."),
        o("Traer lo que vende la competencia", 1, { aficion: 1, confianza: -2 }, "Llegó más caro que el de ellos. Un cliente te mandó la foto.", "Se compró lo mismo que la competencia, y más caro")),
    },
    {
      notas: [n(q.chela, "Hice la cuenta del pedido grande en una servilleta. No se la enseñes a todos, que se asustan.")],
      tarea: elige("El pasillo 5", "Hoy toca contar", "Cada martes se cuenta un pasillo, para que nunca haya que contarlo todo. Hoy es martes, y hay cuatro camiones esperando.",
        o("Contarlo completo", 3, { fuerza: 2, animo: -2, bandera: "conteo" }, "Cuatro choferes esperaron de brazos cruzados. Faltaban dos cajas y sobraba una, que llevaba un año perdida."),
        o("Contar nada más lo de abajo", 2, { fuerza: 1 }, "Lo de arriba se ve lleno. Se ve."),
        o("Dejarlo para el otro martes", 1, { animo: 2, bandera: "sinConteo" }, "Los choferes te dieron las gracias. El pasillo no.", "Este martes no se contó ningún pasillo")),
    },
    {
      notas: [n(q.mateo, "Gracias por lo del pasillo. En mi casa ya les conté que no era yo.", "mateo"), n(q.chela, "Antes de la visita acomodé mi mesa. Por si preguntan."), oye("En la bodega", "Los choferes andan callados. Dicen que hay junta por unas cajas que faltan.")],
      tarea: elige("El anaquel del fondo", "Se está ladeando", "En 18 años nadie ha revisado los anaqueles. Hoy cayó una caja a medio metro de Chela. No pasó nada. Hoy.",
        o("Vaciarlo y atornillarlo a la pared: $2,000", 3, { caja: -2_000, animo: 2, confianza: 2 }, "Había tornillos para todo, menos para eso. Ahora lleva cuatro."),
        o("Poner un letrero: «Cuidado»", 1, {}, "El letrero quedó derechito. El anaquel no."),
        o("«Siempre ha estado así»", 1, { animo: -3 }, "Chela te oyó. Hoy trabajó en otro pasillo.", "Hay un anaquel a punto de caerse y nadie lo ha arreglado")),
    },
    {
      notas: [n(q.chela, "Quien se lleva las cajas deja barrido. En 15 años nunca vi a nadie robar así.")],
      tarea: arma("El almacén y los choferes", "No se hablan", "El almacén dice que los choferes llegan todos a la vez. Los choferes dicen que el almacén tarda. Ya van once recados, y todos pasan por ti.",
        "Escribe un solo mensaje para los dos.", ["Dice lo que pasa, sin ponerse de un lado", "Propone algo para mañana", "Pide que le contesten"], [
          ["A las siete llegan los cuatro camiones juntos, y surtiendo hay nada más dos personas.", 0],
          ["Mañana cambian de lugar: un chofer busca cajas y alguien del almacén espera en la puerta.", 1],
          ["Díganme hoy, antes de las cinco, quién va primero.", 2],
          ["El trabajo en equipo es muy importante.", "paja"],
          ["Aquí todos somos una gran familia.", "paja"],
          ["Los choferes tienen razón: aquí se tarda mucho.", "mal"],
          ["A ver si ya dejan de quejarse.", "mal"],
        ],
        [{ animo: 3, equipo: 2 }, "Nely buscó cajas y Mateo se formó en la puerta. A las once ya nadie se quejaba de nadie."],
        [{ animo: 1 }, "Todos lo leyeron. Cada quien pensó que era para los otros."],
        [{ animo: -3 }, "Ahora tampoco te hablan a ti."]),
    },
    {
      notas: [n(q.chela, "Esto se veía venir desde el lunes. Lo apunté. Pero nadie abre mi cuaderno.")],
      tarea: arma(q.jefe, "¿Quién dejó que se acabara?", `Se están acabando las cajas de ${x.p[0]}, lo que más se vende. Dame un nombre.`,
        "Contéstale. Él quiere un nombre. A ti te sirve más una razón.", ["Dice por qué se acabaron", "No le echa la culpa a nadie", "Dice qué va a cambiar"], [
          ["Se acabaron porque pedimos cuando ya se ve vacío, y la fábrica viene una vez por semana.", 0],
          ["No fue una persona: nadie sabía cuándo tocaba pedir.", 1],
          ["Desde hoy hay una marca en el anaquel. Cuando se llega ahí, se pide.", 2],
          ["Estas cosas pasan.", "paja"],
          ["Le agradezco la confianza.", "paja"],
          ["Fue Mateo. Ya hablé con él.", "mal"],
          ["La próxima vez pido el doble y listo.", "mal"],
        ],
        [{ confianza: 4, fuerza: 1 }, "Lo leyó dos veces. Luego fue a ver la marca y la repintó con plumón, más grande."],
        [{ confianza: 1 }, "«Ajá», contestó. «¿Y entonces quién?»"],
        [{ animo: -4 }, "Bajó a preguntar él mismo, uno por uno. Hoy nadie comió junto a nadie."]),
    },
    {
      notas: [n(q.chela, "Conté dos veces. Otra vez tres menos. Y Don Rubén me preguntó que si ya había contado. Nunca pregunta.")],
      tarea: elige(q.ivan, "¿Alguien ya lo probó?", "El sistema nuevo está instalado y brilla. Nadie lo ha usado con un pedido de verdad.",
        o("Probarlo con diez pedidos y tratar de que falle", 4, { animo: 1, bandera: "prueba" }, "Falló en cuatro. Iván los arregló antes de la comida, muy serio y muy contento."),
        o("Leer el manual", 2, {}, "Son 90 páginas. La 12 dice: «Como ya se explicó»."),
        o("Confiar en Iván", 1, { animo: -1 }, "«Yo tampoco lo he probado», dijo.", "Nadie probó el sistema nuevo con pedidos de verdad")),
    },
    {
      notas: [n(q.chela, "El dibujo de la página 4 lo hice embarazada de mi hija. Ya va en la universidad. Nada más me acordé.")],
      tarea: arma(q.mateo, "¿Cómo me quedó?", "Me quedé en la noche y acomodé el pasillo 6 a mi manera. Nadie me lo pidió. Dígame la verdad: ¿sirve?",
        "Contéstale. Se lee clarísimo, pero dejó lo más pesado hasta arriba.", ["Le dice qué hizo bien, con un detalle", "Le dice claro qué hay que cambiar", "Le propone cómo seguir"], [
          ["Los letreros se leen desde la puerta. Nadie había logrado eso.", 0],
          ["Lo más pesado quedó hasta arriba, y se le puede caer encima a alguien.", 1],
          ["¿Lo bajamos mañana entre los dos, antes de que lleguen los camiones?", 2],
          ["Gracias por quedarte hasta tarde.", "paja"],
          ["Todo se puede mejorar.", "paja"],
          ["Quedó perfecto, no le muevas nada.", "mal"],
          ["La próxima vez pregunta antes de mover algo.", "mal"],
        ],
        [{ animo: 4, fuerza: 1 }, "A las siete ya estaba ahí. Trajo pan para los dos."],
        [{ animo: 1 }, "«Va, gracias». Se quedó viendo el pasillo un rato."],
        [{ animo: -4 }, "Al otro día el pasillo amaneció como estaba antes."]),
    },
    {
      notas: [n(q.chela, "El encargado de los del Valle empezó aquí, a los 17. Yo le enseñé a cargar. No le digas que te conté.")],
      tarea: elige("La puerta de la bodega", "Solo Chela sabe cargar un tráiler", "El viernes viene uno de 16 metros. Mal cargado, la mitad llega rota. Bien cargado, no se mueve ni una caja.",
        o("Que hoy les enseñe a dos más", 4, { fuerza: 3 }, "Al principio les quitaba las cajas de las manos. A las cinco los dejó solos. Se asomó nueve veces."),
        o("Que lo deje dibujado", 2, { fuerza: 1 }, "Es un dibujo precioso. Nadie sabe cuál es el frente."),
        o("Confiar en que no falte", 1, { fuerza: -1 }, "Hoy estornudó y toda la bodega volteó.", "Solo una persona sabe cargar el tráiler")),
    },
    {
      notas: [n(q.chela, "No es nada. Una pomada y ya. Ni se te ocurra decirlo.")],
      tarea: elige("El reloj de la bodega", "El tráiler llega mañana a las ocho", "Van a tener dos horas para cargarlo todo. ¿Lo ensayan hoy, aunque no haya tiempo?",
        o("Ensayar la carga, con reloj", 5, { fuerza: 1, animo: -2, bandera: "ensayo" }, "La primera vez se tardaron tres horas. Nadie quería repetirlo. La segunda, una y media."),
        o("Repasarlo de palabra", 2, {}, "Nadie tuvo dudas. Eso te dio dudas."),
        o("«Mañana lo resolvemos»", 1, { animo: 2 }, "Todos salieron temprano. En la puerta, alguien preguntó por dónde se empieza. Nadie contestó.", "No se ensayó la carga del tráiler")),
    },
    {
      notas: [n(q.chela, "Soñé que faltaba una caja. Ya la busqué. Era un sueño.")],
      tarea: elige("La puerta de la bodega", "Falta subir la última", "El chofer del tráiler ya prendió el motor. Chela propone que la última caja la suban entre todos, aunque tarde.",
        o("Llamar a todos y subirla juntos", 3, { animo: 4, aficion: 3 }, "Fueron catorce personas para una caja. El del tráiler tomó la foto."),
        o("Que la suba Chela", 1, { aficion: 1 }, "La subió despacio y le dio dos palmaditas."),
        o("Subirla ya: hay prisa", 1, { aficion: -1 }, "El tráiler salió. Se quedó diez minutos parado en el semáforo de la esquina.")),
    },
  ];
}
