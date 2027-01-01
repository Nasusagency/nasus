/**
 * Academia · lo que está escrito a mano para los talleres de la distribuidora: quién llama, qué reclama, quién cobra y qué pide. Trae las
 * respuestas, así que solo lo usa el servidor. En cada una la primera opción es la buena (la pantalla las revuelve).
 * Reglas al escribir: las tres suenan a algo que alguien sí diría; la buena no es siempre la más larga; el porqué enseña, no regaña.
 */
import type { Escoge, PROVEEDORES } from "./talleres-textos";

/** Clientes de siempre: a quién se le lleva, quién paga y quién pide dos veces. */
export const CLIENTES = ["Don Chuy", "Doña Carmen", "La señora Lety", "Don Poncho", "La señorita Ávila", "Don Nacho", "Doña Mago", "Don Tacho", "Los hermanos Pérez", "Doña Trini", "El señor Luna", "Maricela", "Don Goyo", "Doña Queta", "Casa Ruiz", "Doña Elvira"] as const;

const e = (de: string, dice: string, sabes: string, opciones: Escoge["opciones"], porque: string): Escoge => ({ de, dice, ...(sabes ? { sabes } : {}), opciones, porque });

/** ¿Qué necesita? Quien compra para vender: casi nunca pide lo que en realidad le hace falta. */
export const NECESITA_D: readonly Escoge[] = [
  e("Una clienta", "¿Qué es lo que más se vende?", "", ["¿Quién le compra a usted? Con eso le digo.", "Todo se vende.", "Lo más caro, claro."], "Lo que se vende en una calle no se vende en la otra. Primero pregunta quién entra."),
  e("Don Chuy", "Dame 50 cajas, para que me duren.", "Vende cinco a la semana.", ["Con 20 le alcanza un mes. Las otras se las llevo después.", "¡Cincuenta! Ahorita mismo se las cargo.", "¿Y dónde las va a meter?"], "Cincuenta cajas son diez semanas de su dinero, parado. Si le va bien, vuelve a pedir."),
  e("Alguien que acaba de abrir", "Es mi primer día. No sé ni qué pedir.", "", ["Empecemos con poquito de lo básico. El lunes vemos qué se movió.", "Lléveselo todo, para que se vea lleno.", "Llámeme cuando ya sepa."], "Quien empieza no sabe qué pedir, y está bien. Un pedido chico enseña más que uno grande."),
  e("Un señor que compara", "Los del Valle me dan 5% menos.", "Tú puedes bajar 2%, no más.", ["Le puedo dar 2%. ¿Qué es lo que más le falla con ellos?", "Le doy 10 y no se diga más.", "Pues que le vaya muy bien con ellos."], "Si estuviera contento con ellos no te habría llamado. Pregunta por qué llamó."),
  e("Una encargada con prisa", "Necesito unas cosas para hoy mismo.", "El último camión sale en 20 minutos.", ["El camión sale en 20 minutos. Dígame las tres que más le urgen.", "Para hoy ya no.", "Claro. Le mando la lista completa para que escoja."], "Con poco tiempo, ayuda a escoger. Una lista completa también es decirle que no."),
  e("Don Goyo", "Siempre pido lo mismo y siempre me sobra.", "", ["¿Qué le sobra? Se lo bajo en su pedido de siempre.", "Mejor que sobre y no que falte.", "Pues pida menos."], "Ya te dijo el problema. Falta saber cuál caja es."),
  e("Una voz de oficina", "Mándeme una cotización.", "", ["Con gusto. ¿Cuántas cajas al mes, y para qué día?", "Va la lista completa: son 40 hojas.", "¿De qué?"], "Con dos preguntas la cotización cabe en una hoja y sí la leen."),
  e("Doña Trini", "Hoy no quiero nada. Nada más quería platicar.", "", ["Platíqueme. ¿Cómo va el negocio?", "Ya que estamos, le cuento la promoción.", "Ahorita no puedo: estoy vendiendo."], "Lo que te cuente hoy vale más que lo que te compre hoy."),
  e("Un señor con una lista en una servilleta", "No le entiendo ni yo.", "", ["Se la leo en voz alta y usted me dice si es eso.", "Tráigame una que se entienda.", "Le pongo lo que yo creo que dice."], "Leerla juntos tarda un minuto. Adivinarla, un viaje de regreso."),
  e("La señorita Ávila", "¿Me lo fía?", "A nadie se le fía la primera vez.", ["La primera vez, no. Después de tres pedidos lo platicamos.", "Sí, pero no le diga a nadie.", "Hay un letrero."], "Un no con fecha para volver a hablarlo no suena a portazo."),
  e("Los hermanos Pérez", "Yo digo que diez cajas. Mi hermano dice que dos.", "", ["¿Cuántas vendieron el mes pasado? Con eso salimos de la duda.", "Que sean seis y ya.", "Pónganse de acuerdo y me marcan."], "Seis no le gusta a ninguno. Un dato los pone de acuerdo sin que nadie pierda."),
  e("Un cliente que ya se iba", "Es que allá me llevan diario.", "Tú vas dos veces por semana.", ["Nosotros vamos dos veces. ¿Qué se le acaba entre un viaje y otro?", "Nosotros también. Desde mañana, diario.", "Diario es una exageración."], "No quiere que vayas diario. Quiere que no se le acabe."),
  e("Doña Queta", "Quería una cosa que… Ay, ya no me acuerdo.", "", ["¿Quién se la pidió? Por ahí empezamos.", "Cuando se acuerde, me marca.", "Seguro era de esto. Le pongo dos."], "Sí trae la pista: a alguien le hizo falta y se la pidió."),
  e("Un señor con calculadora", "¿Cuánto me ahorro con ustedes?", "En las cajas, nada. En no venir por ellas, unos $200 a la semana.", ["En las cajas, nada. En no tener que ir por ellas, unos $200.", "Muchísimo.", "Depende de cómo lo vea."], "Trae calculadora: va a revisar. Dale el número que sí va a encontrar."),
  e("Maricela", "Quiero lo mismo que pide la de enfrente.", "", ["Lo que pide ella no lo puedo contar. ¿Qué le están pidiendo a usted?", "Ella pide doce de esto y seis de aquello.", "Copiar no es negocio."], "Si le cuentas lo de otra persona, ya sabe que también cuentas lo suyo."),
  e("Don Tacho", "Tengo el local lleno y no vendo.", "", ["¿Qué es lo que tiene más polvo? Eso ya no lo pida.", "Le falta variedad. Llévese otras cosas.", "Es que la calle está muy muerta."], "Venderle más cajas a quien tiene el local lleno es vender una sola vez."),
  e("Una señora muy segura", "Quiero la marca que sale en los anuncios.", "Esa no la manejan.", ["Esa no la tenemos. ¿La quiere por la marca o por lo que hace?", "Es esta, nada más que con otro nombre.", "Esa es malísima."], "A veces quieren la marca y a veces lo que hace. Si no preguntas, no sabes si tienes algo que le sirva."),
  e("Alguien que entró ayer", "La persona que hacía los pedidos se fue. ¿Qué pedía?", "", ["Le mando sus últimas seis notas. Ahí viene todo.", "Pedía muchísimo.", "Uy, quién sabe."], "Eso sí lo sabes: está en tus notas. Y si exageras, en un mes se da cuenta."),
  e("Don Poncho", "Si no me lo traen antes de las siete, no me sirve.", "La ruta pasa por ahí a las nueve.", ["Pasamos a las nueve. ¿Y si se lo dejo la tarde anterior?", "A las siete en punto. Cuente con eso.", "A las nueve es lo que hay."], "No necesita que llegues a las siete. Necesita tenerlo a las siete."),
  e("La señora Lety", "¿Y si no se vende?", "Se aceptan cambios durante 30 días, si la caja está cerrada.", ["Si está cerrada, se la cambio en 30 días. Se lo pongo por escrito.", "Se vende sola.", "Eso ya sería cosa suya."], "Le da miedo quedarse con ella. Ya hay una regla para eso: díselo."),
  e("Alguien que habla bajito", "Es que mi jefe dice que le baje.", "", ["¿A cuánto tiene que llegar? Vemos qué quitamos del pedido.", "Dígale que no se puede.", "Bueno, la mitad."], "Quien decide no está en el teléfono. Ayuda a quien sí está a regresar con algo."),
  e("Doña Carmen", "Con ustedes siempre me va bien.", "", ["Qué gusto. ¿Hay algo que pudiera ir mejor?", "¿Entonces le pongo el doble?", "Gracias. Hasta luego."], "Quien está a gusto te dice la verdad sin enojo. Es el mejor momento para preguntar."),
  e("Alguien que colgó y volvió a llamar", "¿Ustedes son los que llegan o los que no llegan?", "La semana pasada se atrasaron tres pedidos.", ["La semana pasada se atrasaron tres. Si le toca a usted, le aviso antes.", "¡Los que llegan! Siempre.", "¿Quién le dijo eso?"], "Nadie llega siempre. Avisar antes sí se puede prometer."),
];

