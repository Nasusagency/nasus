/** Atención a clientes en la distribuidora: quince días de contestar, dar la cara y escuchar. Mismas reglas al escribir que en `distribuidora-compras.ts`. */
import type { GenteD, MundoD } from "./distribuidora-mundo";
import { arma, elige, n, o, oye } from "./empresa-piezas";
import type { Dia } from "./guion";

const LUNES = "Una llamada", MATI = "Los mensajes";

export function atencion(x: MundoD, q: GenteD): readonly Dia[] {
  return [
    {
      notas: [n(LUNES, "Un señor: «Nada más hablo para dar las gracias por lo del sábado. Dígale que ya camino mejor». Colgó. No está en la lista de clientes."), oye("Junto al teléfono", "Meche anota los pedidos en el papel que tenga a la mano. Hoy fue el de las tortillas.")],
      tarea: elige(MATI, "Cuarenta y tres sin contestar", "El más viejo es de hace nueve días. El más nuevo dice nada más: «¿?».",
        o("Contestarlos todos, uno por uno", 4, { aficion: 4, confianza: 2 }, "A 17 ya se les había olvidado qué pedían. A todos les gustó que alguien contestara."),
        o("Contestar los de hoy", 1, { aficion: 1 }, "Quedan 36. El de «¿?» ahora dice «¿¿??»."),
        o("Poner un mensaje automático que diga que todo va en camino", 1, { caja: -500, aficion: 3, bandera: "automatico" }, "«¡Tu pedido va en camino!», le dice a todo el mundo. También a quien no pidió nada.", "El mensaje automático dice que todo va en camino, aunque no sea cierto")),
    },
    {
      notas: [n("Las notas de la semana pasada", "Las revisaste una por una: cuatro de cada diez pedidos llegaron al segundo o al tercer día.")],
      tarea: elige(q.jefe, "Pon que nueve de cada diez", "En la entrada va un letrero: «9 de cada 10 clientes están contentos». Eso dicen todas las empresas.",
        o("Preguntarles a veinte clientes de verdad", 4, { confianza: 4, aficion: 1, jefe: -1 }, "Seis de veinte están contentos. Ya sabes por dónde empezar: por los otros catorce."),
        o("Dejar el letrero para después", 1, {}, "Sigue en blanco. Por lo menos no miente."),
        o("Poner el nueve de cada diez", 1, { aficion: 3, jefe: 3, bandera: "nueveDeDiez" }, "Quedó precioso. Un cliente se le quedó viendo mucho rato.")),
    },
    {
      notas: [oye("Junto al teléfono", "Meche tapó la bocina para decir: «Es la tercera vez que llama hoy». Nadie volteó.")],
      tarea: elige("Una pastelería", "¿Ustedes son los del calendario?", "Se repartieron 200 calendarios con el teléfono mal. Quien llama a la distribuidora le contesta una pastelería.",
        o("Ponerte de acuerdo con la pastelería: $500", 3, { caja: -500, aficion: 6 }, "Ahora contestan: «Aquí no es, pero hay de tres leches». Los clientes están encantados."),
        o("Recogerlos y volver a imprimir: $1,500", 2, { caja: -1_500 }, "Recogieron 140. Los otros 60 ya tienen cumpleaños apuntados."),
        o("Esperar a que nadie se dé cuenta", 1, { confianza: -2, aficion: -1 }, "En la pastelería ya se saben los nombres de todos sus clientes.", "Hay 200 calendarios con el teléfono de otro negocio")),
    },
    {
      notas: [n("Un cliente", "Yo guardo todas mis notas y las comparo. Con regla. Nada más para que sepan.")],
      tarea: elige(MATI, "¿Dónde viene mi pedido?", "Diez personas preguntaron lo mismo antes de las once. Nadie en la oficina lo sabe.",
        o("Subirte con Nely y avisar antes de cada parada", 4, { aficion: 2, confianza: 3, animo: 2 }, "«Es la primera vez que me avisan», dijo una señora. Nely puso su música."),
        o("Contestarles que llega hoy, sin hora", 1, { aficion: 1 }, "Tres cancelaron su comida para esperarte."),
        o("Decirles a los diez que son los siguientes", 1, { aficion: 4, bandera: "siguientes" }, "Los diez colgaron contentos.", "Se les dijo a diez clientes que eran los siguientes")),
    },
    {
      notas: [n(q.meche, "Ya me preguntaron cuatro veces si hoy hay sobre. Yo digo que sí. ¿Sí?")],
      tarea: elige(q.jefe, "Hoy contesto yo", "Extraño hablar con la gente. Dame el teléfono.",
        o("Sentarte con él y anotar lo que prometa", 4, { aficion: 5, confianza: 1, jefe: 2 }, "Prometió once cosas. Cinco se podían. Los clientes no querían colgar."),
        o("Dárselo y cruzar los dedos", 2, { aficion: 3, jefe: 3 }, "Platicó cuarenta minutos con la primera. Había otros nueve esperando."),
        o("Decirle que luego", 1, { jefe: -3 }, "Se quedó viendo el teléfono como quien ve un pastel en un aparador.")),
    },
    {
      notas: [n(LUNES, "Otra vez el señor: «Dele las gracias. Dígale que no hacía falta la cobija, pero qué bueno que la trajo». Ya no alcanzaste a preguntarle cómo se llama."), n("Diez clientes", "¿Se acuerda de que yo era el siguiente? Ya comparamos. Los diez éramos el siguiente.", "siguientes")],
      tarea: elige("Un correo «de la fábrica»", "URGENTE: cambiamos de banco", "Desde hoy depositen en esta cuenta nueva. Es importante que sea antes de las 2. Atentamente, Ing. Salas.",
        o("Llamarle a Salas al número de siempre y avisarle al equipo", 2, { confianza: 1, equipo: 3 }, "«Yo no mandé nada», dijo. Finanzas ya tenía los datos copiados."),
        o("No contestar", 1, {}, "Al rato llegó otro, con más signos de admiración."),
        o("Pasárselo a Finanzas para que deposite", 1, { caja: -7_000, confianza: -2 }, "Se depositaron $7,000. La fábrica sigue preguntando por su dinero.", "Se depositaron $7,000 en una cuenta que no era de la fábrica")),
    },
    {
      notas: [n("Quien le surtía antes a la cadena", "¿Montaño? No le asustan los problemas. Le asusta que se los escondan. Yo aprendí tarde.")],
      tarea: arma("Un cliente", "¿Y ahora qué hago con esto?", "Me llegaron dos veces las mismas seis cajas. ¿Las pago? ¿Las regreso? ¿Me las quedo?",
        "Contéstale para que no tenga que volver a preguntar.", ["Dice qué pasó, en una línea", "Dice qué hacer y qué no", "Dice cuándo queda resuelto"], [
          ["Su pedido se anotó dos veces: por teléfono y por mensaje. El error fue nuestro.", 0],
          ["No las pague ni las mueva: esas seis no se le van a cobrar.", 1],
          ["Mañana, cuando le lleven lo demás, las recogemos.", 2],
          ["Lamentamos cualquier inconveniente.", "paja"],
          ["Estamos mejorando para servirle mejor.", "paja"],
          ["¿Está seguro de que no las pidió?", "mal"],
          ["Quédeselas y luego vemos.", "mal"],
        ],
        [{ aficion: 2, confianza: 4 }, "Las tenía junto a la puerta con un papelito: «Estas son las suyas»."],
        [{ confianza: 1 }, "Llamó dos veces para preguntar lo que faltaba."],
        [{ confianza: -4 }, "Las seis cajas siguen en su pasillo. Ya les puso una planta encima."]),
    },
    {
      notas: [n(MATI, "Hoy a nadie se le contestó «va en camino» por error. Hoy se contestó cuarenta veces.", "automatico"), n(LUNES, "Un señor llama todos los lunes para dar las gracias por «lo del sábado». Le preguntaste a Meche. «Uy, desde hace meses», dijo.")],
      tarea: elige("Alguien que vende seguros", "¿Me pasa su lista de clientes?", "Nada más los teléfonos. A cambio les hago publicidad. Todos la dan.",
        o("Decirle que no, y preguntarles a los clientes si les interesa", 3, { aficion: 3, confianza: 3 }, "A cuatro sí les interesó. A todos les gustó que les preguntaras."),
        o("Decirle que no", 1, { aficion: 1 }, "«Todos la dan», repitió. Colgó."),
        o("Pasársela: no es ningún secreto", 1, { aficion: 1, confianza: -4 }, "Hoy les llamaron a todos. A la hora de la comida.", "Se le dieron los teléfonos de los clientes a alguien de fuera")),
    },
    {
      notas: [n(q.meche, "Lo de que cerramos… creo que salió de mí. Mi sobrina me oyó llorar por teléfono. No se lo diga a nadie, por favor.")],
      tarea: elige("El escritorio de Meche", "Le gritaron veinte minutos", "Un cliente le gritó por teléfono. Ella dice que no pasa nada. Lleva media hora viendo la misma nota.",
        o("Contestar tú la siguiente y que salga a caminar", 3, { animo: 5, equipo: 1 }, "El cliente volvió a llamar y se cansó antes que tú. Meche regresó con dos cafés."),
        o("Decirle que no se lo tome personal", 1, { animo: 1 }, "«No, si no», dijo. Siguió viendo la misma nota."),
        o("Decirle que el cliente siempre tiene la razón", 1, { aficion: 1, animo: -7 }, "Volvió a contestar. Ya no dice su nombre.", "Un cliente le gritó a Meche y se le pidió que aguantara")),
    },
    {
      notas: [n(q.elvira, "Si mañana no hay qué vender, pues cierro la semana y me pongo a ver mis novelas, ¿verdad? Ja, ja.")],
      tarea: arma("Meche", "¿Qué les decimos?", `Ya me están llamando por las cajas de ${x.p[0]}. ¿Me escribe el aviso para mandarlo a todos?`,
        "Escribe el aviso. No va a haber completo para nadie hasta el miércoles.", ["Dice qué falta, sin rodeos", "Dice cuándo llega", "Dice qué puede hacer quien no pueda esperar"], [
          [`Hoy no tenemos suficientes cajas de ${x.p[0]}: le va a llegar menos de lo que pidió.`, 0],
          ["El miércoles llega el camión de la fábrica y se completa.", 1],
          ["Si no puede esperar, llámeme y vemos juntos quién le puede prestar.", 2],
          ["Agradecemos su comprensión.", "paja"],
          ["Siempre pensando en usted.", "paja"],
          ["Hubo un problemita, pero todo bien.", "mal"],
          ["La culpa es de la fábrica.", "mal"],
        ],
        [{ confianza: 6 }, "Hubo quien contestó: «Me quedan tres, ¿a quién le presto?»."],
        [{ confianza: 2 }, "La mitad volvió a llamar para preguntar cuándo."],
        [{ confianza: -6 }, "Meche tuvo que explicarlo 31 veces. Cada vez sonaba peor."]),
    },
    {
      notas: [n(LUNES, "«¿Está el patrón? ¿No? Dígale que Chema dice que la caja verde es la buena». Ya tiene nombre."), n(q.elvira, "Sí vendí el sábado. Poquito, pero vendí. Les mandé pan.", "chicosPrimero"), n(q.elvira, "Vi sus cajas en la tienda grande. Muy bien acomodadas.", "cadenaPrimero")],
      tarea: elige(q.elvira, "¿Hay alguien ahí?", "El sistema nuevo contesta el teléfono: «Para pedidos, marque 1». Doña Elvira lleva cuatro minutos marcando.",
        o("Dejar dos opciones, y que en el 0 conteste una persona", 3, { aficion: 2, confianza: 4 }, "Doña Elvira ya marca el 0 nada más para saludar."),
        o("Mandarles un instructivo", 1, {}, "Nadie lee un instructivo para hablar por teléfono."),
        o("Ya se acostumbrarán", 1, { confianza: -4 }, "Hoy entró la mitad de las llamadas. La otra mitad les tocó a los del Valle.", "Los clientes no logran hablar con una persona")),
    },
    {
      notas: [oye("En la oficina", "Chela hojeó el manual nuevo. Se detuvo en la página 4 y lo dejó en la mesa, muy derechito.")],
      tarea: arma("Los clientes", "¿Cómo se pide ahora?", "Hay que explicarlo en una hoja. Don Rubén ya escribió tres, por los dos lados. Empiezan con la historia de su abuelo.",
        "Escríbela de nuevo. Tiene que caber en media hoja y entenderse a la primera.", ["Dice cómo se pide", "Dice hasta qué hora", "Dice qué hacer si no se puede"], [
          ["Para pedir, mande un mensaje con tres cosas: qué quiere, cuántas cajas y para qué día.", 0],
          ["Pida antes de las cuatro. Lo que llegue después entra al día siguiente.", 1],
          ["¿No puede por mensaje? Llame y pregunte por Meche.", 2],
          ["Todo empezó con mi abuelo y una carretilla.", "paja"],
          ["Nos renovamos para servirle mejor.", "paja"],
          ["Ya no se reciben pedidos como antes.", "mal"],
          ["Para cualquier duda, consulte el sistema.", "mal"],
        ],
        [{ aficion: 5, confianza: 1 }, "Un niño de ocho años la leyó en voz alta y le explicó a su mamá cómo se pide."],
        [{ aficion: 1 }, "Se entiende casi todo. Por lo que falta llamaron once."],
        [{ aficion: -1, confianza: -1 }, "Alguien la usó para envolver un foco."]),
    },
    {
      notas: [n("Una clienta", "Si se van a dedicar a los grandes, díganmelo con tiempo. No me ofendo. Nada más necesito saber.")],
      tarea: elige("Una publicación con 40 corazones", "Gracias, Don Rubén", "Una clienta cuenta que ayer le llevaron su pedido en plena lluvia, sin cobrarle. No fueron ustedes. Fueron los del Valle.",
        o("Decirle quién fue y darles las gracias a ellos", 3, { aficion: 1, confianza: 5, bandera: "honesto" }, "Los del Valle contestaron: «Vaya». Luego: «Gracias»."),
        o("No decir nada", 1, {}, "Ya son 60 corazones. Cada uno pesa tantito."),
        o("Compartirla", 1, { aficion: 4, confianza: -4, jefe: 2 }, "Don Rubén la imprimió. El chofer de los del Valle también la vio.", "Se presumió una entrega que hizo la competencia")),
    },
    {
      notas: [n("Chema, por teléfono", "Me lastimé la pierna y ya no pude abrir mi tienda. Él viene los sábados y me trae cosas para que venda en mi puerta. Me da pena. No quiero que vengan a verme por lástima.")],
      tarea: elige("Mañana", "¿Y si algo sale mal?", "Mañana sale el tráiler y además las rutas de siempre. Algo va a fallar. ¿Quién les avisa a los clientes, y qué les dice?",
        o("Escribir hoy qué decir si se atrasa, si falta o si se rompe", 3, { confianza: 1, bandera: "sobres" }, "Son tres sobres. El tercero dice: «Ábrase con calma»."),
        o("Escribir solo el aviso de que todo salió bien", 2, { aficion: 1 }, "Quedó muy alegre. Ojalá se pueda mandar."),
        o("Ya se nos ocurrirá algo", 1, { confianza: -1 }, "Se te ocurrió a las tres de la mañana. No lo apuntaste.", "Nadie sabe qué decir si mañana algo sale mal")),
    },
    {
      notas: [n(q.meche, "Hoy contesto yo. Con mi nombre.")],
      tarea: arma(q.elvira, "¿Es cierto lo que dicen?", "Dicen que ahora nada más les van a vender a los grandes. Yo prefiero preguntar.",
        "Contéstale. Se decide hoy, y todavía no sabes cómo va a quedar.", ["Contesta lo que preguntó", "Dice qué falta por saber", "Dice cuándo le avisa, pase lo que pase"], [
          ["Sí nos lo propusieron: venderle todo a una sola cadena.", 0],
          ["Lo decidimos hoy. Todavía no sé cómo va a quedar.", 1],
          ["A las cinco le llamo yo, sea cual sea la respuesta.", 2],
          ["Usted es muy importante para nosotros.", "paja"],
          ["Qué gusto saludarla.", "paja"],
          ["Para nada. ¿Quién le dijo eso?", "mal"],
          ["No se preocupe.", "mal"],
        ],
        [{ confianza: 6 }, "Lo pensó un rato. «Yo no pondría todos los huevos con una sola señora», contestó."],
        [{ confianza: 2 }, "«Gracias por contestarme», puso. Y luego: «¿Pero sí o no?»"],
        [{ confianza: -3 }, "No volvió a preguntar. Ya se lo habían contado en dos lados."]),
    },
  ];
}
