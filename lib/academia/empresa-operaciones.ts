/** Operaciones en una empresa: quince días de que todo llegue, funcione y sea seguro. Mismas reglas al escribir que en `empresa-producto.ts`. */
import { Mayus, type Mundo } from "./empresa-mundo";
import { arma, elige, n, o, oye, type Gente } from "./empresa-piezas";
import type { Dia } from "./guion";

export function operaciones(x: Mundo, q: Gente): readonly Dia[] {
  const { cosas, uno, material } = x, g = x.o, transporte = x.transporte;
  return [
    {
      notas: [n(q.beto, "Yo cargo, manejo y entrego. Nadie me pregunta nunca nada. Qué bueno que llegaste."), oye("En el taller", "Lupe se le quedó viendo a Bertha. Dijo que la otra máquina hacía ese mismo ruidito.")],
      tarea: elige("La bodega", "200 cajas sin nombre", "Una dice «material». Otra dice «esto no es material». Nadie sabe qué hay en las demás.",
        o("Abrirlas todas, contarlas y ponerles nombre", 5, { fuerza: 2, caja: 1_000, bandera: "bodega" }, `Había más ${material.replace(/^(el|la) /, "")} de lo que creían, unas luces de fiesta y un gato. El gato se queda.`),
        o("Contar solo lo que se usa diario", 2, { fuerza: 1 }, "Ya sabes qué hay en la primera fila."),
        o("Ponerles «varios» a todas", 1, { fuerza: -1 }, "Ahora hay 200 cajas que dicen «varios».", "Nadie sabe qué hay en la bodega")),
    },
    {
      notas: [n(q.beto, "Oí que van a prometer que todo llega en tres días. Yo le echo ganas, pero no vuelo.")],
      tarea: elige("El reparto", "Tres veces por la misma calle", "Beto hace las entregas como se le van ocurriendo. Hoy pasó tres veces frente a la misma señora. Ya lo saluda.",
        o("Irte con él todo el día y armar la ruta juntos", 5, { caja: 2_000, confianza: 2, animo: 1, bandera: "ruta" }, "Acomodaron las entregas por zona. Terminaron dos horas antes. Beto te invitó un jugo."),
        o("Dibujarle la ruta en un mapa", 2, { caja: 1_000 }, "Quedó mejor. No sabías que esa calle es de un solo sentido. Beto sí."),
        o("Decirle que se apure", 1, { confianza: -1, animo: -2 }, "Se apuró. Tres cajas llegaron con una esquina aplastada.", "Por las prisas llegaron cajas golpeadas")),
    },
    {
      notas: [n("Una vecina", "¿Ustedes son los de las cajas? A mí me llegó la de mi hermana, y a ella la mía. Ya nos las cambiamos.")],
      tarea: elige("La señora Elvira, 81 años", "Mi pedido no ha llegado", "En el cuaderno dice «entregado». Ella dice que lleva desde el lunes viendo por la ventana.",
        o("Ir tú a buscarlo, casa por casa", 4, { confianza: 4 }, "Lo tenía el vecino del 8. Lo estaba cuidando y no se animaba a tocarle. Hoy cenan juntos."),
        o("Mandarle otro", 1, { caja: -300 }, "Le llegó al otro día. Alguien, en algún lado, tiene uno de más."),
        o("Contestarle que ya está entregado", 1, { confianza: -4 }, "«Entonces venga a buscarlo a mi sala, porque yo no lo veo».", "A una clienta se le dijo que su pedido ya había llegado, y no lo tiene")),
    },
    {
      notas: [oye("En el taller", "Dos ya fueron con Finanzas: si a Lupe le suben, ellos también quieren.")],
      tarea: elige("La puerta", "No aparece la llave", "Solo hay una llave del taller. Ayer estaba en su clavo. Hoy, no.",
        o("Buscarla entre todos y sacar tres copias, con lista", 3, { animo: 1, confianza: 1, fuerza: 1 }, "Estaba en el refrigerador, dentro del almuerzo de Don Rubén. Ahora hay cuatro y se sabe quién las tiene."),
        o("Cambiar la chapa: $800", 1, { caja: -800 }, "El cerrajero tardó diez minutos. Cobró como si hubieran sido diez horas."),
        o("Dejar abierto, nada más por hoy", 1, { caja: -2_500, confianza: -1 }, "En la mañana faltaban dos cajas y una silla.", "El taller se quedó abierto toda la noche")),
    },
    {
      notas: [n(q.beto, "Si hoy no va a haber sobre completo, dímelo tú primero. No me quiero enterar en el pasillo.")],
      tarea: arma("Una persona que ayuda a Beto", "¿Y ahora qué hago?", "Hola. Es mi primer día. Me dijeron: «Lleva esto a la biblioteca». Y se fueron. ¿Qué hago?",
        "Escríbele para que salga a la primera.", ["Dice a dónde y a qué hora", "Dice qué revisar antes de salir", "Dice qué hacer si nadie abre"], [
          ["Es en la biblioteca de la plaza, por la puerta de atrás, antes de las doce.", 0],
          ["Antes de salir cuenta las cajas: son seis, y ninguna debe ir golpeada.", 1],
          ["Si nadie abre, no la dejes en la entrada. Espera diez minutos y avísame.", 2],
          ["Gracias por echarnos la mano.", "paja"],
          ["Nos importan mucho las bibliotecas.", "paja"],
          ["Está fácil, todos saben dónde es.", "mal"],
          ["Tú llega y ahí ves.", "mal"],
        ],
        [{ confianza: 3, fuerza: 1 }, "Llegó a las 11:40, con seis cajas y una sonrisa. Mandó foto."],
        [{ confianza: 1 }, "Llegó con cinco. La sexta estaba aquí, junto a la puerta."],
        [{ confianza: -3 }, "Está en otra biblioteca. Dice que ahí nadie pidió nada."]),
    },
    {
      notas: [n(q.inspectora, "Esta semana me toca su calle. No digo qué día.")],
      tarea: elige("El tablero de las llaves", `Tres personas quieren ${transporte} a las 10`, "Ventas, para una entrega. Redes, para unas fotos. Y Don Rubén, para llevar un sillón.",
        o("Juntarlos y hacer un horario que todos vean", 3, { equipo: 4, fuerza: 1, jefe: -1 }, "El sillón sale a las siete de la mañana. Don Rubén no está contento. El sillón tampoco."),
        o("Que se la lleve quien llegue primero", 1, {}, "Hubo carreras en el pasillo."),
        o("Dársela a Don Rubén, que es el jefe", 1, { jefe: 3, equipo: -3, confianza: -2 }, "El sillón llegó perfecto. Dos pedidos, no.")),
    },
    {
      notas: [n(q.beto, `Todos los días, a las 4, viene un niño por ${uno}. Hoy vi a dónde l${g} lleva: a la casa de enfrente, la del 14. Siempre tiene las cortinas cerradas.`)],
      tarea: elige("El taller", "¿Qué hacemos si se prende?", "Son ocho personas, una máquina y una sola puerta. Nunca han practicado cómo salir.",
        o("Practicarlo hoy, con reloj", 3, { animo: 2, confianza: 1, bandera: "simulacro" }, "La primera vez tardaron cuatro minutos: Toño regresó por su termo. La segunda, cincuenta segundos."),
        o("Pegar un mapa con la salida", 1, {}, "La flecha apunta al baño."),
        o("Aquí nunca ha pasado nada", 1, { animo: -2 }, "Nadie dijo nada. Alguien volteó a ver la puerta.", "Nadie sabe qué hacer si hay una emergencia")),
    },
    {
      notas: [oye("En la oficina", "Finanzas colgó con el seguro y dijo: «Si es hoy, sí. Mañana ya no»."), n("El gato de la bodega", "Dejó un ratón junto a tu silla. Es un regalo.", "bodega")],
      tarea: elige("La bodega", "Se están acabando las cajas", "Quedan para dos días. Quien las hace tarda cuatro.",
        o("Pedir prestadas y marcar cuándo hay que pedir más", 3, { fuerza: 1, confianza: 1 }, "Te prestaron cincuenta. Y ahora hay una raya en la pared: «Cuando lleguen aquí, pide»."),
        o("Pagar para que lleguen mañana: $1,500", 1, { caja: -1_500 }, "Llegan mañana. Carísimas."),
        o("Entregar en bolsas", 1, { confianza: -3 }, "Llegaron bien. Bueno, llegaron.")),
    },
    {
      notas: [oye("En el taller", "Dos se quedaron dormidos sentados. Lupe les echó una cobija encima y siguió trabajando.")],
      tarea: elige("El taller", "Unos corren y otros esperan", "En la mesa tres siempre hay una montaña. Todos dicen que hace falta trabajar más rápido.",
        o("Sentarte dos horas a mirar, con un reloj", 5, { fuerza: 4, animo: 1 }, "Todo se atora en la mesa tres: una sola persona cierra todas las cajas. Pusiste a dos. Se acabó la montaña."),
        o("Pedirle a la mesa tres que se apure", 1, {}, "Se apuró. La montaña también."),
        o("Poner más gente en la mesa uno", 1, { fuerza: -1 }, "Ahora la montaña es más grande.")),
    },
    {
      notas: [n("La hoja de las revisiones", "En esa semana hay un hueco. La firma que falta es la tuya.")],
      tarea: elige("El teléfono", "No deja de sonar", "Son mamás y papás asustados. Y solo hay un teléfono.",
        o("Contestar todas, con calma, y anotar", 4, { confianza: 4 }, "Fueron 37 llamadas. La 36 solo quería saber cómo estabas tú."),
        o("Dejar un mensaje grabado", 1, { confianza: -1 }, "«Por el momento no podemos atenderle». Sonó peor de lo que era."),
        o("Desconectarlo un rato", 1, { confianza: -5 }, "Qué silencio. Qué mala idea.", "Se desconectó el teléfono el día que más llamaban")),
    },
    {
      notas: [n(q.beto, "Yo sí puedo salir con este clima. Déjame demostrarles.")],
      tarea: arma("60 personas que esperan su pedido", "¿Sí llega hoy?", "Todas preguntan lo mismo. Y todas ven por la ventana cómo se está poniendo el cielo.",
        "Los pedidos de la tienda no van a salir hoy. Escríbeles.", ["Dice qué pasa con su pedido", "Les da un día nuevo", "Dice qué hacer si no pueden esperar"], [
          [`Viene ${x.tormenta}, y hoy no vamos a salir con los pedidos de la tienda.`, 0],
          ["El suyo llega el miércoles, antes de las dos de la tarde.", 1],
          ["Si lo necesita antes, conteste este mensaje y se lo tenemos listo para que pase por él.", 2],
          ["Sabemos que su tiempo es muy valioso.", "paja"],
          ["¡Qué clima, verdad!", "paja"],
          ["Llega en cuanto se pueda.", "mal"],
          ["Eso ya no depende de nosotros.", "mal"],
        ],
        [{ confianza: 4 }, "De sesenta, solo dos volvieron a preguntar."],
        [{ confianza: 1 }, "Veinte hicieron la misma pregunta. Justo lo que faltaba decir."],
        [{ confianza: -4 }, "Hubo quien esperó junto a la puerta toda la tarde."]),
    },
    {
      notas: [n(q.lupe, "Sí se puede. Dos noches y ya. Nada más que no se te note la cara de preocupación.")],
      tarea: elige("La plaza", "¿Por dónde camina la gente?", "Van a ser cinco mil personas y hay dos entradas. Alguien tiene que decidir dónde va cada cosa.",
        o("Ir a caminarla tres veces", 4, { confianza: 2, aficion: 1, bandera: "mapa" }, "Una normal, otra con una carriola y otra con los ojos vendados. Moviste casi todo."),
        o("Usar el mapa del año pasado", 1, {}, "Tiene una flecha que dice: «Aquí hubo un problema»."),
        o("Que cada quien se acomode", 1, { confianza: -2 }, "Ya hay dos puestos peleándose el mismo árbol.", "Nadie ha decidido dónde va cada cosa en la plaza")),
    },
    {
      notas: [n("El electricista", `Lo de ${x.rival} fue un cable pelado. Oiga, el de ustedes está igualito.`)],
      tarea: elige("El cable de Bertha", "Está pelado", "Tiene 22 años, como ella. Cambiarlo cuesta $2,500 y son tres horas sin máquina.",
        o("Cambiarlo hoy: $2,500", 3, { caja: -2_500, fuerza: 1, bandera: "cable" }, "El electricista te lo enseñó: estaba a un día de quemarse. Te lo llevaste de recuerdo."),
        o("Ponerle cinta", 1, {}, "La cinta es negra y el cable también. Casi no se nota. Casi."),
        o("Aguanta hasta el viernes", 1, { bandera: "cableViejo" }, "Huele poquito a quemado. Poquito.", "El cable de Bertha está pelado y se sigue usando")),
    },
    {
      notas: [n(q.beto, "Hoy el niño de las 4 no vino. Y en el 14 hay una luz prendida.")],
      tarea: elige("El mostrador", "Nadie vino por el pedido de las 4", "Es la primera vez en tres semanas. La cajita está ahí, sola. La casa del 14 queda cruzando la calle.",
        o("Cruzar y tocar la puerta", 3, { animo: 3, bandera: "tia" }, "Abrió una señora con mandil. «Ya se habían tardado», dijo la tía Chayo. Te pidió guardar el secreto hasta mañana."),
        o("Dejársela en la puerta, con un recado", 1, { confianza: 1 }, `En la noche ya no estaba. En su lugar había un plato con ${x.comida}.`),
        o("Guardarla: ya vendrá", 1, {}, "La cortina del 14 se movió tantito.")),
    },
    {
      notas: [n(q.beto, `Ya está todo cargado. Lo revisé dos veces. Tres, si cuentas la de mi hermana.`), n("Un recado en tu mesa", "«Ya voy para allá. No le digas a Rubén. —Ch.»", "tia")],
      tarea: elige("La plaza", "Falta una caja", `Faltan quince minutos. En la lista hay una caja más de ${cosas} que en el piso.`,
        o("Volver a contar, con calma, entre dos", 3, { fuerza: 1, confianza: 2 }, "Sí estaba. Toño la estaba usando de silla."),
        o("Mandar a Beto por otra", 1, { caja: -200 }, `Fue y vino en once minutos. Despacio, y con el celular guardado en ${transporte}.`),
        o("Decir que está completo", 1, { confianza: -4 }, `${Mayus(x.clienta)} contó. Ella siempre cuenta.`, "Se dijo que el pedido estaba completo sin contarlo")),
    },
  ];
}