/** La respuesta: qué pasó, qué sigue y cuándo. Con una que falte, vuelven a preguntar. */
export const CONTESTA: readonly Escoge[] = [
  e("Don Chuy", "¿Dónde viene mi pedido?", "Salió a las once y le faltan tres paradas.", ["Salió a las once y le faltan tres paradas. Llega como a la una.", "Ya casi llega.", "Estamos trabajando para atenderle mejor."], "Con «ya casi» no sabe si puede salir a comer. Con «como a la una», sí."),
  e("Doña Carmen", "Pedí 6 cajas y llegaron 4.", "Dos se quedaron en el patio.", ["Se nos quedaron dos en el patio. Van mañana en el primer camión.", "¿Segura que pidió 6?", "Le descuento las dos de la nota."], "Le hacen falta las cajas, no el descuento. Y dudar de ella no las hace llegar."),
  e("Un correo sin saludo", "Es la tercera vez. LA TERCERA.", "Las tres fueron por lo mismo: su dirección está mal en la lista.", ["Las tres fueron por lo mismo: teníamos mal su dirección. Ya la corregí.", "Lamentamos los inconvenientes ocasionados.", "Cálmese, por favor. Le pasa a cualquiera."], "Una disculpa sin motivo suena a grabación. Con el motivo, se cree que no va a haber cuarta."),
  e("El señor Luna", "¿Me asegura que llega mañana?", "Casi seguro. Depende de la lluvia.", ["Mañana antes de las doce. Si la lluvia lo complica, le marco a las nueve.", "Se lo aseguro. Cien por ciento.", "No le puedo asegurar nada."], "Le dices qué es lo más probable y qué va a pasar si falla. Con eso ya se puede organizar."),
  e("Maricela", "Quien trajo mi pedido fue muy amable. Dígaselo, por favor.", "", ["Hoy mismo se lo digo. ¿Se acuerda cómo se llama?", "Gracias por su preferencia.", "Qué bueno. ¿Algo más?"], "Las buenas noticias también se entregan, y a la persona correcta."),
  e("Doña Trini", "Me cobraron dos veces.", "Sí: en el banco salen dos pagos iguales.", ["Sí, aquí veo los dos. Hoy le regreso uno y le mando el comprobante.", "A veces el banco se equivoca.", "Mándenos su queja por escrito."], "Ya lo viste y es cierto. Pedirle un escrito es ponerle un trabajo por un error de ustedes."),
  e("Alguien que pide por primera vez", "¿Por qué cuestan más que los del Valle?", "Son $8 más por caja. Si algo llega mal, se cambia el mismo día.", ["Son $8 más por caja. Si algo llega mal, se lo cambiamos el mismo día.", "Porque los del Valle son muy malos.", "No somos caros: somos diferentes."], "Dile cuánto y a cambio de qué. Lo demás son palabras."),
  e("Don Goyo", "Quiero cancelar.", "Su pedido ya va en camino.", ["Ya va en camino. Si no lo quiere, se regresa y no le cobro. ¿Qué prefiere?", "Ya no se puede cancelar.", "¡No cancele! Le regalo una caja."], "Antes de decir que no, dile qué opciones tiene. A lo mejor ya que va para allá lo recibe."),
  e("La señorita Ávila", "Me trajeron lo de otra persona.", "Se cruzaron dos pedidos. El suyo está en el otro camión.", ["Se cruzaron dos pedidos. El suyo viene en otro camión: hoy a las cinco lo cambiamos.", "Quédeselo y luego vemos.", "Qué raro. Nunca nos había pasado."], "Qué pasó, qué sigue y a qué hora. En una sola línea."),
  e("Los hermanos Pérez", "¿A qué hora abren?", "", ["A las ocho. Si vienen a recoger, desde las siete.", "En nuestro horario habitual.", "Temprano."], "Preguntaron una hora. Contesta con una hora."),
  e("Don Tacho", "Nadie me contesta desde el lunes.", "Su recado se quedó en una libreta que nadie abrió.", ["Su recado se quedó en una libreta y no lo vimos. Dígame y hoy lo resuelvo.", "Hemos tenido muchísimo trabajo.", "¿Con quién habló?"], "A él no le toca averiguar con quién habló. Le toca que alguien ya se haga cargo."),
  e("Una clienta nueva", "¿Me da los precios de todo?", "Son 340 productos.", ["Hoy se los mando. ¿Qué es lo que más usa? Se lo pongo hasta arriba.", "Depende de lo que quiera.", "Son 340. ¿De todos, todos?"], "Le das lo que pidió y se lo haces fácil de leer."),
  e("Don Poncho", "Ya pagué y me siguen cobrando.", "No encuentras su pago.", ["Aquí no lo encuentro. ¿Me manda el comprobante? Mientras, detengo los avisos.", "En el sistema dice que debe.", "No haga caso de esos mensajes."], "Decir que no lo encuentras es cierto. Decir que debe, todavía no lo sabes."),
  e("Doña Mago", "Son las ocho de la noche y no ha llegado nadie.", "El camión se descompuso a las seis.", ["El camión se descompuso a las seis y no le avisamos. Llega mañana a las nueve.", "Ya van para allá.", "Salió desde la mañana. No sé qué pasó."], "Lleva dos horas esperando algo que ya sabías que no iba a llegar. Dilo completo."),
  e("Un mensaje de las 6:12 de la mañana", "URGENTE. LLÁMENME.", "", ["Aquí estoy. ¿Qué pasó? Le marco en cinco minutos.", "Nuestro horario de atención empieza a las ocho.", "Recibido."], "«Recibido» no le dice si alguien va a llamar. Cinco minutos, sí."),
  e("Doña Queta", "Se me cayó una caja al bajarla. Fui yo.", "", ["Gracias por decirlo. El jueves le llevo otra, a lo que nos cuesta.", "Pues sí, ni modo.", "Mejor no le diga a nadie."], "Dijo la verdad sin que nadie se la pidiera. Que le salga bien."),
  e("Don Nacho", "¿Todavía tienen lo que me vendían antes?", "", ["Lo busco en sus notas viejas. ¿Más o menos de qué año era?", "¿Y qué era?", "Todo sigue igual que antes."], "Tú tienes sus notas y él tiene el recuerdo. Juntos lo encuentran."),
  e("La señora Lety", "No entiendo mi nota. ¿Qué es «cgo. flt. esp.»?", "Es lo que cuesta llevarlo el mismo día.", ["Es lo que cuesta llevárselo el mismo día: $120. Ya lo voy a escribir completo.", "Cargo por flete especial.", "Así sale del sistema."], "Si hay que traducirlo, está mal escrito. Y la traducción no puede necesitar otra."),
  e("Casa Ruiz", "¿Me manda otra vez la factura? No la encuentro.", "", ["Va en este correo. Le puse también la del mes pasado, por si acaso.", "Esa ya se la mandamos el día 4.", "Búsquela bien. Seguro ahí está."], "Buscar quién tuvo la culpa tarda más que mandarla."),
  e("Una clienta que trabaja sola", "¿Y si no estoy cuando lleguen?", "", ["Antes de llegar le marcan. Si no está, pasan al final de la ruta.", "Tiene que haber alguien.", "Lo dejamos en la puerta."], "Preguntó qué va a pasar. Eso se contesta con lo que va a pasar."),
  e("Don Chuy", "Ya no me manden ofertas.", "", ["Listo. Solo le voy a escribir si es de un pedido suyo.", "¿Seguro? Hay promociones muy buenas.", "Eso lo ve otra área."], "Lo pidió una vez. Que no lo tenga que pedir dos."),
  e("Una voz muy bajita", "Perdón que moleste. ¿Ya merito llega lo mío?", "Nadie anotó su pedido.", ["No molesta. No anotamos su pedido. Lo armo ahorita y llega mañana temprano.", "Sí, ya merito.", "Déjeme ver y le aviso."], "A quien pide perdón por preguntar es a quien más fácil se le dice «ya merito»."),
  e("Alguien que escribe rapidísimo", "kiero 3 d las d simpre xfa", "", ["Van 3 de las de siempre, para mañana. ¿Son estas, las de su última nota?", "No entendí. Escriba bien, por favor.", "Ok."], "Repetir lo que entendiste cuesta diez segundos. Entregar otra cosa cuesta un viaje."),
  e("El hijo de un cliente", "Mi papá se enfermó. ¿Yo qué tengo que hacer?", "Su pedido sale el jueves, como siempre.", ["Por hoy, nada: su pedido sale igual el jueves. ¿Cómo sigue él?", "Necesitamos hablar con el titular de la cuenta.", "Firmar aquí, y aquí también."], "Hoy tiene cosas más importantes. Quítale una."),
];

