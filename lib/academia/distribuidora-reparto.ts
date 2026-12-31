/** Reparto en la distribuidora: quince días de que cada caja llegue a donde va. Mismas reglas al escribir que en `distribuidora-compras.ts`. */
import type { GenteD, MundoD } from "./distribuidora-mundo";
import { arma, elige, n, o, oye } from "./empresa-piezas";
import type { Dia } from "./guion";

export function reparto(x: MundoD, q: GenteD): readonly Dia[] {
  return [
    {
      notas: [n("La camioneta vieja", "Amaneció con 22 kilómetros más que el viernes. En el asiento hay una cobija y un termo. Los fines de semana no trabaja nadie."), oye("En el patio", "Finanzas pasó cargando una carpeta enorme. Se le iban cayendo papelitos.")],
      tarea: elige("Los cuatro camiones", "¿Qué trae cada uno?", "Hay cajas de ayer, de antier, y una que nadie sabe de quién es.",
        o("Bajarlo todo y volver a cargar por parada", 5, { fuerza: 2, caja: 1_000, bandera: "limpios" }, "La caja sin dueño decía «Urgente». Era del mes pasado. Debajo de un tapete había $1,000."),
        o("Acomodar solo lo de hoy", 2, { fuerza: 1 }, "Lo de hoy ya se encuentra. Lo de antier sigue de paseo."),
        o("Que salgan así", 1, { fuerza: -1 }, "Toño se fue con diez pedidos y regresó con once.", "Los camiones salieron sin que nadie supiera qué llevan")),
    },
    {
      notas: [n(q.tono, "¿Van a hacer rutas nuevas? A mí me gusta la mía. Paso por Olmo.")],
      tarea: elige(q.nely, "Tres veces por la misma calle", "La lista de paradas venía revuelta. Nely pasó tres veces frente al mismo semáforo. «Ya me saluda el de los periódicos», dice.",
        o("Irte con ella todo el día y armar la ruta", 5, { caja: 2_000, confianza: 2, animo: 1, bandera: "ruta" }, "Donde el mapa decía izquierda, ella dijo: «Hoy ahí hay tianguis». Tenía razón. Se ahorraron $2,000 de gasolina."),
        o("Acomodar la lista en un mapa", 2, { caja: 1_000 }, "En el mapa se ve perfecta. El mapa no sabe del tianguis."),
        o("Pedirle que se apure", 1, { confianza: -1, animo: -2 }, "«Claro», dijo. Y volvió a pasar por el semáforo.", "Se le pidió a Nely que se apure, sin arreglar la ruta")),
    },
    {
      notas: [n("Los papeles de ayer", "Ahí está quién recibió qué. Son once direcciones: con dos camiones se arregla en una tarde.")],
      tarea: elige("Una clienta", "Esa no es mi firma", "El papel dice «entregado» y trae una firma. Ella dice que no es la suya y que no le llegó nada.",
        o("Ir a verla, con el papel en la mano", 4, { confianza: 4 }, "Lo recibió el vecino. Lo tenía guardado con una nota: «Esto no es mío»."),
        o("Mandarle otro", 1, { caja: -300 }, "Le llegó. El primero apareció el viernes."),
        o("Contestarle que el papel dice que sí", 1, { confianza: -4 }, "«Pues que me lo surta el papel», contestó.", "Una clienta dice que no recibió su pedido y se le contestó que sí")),
    },
    {
      notas: [oye("En el patio", "Nely enseñó una foto de sus hijos dormidos. «Así los conozco yo», dijo, y se rió poquito.")],
      tarea: elige("El tablero de las llaves", "No aparece la del camión 2", "Es la única que hay. La última vez la traía alguien que hoy descansa.",
        o("Buscarla entre todos y sacarle tres copias", 3, { animo: 1, confianza: 1, fuerza: 1 }, "Estaba en el refrigerador, junto a un yogur. Ahora hay cuatro, y cada una tiene nombre."),
        o("Llamar a un cerrajero: $800", 1, { caja: -800 }, "Tardó dos horas y once segundos. Los once segundos fueron abrirlo."),
        o("Que salgan tres camiones y ya", 1, { caja: -2_500, confianza: -1 }, "Veintidós clientes se quedaron esperando.", "Un camión no salió porque nadie encontró la llave")),
    },
    {
      notas: [n(q.tono, "Hoy me vine caminando. Está bonito el camino. Hora y cuarto.")],
      tarea: arma(q.tono, "No me quieren recibir", "Estoy en la puerta y dicen que ellos no pidieron nada. Traigo doce cajas y se me junta lo demás. ¿Qué hago?",
        "Contéstale para que pueda moverse.", ["Dice qué hacer primero", "Dice qué no hacer", "Dice cuándo vuelven a hablar"], [
          ["Pídeles que te enseñen su último pedido y mándame una foto.", 0],
          ["No dejes las cajas ahí ni pidas que te firmen.", 1],
          ["En diez minutos te llamo, con la respuesta o con la siguiente parada.", 2],
          ["Échale ganas, Toño.", "paja"],
          ["Qué raro.", "paja"],
          ["Tú ve cómo le haces.", "mal"],
          ["Déjalas en la banqueta y vente.", "mal"],
        ],
        [{ confianza: 3, fuerza: 1 }, "Era la puerta de junto. Le ofrecieron agua."],
        [{ confianza: 1 }, "Esperó media hora. Lo demás llegó tarde."],
        [{ confianza: -3 }, "Las doce cajas durmieron en la banqueta. Amanecieron nueve."]),
    },
    {
      notas: [n("La camioneta vieja", "Otra vez 22 kilómetros de más. Alguien le puso gasolina y le limpió el parabrisas. Quien roba no limpia el parabrisas."), n(q.tono, "Oiga… nada. Luego le cuento.")],
      tarea: elige("La puerta de carga", "Todos quieren salir primero", "Hay cuatro camiones y una sola puerta. Don Rubén dice que primero el que lleva lo de su compadre.",
        o("Hacer turnos de carga que todos vean", 3, { equipo: 4, fuerza: 1, jefe: -1 }, "Nely va primero, porque su ruta es la más larga. Lo propuso Toño."),
        o("Que cargue primero quien llegue primero", 1, {}, "Mañana van a llegar a las cinco."),
        o("Que pase primero el de Don Rubén", 1, { jefe: 3, equipo: -3, confianza: -2 }, "El compadre recibió lo suyo a las nueve. Los demás, cuando se pudo.")),
    },
    {
      notas: [n(q.jefe, "Las tarimas golpeadas, sácalas antes de las nueve. A donde sea. Y no comentes.")],
      tarea: elige("El patio", "¿Y si se queda uno tirado?", "Un día, un camión se va a descomponer con treinta pedidos adentro. Hoy nadie sabe qué se hace.",
        o("Practicarlo: quién llama, a quién, y qué camión va", 3, { animo: 2, confianza: 1, bandera: "plan" }, "La primera vez llamaron todos al mismo tiempo. La segunda, Meche llevó la cuenta."),
        o("Pegar una lista de teléfonos", 1, {}, "El de la grúa es de hace seis años."),
        o("Aquí nunca ha pasado nada", 1, { animo: -2 }, "«A mí sí», dijo Toño. «Dos veces».", "No hay plan para cuando se descomponga un camión")),
    },
    {
      notas: [n(q.tono, "Yo sé quién fue lo de las cajas. Prometí no decirlo. Si quieren, échenme la culpa a mí."), oye("En la bodega", "La licenciada pidió ver el baño. Nadie esperaba eso.")],
      tarea: elige("El patio", "Quedan cuarenta tarimas", "Para el pedido de la cadena hacen falta sesenta. Nadie las contaba: se acaban siempre de sorpresa.",
        o("Pedir prestadas y marcar cuándo hay que pedir más", 3, { fuerza: 1, confianza: 1 }, "Pintaste una raya en la pared. Si se ve, es que ya toca pedir."),
        o("Pagar para que lleguen mañana: $1,500", 1, { caja: -1_500 }, "Llegaron. También llegó la factura."),
        o("Mandar las cajas sueltas", 1, { confianza: -3 }, "Salieron treinta cajas. Llegaron treinta cajas y doce preguntas.")),
    },
    {
      notas: [n(q.jefe, "Ya no revisen tanto. Total, ¿quién va a contar tantas cajas?"), n(q.meche, "La ruta de Toño la hizo un muchacho que no conoce la ciudad. Nueve pedidos regresaron.", "tonoFuera")],
      tarea: elige("La mesa de surtido", "Dos corren y tres esperan", "Para armar un pedido pasan cinco personas. Dos no paran y tres miran el reloj.",
        o("Sentarte dos horas a ver, con un reloj", 5, { fuerza: 4, animo: 1 }, "El problema era la impresora: hay una, y está en el otro piso. La bajaste. Salieron cuarenta cajas más."),
        o("Pedirles a todos que aprieten", 1, {}, "Apretaron. La impresora no."),
        o("Poner a otra persona", 1, { fuerza: -1 }, "Ahora son cuatro mirando el reloj.")),
    },
    {
      notas: [n(q.nely, "La vieja anda rara del freno. Se me fue hasta el fondo. No le digas a nadie, que luego regañan a los demás.")],
      tarea: elige("Las seis de la tarde", "Quedaron nueve arriba del camión", "Ya no hay tiempo de entregarlos hoy. Nadie les ha dicho nada a los nueve.",
        o("Llamarles uno por uno", 4, { confianza: 4 }, "Siete dieron las gracias. Uno te contó toda su semana. El último abre hasta las ocho: todavía llegaste."),
        o("Mandarles un mensaje mañana temprano", 1, { confianza: -1 }, "Lo leyeron en la puerta, esperando."),
        o("No decir nada: mañana se entregan", 1, { confianza: -5 }, "Llamaron los nueve. Al mismo tiempo.", "Nueve pedidos no se entregaron y a nadie se le avisó")),
    },
    {
      notas: [n("La camioneta vieja", "22 kilómetros más. En la guantera hay un papelito con una dirección: calle Olmo 14. La letra tiembla tantito.")],
      tarea: arma("Una clienta", "¿Sí llega hoy?", "Con este clima ya no sé. Necesito saber si espero o si cierro. Gracias.",
        "Contéstale la verdad: todavía no se sabe.", ["Contesta lo que preguntó", "Dice por qué, sin exagerar", "Dice cuándo le vuelve a avisar"], [
          ["Todavía no lo sé, y prefiero decírselo así.", 0],
          [`Con ${x.tormenta} los camiones van despacio, para que todo llegue completo.`, 1],
          ["A las cuatro le escribo con un sí o con un no.", 2],
          ["Estamos trabajando para servirle.", "paja"],
          ["Qué clima, ¿verdad?", "paja"],
          ["Sí, claro, ahorita llega.", "mal"],
          ["No es culpa nuestra que se ponga así.", "mal"],
        ],
        [{ confianza: 4 }, "A las cuatro fue un «no». Contestó: «Gracias. Me dio tiempo de pasar por mis hijos»."],
        [{ confianza: 1 }, "Esperó hasta las siete, por si acaso."],
        [{ confianza: -4 }, "Esperó hasta las nueve, con la luz prendida."]),
    },
    {
      notas: [n("Alguien del almacén", "Fui yo quien las cerró mal. Mi bebé está enfermo y llevo tres noches sin dormir. No quería que me corrieran.")],
      tarea: elige("La calle", "¿Dónde se para un tráiler?", "El viernes llega uno de 16 metros. La calle tiene seis de ancho y un puesto de jugos en la esquina.",
        o("Medir la calle y hablar con los vecinos", 4, { confianza: 2, aficion: 1, bandera: "anden" }, "La señora de los jugos se mueve si le compran catorce. Trato hecho."),
        o("Preguntarle al del tráiler", 1, {}, "«Yo quepo donde sea», dijo. Eso dicen todos."),
        o("Que vea cómo le hace", 1, { confianza: -2 }, "Alguien va a tener que mover once coches a las siete de la mañana.", "Nadie sabe dónde se va a parar el tráiler")),
    },
    {
      notas: [n("Un chofer de los del Valle", "Nuestro montacargas quedó en seco. Si un día lo ocupan, pregúntenme a mí. No al patrón.")],
      tarea: elige("El montacargas", "Suena como un gato adentro de un tambor", "Sin él, el tráiler se carga a mano. Faltan dos días.",
        o("Arreglarlo hoy: $2,500", 3, { caja: -2_500, fuerza: 1, bandera: "montacargas" }, "Era una pieza del tamaño de una galleta."),
        o("Ponerle grasa", 1, { bandera: "montacargasGrasa" }, "El gato se calló. El tambor no."),
        o("Aguanta hasta el viernes", 1, { bandera: "montacargasIgual" }, "Le pusieron un nombre: «Ojalá».", "El montacargas está fallando y nadie lo ha arreglado")),
    },
    {
      notas: [n("Un papelito", "Calle Olmo 14 queda a once kilómetros. Once de ida y once de vuelta.")],
      tarea: elige("El papelito de la guantera", "Veintidós kilómetros", "Hoy la ruta pasa cerca de la calle Olmo. Podrías tocar.",
        o("Ir y tocar la puerta", 3, { animo: 3, bandera: "olmo" }, "Abrió un señor con bastón y un álbum de fotos. En la primera está Don Rubén, joven, con un solo camión. Preguntó si mañana necesitan manos."),
        o("Preguntarle a Toño", 1, { confianza: 1 }, "«Pregúntale al jefe», dijo. Y se puso rojo."),
        o("Dejarlo así", 1, {}, "El papelito volvió a la guantera.")),
    },
    {
      notas: [n(q.nely, "Hoy vinieron mis hijos a ver el tráiler. Despiertos."), n("Los nietos del señor de Olmo", "Mi abuelo dice que aquí empezó todo. ¿Dónde nos ponemos?", "olmo")],
      tarea: elige("El chofer del tráiler", "Me falta una", "Su cuenta trae una caja menos que la de ustedes. Alguno de los dos está mal.",
        o("Volver a contar entre los dos, con calma", 3, { fuerza: 1, confianza: 2 }, "Estaban todas. Había un gato dormido encima de una."),
        o("Poner una más, por si acaso", 1, { caja: -200 }, "Ahora sobra una. Eso también está mal."),
        o("Decirle que está completo", 1, { confianza: -4 }, "Firmó. Va a contar allá, con la licenciada.", "Hubo una diferencia en la cuenta y se dijo que estaba completo")),
    },
  ];
}
