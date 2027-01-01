/** Ventas en la distribuidora: quince días de conseguir pedidos y cumplir lo que se promete. Mismas reglas al escribir que en `distribuidora-compras.ts`. */
import type { GenteD, MundoD } from "./distribuidora-mundo";
import { arma, elige, n, o, oye } from "./empresa-piezas";
import type { Dia } from "./guion";

export function ventasD(x: MundoD, q: GenteD): readonly Dia[] {
  return [
    {
      notas: [n(q.jefe, "Sin la cadena no la libramos. Con la cadena, sí. No le digas que no a nada."), oye("En la entrada", "Chela le dio una faja a la persona de Compras. No se vio opcional.")],
      tarea: elige(q.montano, "¿Seguimos en pie?", `Buen día. El primer pedido son ${x.cajas(100)} cajas y sale el viernes de la tercera semana. ¿Seguimos en pie?`,
        o("Leer el acuerdo completo antes de contestarle", 4, { confianza: 3, bandera: "leyo" }, "En la página 3 dice: «contadas, revisadas y con etiqueta». Nadie lo había visto. Le contestaste con tres preguntas."),
        o("Decirle que lo estás revisando", 1, {}, "«Quedo al pendiente», contestó. Suena a que sí queda."),
        o("«¡Claro que sí, sin ningún problema!»", 1, { confianza: 1, jefe: 2 }, "Te mandó un pulgar arriba. Ahora hay que averiguar a qué le dijiste que sí.", "Se le dijo que sí a Grupo Candil sin leer el acuerdo")),
    },
    {
      notas: [n("Don Chuy, un cliente", "Los sábados veo su camión en la calle Olmo. ¿Ya reparten en sábado? A mí también me conviene."), n(q.jefe, "Los del Valle prometen 24 horas. Nosotros también podemos. Como sea.")],
      tarea: elige("La lista de clientes", "Once que ya no piden", `Once ${x.clientes} dejaron de pedir este año. Nadie les ha preguntado por qué.`,
        o("Llamarles y preguntar", 5, { caja: 4_000, confianza: 3 }, "Siete dijeron lo mismo: «Es que nunca sé a qué hora van a llegar». Cuatro hicieron pedido."),
        o("Mandarles a todos el mismo mensaje", 2, { caja: 1_500 }, "Contestaron dos. Uno puso: «¿Quién es?»."),
        o("Mejor buscar clientes nuevos", 1, { confianza: -1 }, "Encontraste uno. También quiere saber a qué hora llegan.")),
    },
    {
      notas: [oye("En la banqueta", "El señor Ruiz estuvo diez minutos en su coche antes de atreverse a bajar.")],
      tarea: arma("Un cliente", "¡¡¡OTRA VEZ!!!", "Pedí 10 cajas, llegaron 4, y de otra cosa. Es la tercera vez. ¡YA NO SÉ NI PARA QUÉ LES HABLO!",
        "Contéstale. Tiene razón en todo.", ["Reconoce lo que pasó, sin excusas", "Dice qué va a pasar hoy", "Dice cómo no va a volver a pasar"], [
          ["Tiene razón: pidió 10 cajas y le llegaron 4, y de otra cosa.", 0],
          ["Hoy antes de las cinco tiene las diez, y no paga el envío.", 1],
          ["Desde hoy le leo su pedido antes de mandarlo, y usted me dice si está bien.", 2],
          ["Su preferencia es lo más importante para nosotros.", "paja"],
          ["Gracias por escribirnos.", "paja"],
          ["Eso es cosa del almacén, no mía.", "mal"],
          ["Seguro lo anotó mal cuando pidió.", "mal"],
        ],
        [{ caja: -500, confianza: 5 }, "«Así sí», contestó. A las 4:50 mandó la foto de sus diez cajas."],
        [{ confianza: 1 }, "Contestó «ok». Sin punto. No sabes si es bueno."],
        [{ confianza: -5, aficion: -1 }, "Le tomó foto a tu mensaje. Ya la vieron otros seis clientes."]),
    },
    {
      notas: [n(q.jefe, "¿Quién te enseñó a decir que no? Conmigo no aprendiste eso.")],
      tarea: elige("Un cliente grande", "Los del Valle me dan 15% menos", "Me gusta comprarles a ustedes. Pero un número es un número. ¿Qué me ofrecen?",
        o("Calcular hasta dónde conviene y proponerle algo", 4, { caja: 5_000, confianza: 2 }, "Le bajaste 5% a cambio de que pida dos veces por semana y no cinco. Los dos ganaron."),
        o("Ofrecerle 5% y ya", 1, { caja: 2_000 }, "Aceptó demasiado rápido. Eso nunca es buena señal."),
        o("Decirle que sí: es mucha venta", 1, { caja: -2_500, aficion: 2 }, "Colgó feliz. En cada caja que se lleve, ustedes ponen dinero.", "Se dio 15% de descuento sin hacer la cuenta")),
    },
    {
      notas: [n(q.montano, "¿Todo en orden con la fábrica? Pregunto porque me ha tocado que no.")],
      tarea: elige("Una nota de hace dos meses", "Un pedido que nadie cobró", "Se entregaron $6,000 y nunca se mandó la cuenta. El cliente no ha dicho nada.",
        o("Llamarle, contárselo y pedirle una disculpa", 4, { caja: 6_000, confianza: 1 }, "«Ya me extrañaba», dijo. Pagó en la tarde."),
        o("Mandarle la cuenta sin explicar", 1, { caja: 2_000 }, "Pagó una parte y pidió una explicación."),
        o("Esperar a que se acuerde", 1, { confianza: -1 }, "Se acuerda perfecto. Por eso no llama.", "Hay un pedido de $6,000 que nadie ha cobrado")),
    },
    {
      notas: [n("Don Chuy, un cliente", "El sábado vi al mero Don Rubén, con gorra, manejando la vieja. Le toqué el claxon y se agachó. ¿Todo bien?")],
      tarea: elige(q.jefe, "A todos les da igual la hora", "Llevo 18 años en esto. A los clientes les da lo mismo si llegas a las ocho o a las cinco.",
        o("Subirte a un camión y preguntarles a diez", 5, { aficion: 3, confianza: 2, bandera: "conocen" }, "A nueve les urge antes de las once. Al otro le da igual: es primo de Don Rubén."),
        o("Ver en las notas a qué hora firman", 2, { aficion: 1 }, "Casi todas dicen «3:00». Es la hora en que Toño se acuerda de anotarla."),
        o("Creerle a Don Rubén", 1, { aficion: -1 }, "Él tampoco ha preguntado. En 18 años.")),
    },
    {
      notas: [n(q.montano, "Mañana paso a conocer la bodega. No hace falta que arreglen nada.")],
      tarea: elige(q.jefe, "Te va a hablar mi compadre", "Quiere unas cajitas. Trátamelo bien, ya sabes.",
        o("Enseñarle a Don Rubén cuánto cuestan y dar un precio parejo", 3, { caja: 1_500, jefe: -1, confianza: 2 }, "«¿Tanto?», dijo. El compadre pagó casi completo y se llevó el doble."),
        o("Regalarle diez cajas", 1, { caja: -2_000, jefe: 3 }, "Volvió en la tarde, con otro compadre."),
        o("No contestarle", 1, { jefe: -3, confianza: -1 }, "Don Rubén preguntó dos veces. La segunda ya no sonrió.", "No se le contestó al compadre de Don Rubén")),
    },
    {
      notas: [n(q.elvira, "Oiga, no le vaya a contar a nadie lo de mis lentes. Luego lo tratan a uno como si se fuera a romper.")],
      tarea: elige("Un cliente", "¿Qué dice aquí?", "En la nota de entrega dice «10 CJ SRT 24 S/IVA». El cliente llama cada semana para preguntar qué significa.",
        o("Hacer otra nota, con nombres completos y la cuenta clara", 3, { confianza: 3, aficion: 2, bandera: "notaClara" }, "Cupo en media hoja. Dejaron de llamar para preguntar."),
        o("Explicarle por teléfono", 1, {}, "Ya entendió. Faltan los otros 119."),
        o("«Siempre ha sido así»", 1, { confianza: -2 }, "Ahora no paga hasta que alguien se la explica.")),
    },
    {
      notas: [n("Un cliente", "Me dijeron que cierran en un mes. ¿Pido lo de siempre o busco a otro? Dígame la verdad.")],
      tarea: arma("Un negocio que va a abrir", "¿Cuánto nos costaría?", "Hola. Abrimos en un mes y necesitamos quién nos surta cada semana. ¿Me manda precio?",
        "Mándale un precio que se entienda a la primera.", ["Dice cuánto cuesta y qué incluye", "Dice qué no incluye", "Dice cuál es el siguiente paso"], [
          [`Cada caja cuesta ${x.$(x.precio)}, con la entrega incluida.`, 0],
          ["No incluye entregas en domingo ni pedidos para el mismo día.", 1],
          ["Si le sirve, el jueves paso a ver su local y armamos el primer pedido.", 2],
          ["Con gusto le atendemos.", "paja"],
          ["Llevamos 18 años en el ramo.", "paja"],
          ["Depende. Luego le digo.", "mal"],
          ["Le damos el mejor precio del mundo.", "mal"],
        ],
        [{ caja: 4_000, confianza: 3 }, "Hizo su primer pedido y preguntó si los podía recomendar."],
        [{ caja: 1_500 }, "Pidió poquito, para probar."],
        [{ confianza: -3 }, "Ya le surte alguien más."]),
    },
    {
      notas: [n(q.montano, "Si algo se va a atrasar, prefiero saberlo antes de las seis que después. Una tarima puede ir luego. Una mentira, no.")],
      tarea: elige("Alguien que trabajaba con los del Valle", "Tengo algo que te sirve", "Traigo su lista de clientes completa: nombres, precios y qué piden. ¿Cuánto me das?",
        o("Decirle que no y avisarles a los del Valle", 2, { confianza: 3, bandera: "avisoValle" }, "Se hizo un silencio en el teléfono. «Gracias», dijeron. Sonó raro, viniendo de ellos."),
        o("Decirle que no", 1, {}, "«Tú te lo pierdes». Se fue a tocar la puerta de al lado."),
        o("Comprársela", 1, { caja: 4_000, bandera: "lista" }, "Cuatro ventas en una tarde. Mejor que nadie pregunte cómo.", "Se compró la lista de clientes de los del Valle")),
    },
    {
      notas: [n("Tu libreta", "De las treinta entregas de la camioneta vieja, solo a dos les urge hoy. A los demás les preguntaste: pueden esperar un día.")],
      tarea: elige("Dos clientes, el mismo día", "Alguien vende con su nombre", "Un señor ofrece cajas «de Don Rubén» más baratas. Son de otra cosa. Ya cayeron dos clientes.",
        o("Ponerle un sello a cada caja y avisarles cómo es: $1,000", 4, { caja: -1_000, aficion: 4, confianza: 2, bandera: "sello" }, "El sello es un camión chiquito. El hijo de un cliente ya los colecciona."),
        o("Mandar un aviso", 2, { confianza: 1 }, "Lo leyó la mitad."),
        o("No es problema de ustedes", 1, { aficion: -2, confianza: -1 }, "Hoy llamaron tres a reclamar por cajas que ustedes nunca vendieron.")),
    },
    {
      notas: [oye("Afuera de la oficina", "Doña Elvira vino a pagar en persona. Contó las monedas con los dedos, sin mirarlas.")],
      tarea: elige(q.montano, "Estoy aquí afuera", "Pasaba por su calle. ¿Me enseña cómo va mi pedido?",
        o("Enseñarle todo, también lo que falta", 3, { confianza: 5 }, "Contó contigo. En la noche mandó un mensaje: «Gracias por no maquillarlo»."),
        o("Enseñarle solo lo que ya está listo", 1, { confianza: 1 }, "Dijo «muy bien». Volteó dos veces a ver la cortina."),
        o("Decirle que hoy no se puede", 1, { confianza: -4 }, "Se oía el montacargas. Ella también lo oyó.", "No se dejó pasar a la licenciada Montaño")),
    },
    {
      notas: [n(q.montano, "Entre nosotros: otros ya negociaron pagos a 30 días. Nada más hay que pedirlo. Yo no le dije nada.")],
      tarea: elige("El calendario", "¿Y los de siempre?", "El viernes toda la bodega va a estar con el pedido de la cadena. Los clientes de siempre también van a querer el suyo.",
        o("Llamarles y adelantar sus entregas al jueves", 3, { bandera: "adelantaron" }, "Casi todos dijeron que sí. Uno te agradeció que le avisaras antes y no después."),
        o("Avisarles que el viernes va a haber retrasos", 1, {}, "«Ah, bueno», contestaron. No sonó a que fuera bueno."),
        o("Tomar pedidos como cualquier viernes", 1, { bandera: "comoSiNada" }, "Ya van 31. Los camiones son cuatro.")),
    },
    {
      notas: [n(q.montano, "¿A qué hora me manda la lista? Dijimos a las seis. Yo ceno a las siete.")],
      tarea: elige("Treinta clientes del principio", "Los que no se fueron", "Estas semanas les llegaron tarde, cambiado o dos veces. Y siguieron pidiendo.",
        o("Escribirles a mano, uno por uno", 4, { confianza: 4, aficion: 3 }, "Se te acabó la pluma en el 22. Hubo quien enmarcó la suya."),
        o("Mandarles el mismo mensaje a todos", 1, { aficion: 1 }, "Contestaron con pulgares. Veintiún pulgares."),
        o("Ya no da tiempo", 1, { confianza: -1 }, "En la tarde, uno preguntó si ya solo les venden a los grandes.")),
    },
    {
      notas: [n("Alguien que le surtía a la cadena", "Suerte hoy. Nada más un consejo: a mí me dejaron en un día, por uno más barato. Me quedé con siete camiones.")],
      tarea: elige("La puerta de la bodega", "La licenciada llegó antes que todos", "Son las siete. Trae casco, está sola y se le enfrió el café.",
        o("Llevarle otro y quedarte a platicar", 3, { confianza: 4, animo: 1 }, "Empezó cargando cajas, hace 20 años. Por eso cuenta todo dos veces."),
        o("Saludarla y seguir", 1, { confianza: 1 }, "«No se preocupe por mí», dijo. Se veía que sí."),
        o("Aprovechar para venderle más", 1, { confianza: -3 }, "Cerró su libreta. No era el momento.")),
    },
  ];
}