/** Quién le cobra a la distribuidora y por qué. */
export const PROVEEDORES_D: typeof PROVEEDORES = [
  ["Cartón y Cinta", [["cajas vacías", 18], ["rollos de cinta", 25], ["tarimas", 140], ["metros de plástico", 9]]],
  ["Gasolinera La Curva", [["litros de diésel", 26], ["litros de aceite", 85], ["lavadas de camión", 120], ["filtros de aire", 95]]],
  ["Llantas El Rodillo", [["parches", 45], ["balanceos", 90], ["válvulas", 15], ["cambios de llanta", 130]]],
  ["Taller Don Fierro", [["cambios de aceite", 320], ["focos de camión", 35], ["horas de trabajo", 150], ["mangueras", 65]]],
  ["Fletes La Tortuga", [["viajes al centro", 120], ["viajes cerca", 65], ["horas de espera", 40], ["cajas cargadas", 5]]],
  ["Uniformes Botón", [["chalecos", 110], ["gorras", 45], ["pares de guantes", 22], ["fajas", 160]]],
  ["Papelería La Goma", [["libretas", 24], ["cajas de plumas", 48], ["paquetes de hojas", 90], ["marcadores", 16]]],
  ["Agua La Fuente", [["garrafones", 38], ["vasos en paquete", 15], ["bolsas de hielo", 25], ["jarras", 80]]],
];

/** Lo que dice alguien que pide por teléfono y no viene al caso. */
export const DISTRAE_D = ["La vez pasada fueron 15 y me sobraron.", "Mi primo dice que pida 40, pero él no paga.", "El lunes no, porque cierro.", "Ya sé que siempre cambio de opinión.", "Perdón por el ruido: están pintando."] as const;
/** Lo que paga un chofer en el camino. */
export const EN_CAMINO = ["Caseta", "Estacionamiento", "Un parche de llanta", "Puente de cuota", "Pensión del camión"] as const;
