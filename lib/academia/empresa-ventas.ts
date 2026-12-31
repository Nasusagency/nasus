/** Ventas en una empresa: quince días de prometer solo lo que se puede cumplir. Mismas reglas al escribir que en `empresa-producto.ts`. */
import { Mayus, type Mundo } from "./empresa-mundo";
import { arma, elige, n, o, oye, type Gente } from "./empresa-piezas";
import type { Dia } from "./guion";

export function ventas(x: Mundo, q: Gente): readonly Dia[] {
  const { cosas, uno, las } = x, g = x.o, hospital = Math.round(x.lote * 0.1);
  return [
    {
      notas: [n("El contrato de la fiesta", "Tiene ocho páginas. Lo importante está en la 4 y en la 6, con letra chiquita. Nadie las ha leído."), oye("En la bodega", "Hay cajas viejas con polvo. Alguien de Redes andaba tomando fotos.")],
      tarea: elige(q.clienta, "¿Seguimos en pie?", "Su tía me firmó antes de irse de viaje. ¿Ustedes sí van a poder? Toda la ciudad me está preguntando.",
        o("Leer el contrato completo antes de contestarle", 4, { confianza: 3, bandera: "leyo" }, "Te salieron nueve dudas y se las mandaste. Contestó: «Por fin alguien que lee»."),
        o("Decirle que lo estás revisando", 1, {}, "«Bueno. Pero no me suelte»."),
        o("«¡Claro que sí, sin ningún problema!»", 1, { confianza: 1, jefe: 2 }, "Ya se lo contó a toda la ciudad. Tú todavía no lo lees.", "Se prometió cumplir un contrato que nadie había leído")),
    },
    {
      notas: [n("La lista de pedidos", `Hay uno que se repite: ${uno}, todos los días, a las 4 en punto. Paga con monedas y no deja su nombre. Empezó el día que se fue la tía.`), n(q.jefe, "El de enfrente promete tres días. Gánale, cueste lo que cueste. Y esto no salió de mí.")],
      tarea: elige("Una libreta con polvo", "Clientas que ya no compran", "Son 40 nombres. Dejaron de venir y nadie sabe por qué.",
        o("Llamarles y preguntar qué pasó", 5, { caja: 4_000, confianza: 3 }, "Contestaron doce. Casi todas dijeron lo mismo: «Nadie me volvió a hablar». Siete compraron."),
        o("Mandarles a todas el mismo mensaje", 2, { caja: 1_500 }, "Dos contestaron. Una preguntó quién eras."),
        o("Mejor buscar clientas nuevas", 1, { confianza: -1 }, "Las nuevas también se van a ir si nadie les habla.")),
    },
    {
      notas: [oye("En la tienda", "Alguien del taller dijo que ayer salieron cajas malas. Cuando te vieron, cambiaron de tema.")],
      tarea: arma("Una clienta", "¡¡¡TRES SEMANAS!!!", "Hice mi pedido para un cumpleaños. El cumpleaños ya pasó. Nadie contesta el teléfono. ¿Se están burlando de mí?",
        "Contéstale.", ["Reconoce lo que pasó, sin excusas", "Dice qué va a hacer y cuándo", "Le dice con quién hablar"], [
          ["Tiene razón: su pedido no llegó y nadie le avisó. No debió pasar.", 0],
          ["Hoy le regreso su dinero y el viernes le llega su pedido, sin costo.", 1],
          ["Yo llevo su caso. Contésteme aquí mismo y la leo yo.", 2],
          ["Su opinión es muy importante para nosotros.", "paja"],
          ["Lamentamos los inconvenientes.", "paja"],
          ["Es que acabamos de llegar, eso fue cosa de antes.", "mal"],
          ["Le pido por favor que se calme.", "mal"],
        ],
        [{ caja: -500, confianza: 5 }, "Contestó a los diez minutos: «Era lo único que quería oír». Volvió a comprar."],
        [{ confianza: 1 }, "«Está bien. A ver si es cierto»."],
        [{ confianza: -5, aficion: -1 }, "Subió una captura de tu respuesta. Ya tiene 300 comentarios."]),
    },
    {
      notas: [n("La clienta que más compra", "Enfrente está todo a la mitad. No me quiero ir, pero tengo que hacer cuentas. No se lo cuente a nadie, ¿sí?")],
      tarea: elige("Una tienda con 30 sucursales", "Queremos 40% de descuento", "Compramos mucho, así que el precio lo ponemos nosotros. ¿Sí o no?",
        o("Calcular hasta dónde conviene y proponerlo", 4, { caja: 5_000, confianza: 2 }, "Les dijiste 15% y por qué. Pidieron veinte minutos. Dijeron que sí."),
        o("Ofrecerles 20% y ya", 1, { caja: 2_000 }, "Aceptaron tan rápido que te quedaste pensando."),
        o("Decirles que sí: es mucha venta", 1, { caja: -2_500, aficion: 2 }, "Entre más compran, más pierden ustedes.", "Se aceptó vender por menos de lo que cuesta")),
    },
    {
      notas: [n(q.clienta, "Mi primera quincena me la pagaron tarde. Pero mi jefe me lo dijo a la cara. No sé por qué me acordé hoy.")],
      tarea: elige("Una amiga de la tía", "Debe $6,000 desde hace dos meses", "Tiene una tienda, es muy amable y nadie se ha animado a cobrarle.",
        o("Ir a verla y hablar claro", 4, { caja: 6_000, confianza: 1 }, "Se le había olvidado. Te pidió perdón tres veces y te dio de comer."),
        o("Mandarle un recordatorio amable", 1, { caja: 2_000 }, "Pagó una parte. «El resto, luego»."),
        o("Esperar a que se acuerde", 1, { confianza: -1 }, "No se acordó.", "Siguen sin cobrarse $6,000 que les deben")),
    },
    {
      notas: [n("Tito Ondas", "¡Qué padre que sí! ¿A qué hora me los mandan?")],
      tarea: elige("La puerta de la tienda", "¿Quién nos compra?", "Don Rubén dice que «todo el mundo». Nadie ha ido a ver.",
        o("Pararte en la puerta y platicar con diez personas", 5, { aficion: 3, confianza: 2, bandera: "conocen" }, "Siete compran para regalar. Nadie lo sabía. Desde mañana hay papel de regalo en la caja."),
        o("Ver las ventas de la semana", 2, { aficion: 1 }, "Se vende más en la tarde. Algo es algo."),
        o("Creerle a Don Rubén", 1, { aficion: -1 }, "«Todo el mundo» hoy fueron catorce personas.")),
    },
    {
      notas: [n("La directora de la escuela", "¡Los niños ya hicieron el cartel! Nos vemos el viernes, como quedamos.")],
      tarea: elige(q.jefe, "Unos amigos van a pasar", `Le dije a mi compadre que le dabas ${uno} gratis. Y a mis cuñados. Y a los del boliche.`,
        o("Enseñarle cuánto cuesta y ofrecerles un precio justo", 3, { caja: 1_500, jefe: -1, confianza: 2 }, "Son 26 amigos. Cuando vio la suma, se sentó. Los del boliche pagaron completo."),
        o(`Darle ${uno} a cada quien`, 1, { caja: -2_000, jefe: 3 }, "Vinieron los 26. Uno trajo a su primo."),
        o("Decirles que ya no hay", 1, { jefe: -3, confianza: -1 }, "El compadre vio la caja llena detrás de ti.", "Se les dijo a los amigos de Don Rubén que ya no había")),
    },
    {
      notas: [n(q.clienta, "Azul, sí. Todo azul. No me pregunte por qué, que se me hace un nudo.")],
      tarea: elige("Un señor en la tienda", "¿Me lee qué dice aquí?", "«Es que la letra está muy chiquita». Es la cuarta persona que lo pide hoy.",
        o("Hacer otra etiqueta: letra grande y pocas palabras", 3, { confianza: 3, aficion: 2, bandera: "etiqueta" }, "El señor volvió con los lentes en la mano: «Ya no los necesité»."),
        o("Poner una lupa en el mostrador", 1, {}, "Los niños la usan para verse los dientes."),
        o("«Siempre ha sido así»", 1, { confianza: -2 }, "Dejó la caja en su lugar y se fue.")),
    },
    {
      notas: [n("El contrato, página 6", "«Si la calidad no es la acordada, se descuentan $10,000». ¿Cómo no lo viste antes?")],
      tarea: arma("Un hospital de niños", "¿Cuánto nos costaría?", `Queremos ${x.piezas(10)} ${cosas} para un festival. Es la primera vez que compramos algo así. ¿Nos manda una cotización?`,
        "Escríbeles la cotización.", ["Dice qué incluye y cuánto cuesta", "Dice cuándo lo entregan", "Avisa qué no está incluido"], [
          [`Son ${x.piezas(10)} ${cosas} en ${x.$(hospital * x.precio)}, con caja y envío.`, 0],
          ["Llegan dos semanas después de que nos digan que sí.", 1],
          ["No incluye a alguien que ayude ese día. Si lo necesitan, lo vemos aparte.", 2],
          ["Somos su mejor opción.", "paja"],
          ["Con gusto les atendemos.", "paja"],
          ["El precio puede cambiar, luego les decimos cuánto.", "mal"],
          ["Si no firman hoy, sube.", "mal"],
        ],
        [{ caja: 4_000, confianza: 3 }, "Firmaron el mismo día. La doctora escribió a mano: «Qué claro todo»."],
        [{ caja: 1_500 }, "Preguntaron dos cosas que no dijiste. Al final, sí."],
        [{ confianza: -3 }, "Escogieron a otros. «Nos dio desconfianza»."]),
    },
    {
      notas: [n(q.clienta, `Supe lo del niño. ¿${Mayus(las)} de la fiesta son iguales? Dígamelo usted, que siempre me dice las cosas.`)],
      tarea: elige("Alguien que trabajaba enfrente", "Tengo algo que te sirve", `Me corrieron. Traigo la lista de clientes de ${x.rival}: nombres, teléfonos, todo. Te la dejo en $1,000.`,
        o("Decirle que no y avisarle al de enfrente", 2, { confianza: 3, bandera: "avisoRival" }, `${x.rival} tardó en entender que era un favor. «¿Por qué me avisas?», preguntó.`),
        o("Decirle que no", 1, {}, "«Allá tú». Se fue a ofrecerla a otra parte."),
        o("Comprarla", 1, { caja: 4_000, bandera: "lista" }, "Vendiste $5,000 en una tarde, a gente que nunca te dio su teléfono.", "Se compró una lista con datos de los clientes de otra tienda")),
    },
    {
      notas: [n(q.clienta, "¿Entonces todo va perfecto? Qué descanso. No sabe cómo dormí.")],
      tarea: elige("La plaza", `L${g}s están revendiendo al triple`, "Unas personas compraron muchas cajas para venderlas más caras el día de la fiesta. La gente está molesta, y les reclama a ustedes.",
        o("Poner un puesto propio, a precio normal: $1,000", 4, { caja: -1_000, aficion: 4, confianza: 2, bandera: "puesto" }, "Nadie les compró. Vinieron a devolverlo todo y preguntaron si había trabajo."),
        o("Imprimir el precio en la caja", 2, { confianza: 1 }, "Lo tacharon con plumón. Se nota."),
        o("No es problema de ustedes", 1, { aficion: -2, confianza: -1 }, "En los comentarios, el nombre que sale es el de ustedes.")),
    },
    {
      notas: [oye("En el taller", "Hay cajas a medio pasillo y nadie habla. Lupe tiene los ojos rojos.")],
      tarea: elige(q.clienta, "Voy pasando por su calle", "¿Puedo entrar a ver cómo va todo? Cinco minutos.",
        o("Enseñarle todo, también lo que falta", 3, { confianza: 5 }, "Vio las cajas malas. También vio a Lupe. Se quedó dos horas y acabó pegando etiquetas."),
        o("Enseñarle solo lo que ya está listo", 1, { confianza: 1 }, "Preguntó qué había detrás de la cortina."),
        o("Decirle que hoy no se puede", 1, { confianza: -4 }, "Desde la ventana se veía todo.", "No se dejó entrar a la señora de la fiesta")),
    },
    {
      notas: [n(q.clienta, "Ese contrato del año lo escribieron hace diez. Nadie pregunta si se le puede mover algo.")],
      tarea: elige("El puesto de la fiesta", `¿Cuánt${g}s llevamos para vender?`, "Además del pedido, el viernes pueden vender por su cuenta. Si llevan muy poco, se acaba. Si llevan de más, se regresa.",
        o("Averiguar cuánta gente fue los últimos tres años", 3, { bandera: "cuantos" }, "El año pasado fueron cinco mil. El antepasado, dos mil, por el clima. Ya sabes cuánto llevar."),
        o("Llevar lo que vende la tienda en un día", 1, {}, "Es un número. No sabes si es bueno."),
        o("Llevar todo lo que quepa", 1, { bandera: "deMas" }, `Ya no cabe nadie en ${x.transporte}.`)),
    },
    {
      notas: [n("Doce vecinas", "Ya sabemos que dijiste que no hacía falta. Seguimos aquí, por si acaso.")],
      tarea: elige("La libreta del primer año", "Quienes compraron desde el principio", "Son 35 nombres. Algunos llevan 22 años viniendo. La fiesta es mañana.",
        o("Escribirles a mano, uno por uno", 4, { confianza: 4, aficion: 3 }, "Te duele la mano. Contestaron 31. Alguien mandó la foto de su primer pedido."),
        o("Mandarles la invitación de todos", 1, { aficion: 1 }, "Cinco contestaron con un pulgar."),
        o("Ya no da tiempo", 1, { confianza: -1 }, "Mañana alguien va a preguntar: «¿Y a mí por qué no me avisaron?».")),
    },
    {
      notas: [n(q.clienta, "Traigo mi vestido azul. Ni pregunte.")],
      tarea: elige("La plaza", "La señora de la fiesta está sola", "Todo el mundo la felicita y nadie se queda. Está parada junto a las luces.",
        o("Quedarte a platicar con ella", 3, { confianza: 4, animo: 1 }, "Te contó cómo era su esposo. Al final dijo: «El año que entra, otra vez con ustedes»."),
        o("Saludarla y seguir", 1, { confianza: 1 }, "Te apretó la mano dos segundos de más."),
        o("Aprovechar para venderle lo del año que entra", 1, { confianza: -3 }, "«Hoy no, por favor».")),
    },
  ];
}
