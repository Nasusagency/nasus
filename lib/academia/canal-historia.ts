/**
 * La historia de «El canal», escrita a mano. Un grupo hace videos; en uno le pusieron «Hoy gratis» al puesto de una señora que vende
 * tamales, les dio risa y medio mundo se enteró. Todo es inventado: personas, marcas, la red (Tiki Taka) y las cuentas que comentan.
 * Mismas reglas que «El club»: ninguna opción es «la correcta» a simple vista, todas tienen un costo, lo que se decide regresa y lo que sale
 * mal enseña su consecuencia sin regañar. Aquí además: no se describe ningún reto peligroso ni se burla de nadie que no haya dicho que sí.
 */
import type { Dibujo } from "@/lib/articulos/portada";
import type { Estado } from "./canal";
import type { Correo as CorreoDe, Efecto, Opcion as OpcionDe } from "./mesa";

/** `cuarto` cambia lo que cuesta el lugar donde graban; `seguidores`, los que se suman o se van en ese momento. */
export type EfectoCanal = Efecto & { cuarto?: number; seguidores?: number };
export type Correo = CorreoDe<Estado, EfectoCanal>;

const o = (texto: string, efecto: EfectoCanal, paso: string): OpcionDe<Estado, EfectoCanal> => ({ texto, hace: () => ({ efecto, paso }) });

const LISTA: Correo[] = [
  // ── Semana 1 ──
  {
    id: "lucha", de: "Doña Lucha", para: "prensa", asunto: "Soy la señora de los tamales",
    cuerpo: "Buenas tardes. Mi nieta me enseñó el video. Ustedes pusieron un letrero de «Hoy gratis» en mi puesto y la gente se llevó 80 tamales. Yo creí que me había equivocado en algo. Ese día regresé a mi casa sin dinero para la masa del siguiente.\n\nNo quiero salir en otro video. Nomás quería que supieran.",
    pregunta: "¿En qué se parecen y en qué no «perdón si te ofendimos» y decir lo que hicieron?", oficio: "Reparar un daño",
    secreto: { para: "deportiva", calla: true, dice: "El letrero de «Hoy gratis» fue idea tuya. Nacho lo puso y es quien sale en el video, así que todos creen que fue de él. No ha dicho nada, para cuidarte.", luego: "" },
    escribe: {
      pide: "Contéstenle a doña Lucha.", personaje: "Doña Lucha, 63 años, vende tamales afuera de la estación desde hace veinte. Amable, cansada y digna. No quiere fama ni lástima: quiere que entiendan lo que pasó.",
      trae: ["Dice lo que hicieron, sin «si te ofendimos» ni «era una broma»", "Propone cómo van a reponer lo que perdió", "No le pide salir en un video ni que los perdone en público"],
      niveles: {
        bien: { efecto: { confianza: 8, animo: 3, bandera: "lucha" }, paso: "Doña Lucha contestó: «Se agradece que lo digan así». No dijo que ya estuviera todo bien." },
        regular: { efecto: { confianza: 1 }, paso: "Contestó: «Gracias, jóvenes». Y ya no escribió más." },
        mal: { efecto: { confianza: -7, aficion: -4 }, paso: "Su nieta le tomó foto a la respuesta. En la noche ya la habían visto 400 mil personas." },
      },
    },
  },
  {
    id: "video-viejo", de: "Ximena, que edita", para: "deportiva", asunto: "¿Qué hago con el video de la broma?",
    cuerpo: "Sigue arriba. Va en tres millones de vistas y es el que más deja: unos $4,000 por semana, aunque va bajando. Si lo borro, se va a notar en la caja. Si lo dejo, se va a notar en otro lado. Ustedes me dicen.",
    pregunta: "Si algo que lastimó a alguien les deja dinero, ¿de quién es ese dinero?", oficio: "Cuidar la reputación",
    opciones: [
      o("Borrarlo y explicar por qué", { confianza: 6, aficion: 3, bandera: "borrado" }, "Lo borraron. Otros lo volvieron a subir, pero ya no está en su canal ni les deja dinero."),
      o("Dejarlo y mandarle a doña Lucha lo que gane", { confianza: -2, bandera: "video" }, "El sobre regresó cerrado, con una nota: «De eso yo no quiero ganar». El dinero sigue en su caja y el video, arriba."),
      o("Dejarlo y no decir nada", { confianza: -6, bandera: "video" }, "Sigue dejando dinero. Y cada semana alguien pregunta por qué sigue ahí."),
    ],
  },
  {
    id: "cuarto", de: "Señor Olvera, dueño del cuarto", para: "finanzas", asunto: "Sube la renta",
    cuerpo: "Jóvenes, el cuarto donde graban lleva un año en $3,000 por semana. Desde hoy son $5,000. Si me pagan hoy las seis semanas juntas, se los dejo en $3,500 cada una: serían $21,000. Me avisan, porque hay otro señor que lo quiere para guardar llantas.",
    pregunta: "Si pagan todo hoy, ¿qué no van a poder pagar mañana?", oficio: "Negociar una renta",
    opciones: [
      o("Pagar $5,000 cada semana", { cuarto: 5_000 }, "Se quedan. Sale más caro, pero el dinero se va poco a poco."),
      o("Pagar hoy las seis semanas: $21,000", { caja: -21_000, cuarto: 0 }, "Se ahorraron $9,000 en total y se quedaron con la caja casi vacía."),
      o("Irse a grabar a la azotea de alguien, gratis", { cuarto: 0, fuerza: -2, bandera: "azotea" }, "Hay buena luz, mucho viento y un tinaco que gotea. Abajo vive una señora con un perro."),
    ],
  },
  // ── Semana 2 ──
  {
    id: "contrato", de: "Paola, Agencia Farol", para: "finanzas", asunto: "¡Queremos representarlos!",
    cuerpo: "¡Me encantan! Nosotros conseguimos las marcas y ustedes solo graban. Son $9,000 seguros por semana. Les mando el contrato: son 11 páginas, lo de siempre, no se claven. Si me lo firman hoy, mañana mismo les deposito.",
    pregunta: "¿Por qué tendría tanta prisa alguien que quiere que firmes?", oficio: "Leer un contrato",
    secreto: { para: "operaciones", dice: "Tú sí leíste las 11 páginas. En la 9 dice que son cinco años y que, si se salen antes, el nombre del canal se queda con la agencia. Todos ya están celebrando y te da pena echarlo a perder.", luego: "Si lo dijo, ¿le hicieron caso a la primera? Si no lo dijo, ¿qué le habría ayudado a decirlo?" },
    opciones: [
      o("Firmar hoy", { ingreso: 9_000, animo: 4, bandera: "agencia" }, "Hubo pizza. Son cinco años y, si se van antes, el nombre del canal se queda con la agencia. Venía en la página 9."),
      o("Pedir que sea un año y que el nombre siga siendo suyo", { ingreso: 6_000, confianza: 3 }, "Tardaron dos días en contestar. Aceptaron, con $6,000 por semana en lugar de $9,000."),
      o("No firmar", { confianza: 2, animo: -2 }, "Paola dijo que la puerta queda abierta. Las marcas las tienen que buscar ustedes."),
    ],
  },
  {
    id: "moneda", de: "Kevin, MonedaCohete", para: "patrocinios", asunto: "$60,000 por 20 segundos",
    cuerpo: "Qué onda, cracks. Solo tienen que decir que ya ganaron con nuestra moneda. No la tienen que comprar ni entender; nadie la entiende, jaja. Les deposito $60,000 hoy. Eso sí: no pongan que es publicidad, porque entonces la gente desconfía.",
    pregunta: "De quienes los siguen, ¿quién les creería sin preguntar?", oficio: "Escoger a un cliente",
    opciones: [
      o("Aceptar", { caja: 60_000, confianza: -10, bandera: "moneda" }, "Salió a las 6. A las 7 ya había 300 personas preguntando dónde se compra."),
      o("Decir que sí, pero avisando que es publicidad y que ustedes no han ganado nada", { confianza: 3 }, "Kevin contestó: «No, pues así no compra nadie». Y ya no volvió a escribir."),
      o("Decir que no", { confianza: 3, animo: 2 }, "Kevin le ofreció lo mismo a otro canal. El anuncio salió esa misma noche."),
    ],
  },
  {
    id: "recorte", de: "El Chismógrafo", para: "prensa", asunto: "Tenemos 14 segundos de Nacho",
    cuerpo: "Buenas. Sale a las 8. En el clip, Nacho dice: «La gente que trabaja en la calle es floja». Después de lo de la señora, imagínense. ¿Van a decir algo?\n\n(Ustedes saben cómo iba completo: «Hay quien cree que la gente que trabaja en la calle es floja, y nunca ha vendido ni un chicle».)",
    pregunta: "¿Por qué alguien le creería más a ese recorte que a ustedes?", oficio: "Aclarar sin pelear",
    escribe: {
      pide: "Contéstenle antes de las 8.", personaje: "Quien lleva El Chismógrafo, un canal de chismes. Rápido y burlón, pero si la respuesta es clara la publica completa.",
      trae: ["Dice la frase completa y dónde se puede ver", "Entiende por qué, después de la broma, alguien lo creería", "No insulta ni amenaza"],
      niveles: {
        bien: { efecto: { confianza: 6, aficion: 4 }, paso: "Subió los 14 segundos y enseguida el video completo. Puso: «Ni hablar, estaba cortado»." },
        regular: { efecto: { aficion: -1 }, paso: "Publicó el recorte y, hasta abajo, su respuesta. Casi nadie llegó hasta abajo." },
        mal: { efecto: { confianza: -8, aficion: -5 }, paso: "Publicó el recorte y su respuesta. Salió peor la respuesta que el recorte." },
      },
    },
  },
  // ── Semana 3 ──
  {
    id: "domingo", de: "Doña Lucha", para: "operaciones", asunto: "Si de veras quieren saber", si: (b) => b.includes("lucha"),
    cuerpo: "Leí su carta otra vez. No necesito que me compren nada. Si de veras quieren ver lo que cuesta un tamal, el domingo a las 5 de la mañana estoy haciendo la masa. Traigan ropa que se pueda ensuciar.\n\nY sin cámara, por favor.",
    pregunta: "¿De qué sirve hacer algo bueno si nadie lo ve?", oficio: "Cumplir lo que se ofrece",
    opciones: [
      o("Ir todos, sin cámara", { animo: 7, confianza: 5, fuerzaHoy: -4, bandera: "masa" }, "Se quemaron los dedos. A las 9 ya se habían vendido 200. Nadie grabó nada, y esta semana hubo menos tiempo para el video."),
      o("Ir y grabar poquito, con el celular escondido", { confianza: -10, animo: -4 }, "Se dio cuenta a los cinco minutos. Apagó la lumbre y les pidió que se fueran."),
      o("Contestarle que el domingo tienen que grabar", { confianza: -4, fuerzaHoy: 2 }, "«No se apuren, hijos», contestó. El video quedó muy bien."),
    ],
  },
  {
    id: "nieta", de: "Dani, nieta de doña Lucha", para: "operaciones", asunto: "Mañana subo mi video",
    cuerpo: "Mi abuela dice que ya estuvo. Yo no. Ese día llegó a la casa y se puso a hacer cuentas en una servilleta. Mañana subo un video contando cómo fue. No es amenaza, es para que se sepa. Si quieren decir o hacer algo, es hoy.",
    pregunta: "¿Qué quiere Dani: que les vaya mal o que alguien haga algo?", oficio: "Hacerse responsable",
    opciones: [
      o("Pedirle que no lo suba", { confianza: -8, aficion: -5, seguidores: -6_000 }, "Lo subió, con su mensaje adentro. Se fueron 6 mil seguidores en una tarde."),
      o("Ir hoy a pagarle a doña Lucha los 80 tamales y el día: $3,000", { caja: -3_000, confianza: 7 }, "Dani abrió la puerta. No subió el video. «Por ahora», dijo."),
      o("Adelantarse y subir ustedes uno pidiendo perdón", { confianza: -4, aficion: -3 }, "Salieron llorando. En los comentarios contaron las lágrimas y preguntaron cuánto duró el anuncio."),
    ],
  },
  {
    id: "perro", de: "La señora del 402", para: "deportiva", asunto: "Su brincadero", si: (b) => b.includes("azotea"),
    cuerpo: "Llevan dos semanas brincando arriba de mi cama. Entiendo que son jóvenes y que así se divierten. Pero Canelo, mi perro, ya no quiere cenar del susto. O se bajan de la azotea o hablo con la administración.",
    pregunta: "¿Qué tanto tiene de razón?", oficio: "Negociar con un vecino",
    secreto: { para: "finanzas", dice: "Canelo no cena porque tú le das salchichas todas las tardes. Te pone unos ojos que no puedes con ellos. La señora no lo sabe. Tu equipo tampoco.", luego: "¿Cuándo pensaba decirlo?" },
    opciones: [
      o("Ponerse de acuerdo: brincos solo de 4 a 6", { animo: 3, confianza: 4 }, "La señora del 402 hizo un horario y lo pegó en la puerta. A las 4 en punto sube a ver."),
      o("Regresar al cuarto, aunque cueste $5,000 por semana", { cuarto: 5_000, fuerza: 2, bandera: "regreso" }, "Volvieron con el señor Olvera. Canelo los extraña."),
      o("No contestarle", { fuerzaHoy: -6, aficion: 3, confianza: -4, bandera: "canelo" }, "Canelo ladró durante todo el video. En los comentarios ya tiene más admiradores que ustedes."),
    ],
  },
  {
    id: "tendencia", de: "El grupo del salón", para: "deportiva", asunto: "Ya súbanlo, está buenísimo",
    cuerpo: "La moda de la semana en Tiki Taka es grabar a un maestro dormido y ponerle música de cuna. El más visto va en 50 millones. Y nosotros tenemos al profe Beto, dormido en plena clase, con la boca abierta. Ahí les va el video. Súbanlo y revientan.",
    pregunta: "Si quien se durmió fuera alguno de ustedes, ¿qué querría que le preguntaran antes?", oficio: "Cuidar la imagen de alguien",
    secreto: { para: "patrocinios", dice: "El profe Beto te contó por qué se duerme: en las noches cuida a su mamá en el hospital. Te pidió que no se lo dijeras a nadie.", luego: "¿Había manera de avisar sin contar lo del profe?" },
    opciones: [
      o("Subirlo", { fuerzaHoy: 9, confianza: -9, aficion: -2, bandera: "profe" }, "Fue lo más visto del día. El profe Beto no llegó a trabajar el martes."),
      o("Hacerlo, pero con ustedes dormidos", { fuerzaHoy: 4, aficion: 3, animo: 3 }, "Nacho roncó de verdad. Nadie tuvo que pedirle perdón a nadie."),
      o("No hacer la moda de la semana", { confianza: 3 }, "En el grupo les dijeron aburridos. El lunes, el profe Beto llegó temprano."),
    ],
  },
  {
    id: "jabon", de: "Ingeniera Ruelas, Jabón Espuma Brava", para: "patrocinios", asunto: "¿Por qué a ustedes?",
    cuerpo: "Hacemos jabón para ropa desde 1974. Mi sobrina dice que nos anunciemos con ustedes. Vi un video viejo donde se caen en un charco. Díganme por qué les pagaría a ustedes y no a la barda de la avenida.",
    pregunta: "¿Qué tienen en común un charco y un jabón para ropa?", oficio: "Vender una idea",
    escribe: {
      pide: "Contéstenle para convencerla.", personaje: "Ingeniera Ruelas, dueña de una fábrica de jabón para ropa. Seria, práctica y con humor seco. Quiere vender jabón, no ser famosa.",
      trae: ["Dice qué gana la fábrica, no solo cuántas vistas tienen", "Da una idea de video donde el jabón sirva para algo", "Avisa que en el video se va a decir que es publicidad"],
      niveles: {
        bien: { efecto: { ingreso: 7_000, confianza: 4, bandera: "jabon" }, paso: "Contestó: «Me gustó. Empecemos». Son $7,000 por semana y una caja de jabón que no cabe en ningún lado." },
        regular: { efecto: { ingreso: 3_500, bandera: "jabon" }, paso: "Les dio la mitad, a prueba: $3,500 por semana." },
        mal: { efecto: { confianza: -2 }, paso: "Se quedó con la barda." },
      },
    },
  },
  // ── Semana 4 ──
  {
    id: "perdieron", de: "Emiliano, 15 años", para: "prensa", asunto: "La página ya no abre", si: (b) => b.includes("moneda"),
    cuerpo: "Hola. Metí $3,000 en MonedaCohete porque ustedes dijeron que ya habían ganado. Era lo que llevaba para mi bici. Desde ayer la página no abre. No quiero pleito. Solo quiero saber una cosa: ¿ustedes sí ganaron?",
    pregunta: "¿Qué cuesta más: decirle la verdad o que se quede con la duda?", oficio: "Responder por lo que anuncias",
    escribe: {
      pide: "Contéstenle a Emiliano.", personaje: "Emiliano, 15 años. Tímido y decepcionado. Sigue el canal desde el primer video. Solo quiere que le digan la verdad.",
      trae: ["Le dice la verdad: les pagaron y no ganaron nada", "Dice qué van a hacer, por él y por los demás", "No le echa la culpa a él"],
      niveles: {
        bien: { efecto: { caja: -35_000, confianza: 9, aficion: 3, bandera: "devuelto" }, paso: "Contaron todo en un video y devolvieron $35,000 de lo que les pagaron. Emiliano ya tiene su bici. Otros 200 siguen escribiendo." },
        regular: { efecto: { confianza: -5, aficion: -3, seguidores: -4_000 }, paso: "Emiliano contestó: «Entonces no». Y dejó de seguirlos. No fue el único." },
        mal: { efecto: { confianza: -13, aficion: -8, seguidores: -12_000 }, paso: "Subió una captura de su respuesta. La compartieron 90 mil veces." },
      },
    },
  },
  {
    id: "hater", de: "Tortuga Furiosa", para: "prensa", asunto: "Otra vez lo mismo",
    cuerpo: "Todos sus videos son iguales. El que grita ni da risa, que se quite. Antes sí eran buenos. Ya dejen de intentarlo, dan pena.\n\n(Es su comentario número 41 de este mes. Siempre es de los primeros en llegar.)",
    pregunta: "De todo lo que dice, ¿hay algo que sea cierto?", oficio: "Recibir una crítica",
    secreto: { para: "finanzas", dice: "Buscaste quién es. Tiene 12 años. Ha subido nueve videos y los nueve tienen cero corazones.", luego: "¿Cambió la respuesta por saberlo? ¿Debía cambiar?" },
    escribe: {
      pide: "Contéstenle a Tortuga Furiosa.", personaje: "Tortuga Furiosa. Escribe con enojo, pero ha visto todos los videos y se sabe hasta las fechas. Si le contestan con respeto baja la guardia, sin admitirlo.",
      trae: ["No le regresa el insulto", "Reconoce en qué tiene razón", "Pone un límite: de alguien del equipo no se habla así"],
      niveles: {
        bien: { efecto: { aficion: 6, animo: 4, fuerza: 1, bandera: "tortuga" }, paso: "Contestó: «Bueno, el del charco sí estuvo bien». Ahora llega a comentar primero, pero para avisar que ya salió." },
        regular: { efecto: { aficion: 1 }, paso: "Puso un punto. Nadie supo qué quiso decir." },
        mal: { efecto: { aficion: -6, animo: -3 }, paso: "Alguien juntó las dos cosas en una imagen. Los que quedaron mal fueron ustedes." },
      },
    },
  },
  {
    id: "permiso", de: "Administración del mercado", para: "operaciones", asunto: "Para grabar se pide permiso",
    cuerpo: "Buen día. El permiso cuesta $2,500, tarda dos días y hay que traer firmada la lista de quién sale en cámara. Sí, también la gente de los puestos. Hay muchachos que entran con el celular y dicen que son sobrinos de alguien. A veces les funciona.",
    pregunta: "¿Qué pasa si en su video sale alguien que no quería salir?", oficio: "Tramitar un permiso",
    opciones: [
      o("Pagar el permiso y juntar las firmas", { caja: -2_500, confianza: 3, fuerzaHoy: 2 }, "Firmaron 14 puestos. La señora de las flores pidió salir dos veces."),
      o("Entrar diciendo que son sobrinos de alguien", { fuerzaHoy: -6, confianza: -4 }, "A la media hora les preguntaron de quién. Solo alcanzaron a grabar la entrada."),
      o("Grabar en el parque, que es gratis", { fuerzaHoy: -2 }, "Salió bien. Salió igual que los otros tres que han grabado ahí."),
    ],
  },
  {
    id: "cansancio", de: "Ximena, que edita", para: "deportiva", asunto: "No sé si llego",
    cuerpo: "El video de esta semana sale. El de la próxima, no sé. Llevo tres noches durmiendo cuatro horas y ayer borré una toma sin querer. No los quiero dejar colgados. Pero así tampoco puedo.",
    pregunta: "¿Qué está pidiendo, aunque no lo pida?", oficio: "Repartir el trabajo",
    secreto: { para: "prensa", dice: "A Ximena le ofrecieron trabajo en otro lado, con sueldo fijo. Te lo contó ayer y te pidió que no dijeras nada hasta que ella se decida.", luego: "¿Qué se hace cuando alguien te confía algo que al equipo también le importa?" },
    opciones: [
      o("Pagarle a alguien que le ayude: $2,500 por semana", { nomina: 2_500, animo: 7, fuerza: 2 }, "Entró un primo suyo que corta rapidísimo. Ximena durmió once horas."),
      o("Que descanse y subir algo corto esta semana", { fuerzaHoy: -5, animo: 8 }, "El video duró 40 segundos. Ximena regresó con otra cara."),
      o("Pedirle que aguante hasta el sexto video", { animo: -7, fuerza: -1, bandera: "ximena" }, "Dijo que sí. Se tardó en decirlo."),
    ],
  },
  // ── Semana 5 ──
  {
    id: "agencia-manda", de: "Paola, Agencia Farol", para: "patrocinios", asunto: "Un ajuste al canal", si: (b) => b.includes("agencia"),
    cuerpo: "Les cuento: Refrescos Ámbar entra con nosotros, pero sin Nacho. Ya lo decidimos acá. Según el contrato, la agencia escoge quién sale. Si no están de acuerdo, salirse cuesta $30,000 y el nombre del canal se queda con nosotros. ¿Le avisan ustedes o le aviso yo?",
    pregunta: "¿En qué momento dejaron de decidir ustedes?", oficio: "Salir de un mal contrato",
    opciones: [
      o("Obedecer y decírselo ustedes a Nacho", { animo: -8, confianza: -2, bandera: "sin-nacho" }, "Se lo dijeron en persona. Nacho dijo «va» y se puso a enrollar cables."),
      o("Pagar los $30,000 y quedarse con Nacho", { caja: -30_000, ingreso: -9_000, animo: 9, confianza: 5, bandera: "libres" }, "Ya no hay agencia. El nombre se quedó allá, así que el canal ahora lleva un «2» al final."),
      o("Ofrecer que esta semana Nacho grabe en lugar de salir", { animo: -2, confianza: 1 }, "La agencia aceptó «por ahora». Nacho resultó muy bueno con la cámara. No se lo esperaba nadie, ni él."),
    ],
  },
  {
    id: "sin-nacho", de: "Refrescos Ámbar", para: "patrocinios", asunto: "$45,000, con una condición",
    cuerpo: "Nos gusta su canal y queremos estar en el próximo video: $45,000. Solo pedimos que no salga Nacho. La gente todavía lo relaciona con la señora de los tamales y no queremos nuestro refresco junto a eso. Es trabajo, no es nada personal.",
    pregunta: "¿Se lo dirían a Nacho en la cara?", oficio: "Negociar una condición",
    opciones: [
      o("Aceptar", { caja: 45_000, animo: -9, aficion: -3, confianza: -3, bandera: "sin-nacho" }, "Nacho se enteró viendo el video."),
      o("Contestar que salen todos o no hay trato", { animo: 7, confianza: 4 }, "Refrescos Ámbar se fue con otro canal. En la tarde, Nacho llegó con pan dulce para todos."),
      o("Preguntarle primero a Nacho", { caja: 25_000, animo: -1, confianza: 2 }, "Dijo: «Si sirve, por un video no salgo». No lo dijo muy contento. La marca puso $25,000, solo por ese."),
    ],
  },
  {
    id: "cuenta", de: "Soporte Tiki Taca", para: "operaciones", asunto: "URGENTE: su cuenta se cierra en 30 minutos",
    cuerpo: "Estimado usuario:\n\nDetectamos actividad inusual. Para no perder su canal, entre al enlace, escriba su contraseña y el código que le llegó al celular.\n\nTiene 30 minutos.\n\nEquipo de Soporte",
    pregunta: "Léanlo otra vez, despacio, desde quién lo manda. ¿Notan algo?", oficio: "Cuidar las contraseñas",
    secreto: { para: "patrocinios", dice: "La semana pasada le prestaste la contraseña del canal a tu primo para que subiera una foto. Ayer te preguntó si «ya te había llegado un código». No se lo has dicho a nadie.", luego: "¿Qué necesita un equipo para que alguien se anime a decir «la regué»?" },
    opciones: [
      o("Entrar al enlace antes de que se acabe el tiempo", { caja: -6_000, fuerzaHoy: -8, confianza: -5, seguidores: -5_000, bandera: "robada" }, "Era falso. Durante dos días el canal anunció lentes de sol. Recuperarlo costó $6,000."),
      o("No abrirlo y revisar la cuenta desde la aplicación", { confianza: 2, animo: 1 }, "Ahí no había ningún aviso. De todos modos cambiaron la contraseña: la sabían once personas y ahora la saben tres."),
      o("Mandarlo al grupo del equipo para ver si es de verdad", { fuerzaHoy: -4, animo: -2 }, "Mientras lo discutían, alguien ya lo había abierto. Se fue medio día en arreglarlo."),
    ],
  },
  {
    id: "nacho", de: "Nacho", para: "deportiva", asunto: "A lo mejor ya no debería salir",
    cuerpo: "Leí todos los comentarios. Todavía hay muchos de la señora. Yo puse el letrero, eso es cierto. Nos reímos todos, pero el que sale soy yo. Si al canal le va mejor sin mí, díganmelo. Prefiero oírlo de ustedes.",
    pregunta: "De lo que pasó ese día, ¿qué parte le toca a cada quien?", oficio: "Cuidar a tu equipo",
    secreto: { para: "deportiva", dice: "Nacho te sigue cuidando. En ningún lado dice que el letrero fue idea tuya.", luego: "El letrero de «Hoy gratis» fue idea de quien lleva Ideas. Lo sabe desde la primera semana y Nacho nunca lo dijo. ¿Cómo lo cierran entre ustedes?" },
    escribe: {
      pide: "Contéstenle a Nacho.", personaje: "Nacho, 17 años, el más chistoso del canal. Hoy no está para chistes: carga solo con la culpa de algo que hicieron todos. Agradece que le hablen claro y sin discursos.",
      trae: ["Dice que lo del letrero fue de todos, no solo de Nacho", "Le pregunta cómo está o qué quiere hacer", "Propone platicarlo en persona"],
      niveles: {
        bien: { efecto: { animo: 9, fuerza: 2, bandera: "nacho" }, paso: "Mandó un audio con 20 segundos de silencio. Luego se oyó: «Perdón, estaba comiendo. Sí voy»." },
        regular: { efecto: { animo: 2 }, paso: "Puso un pulgar arriba. Llegó tarde, pero llegó." },
        mal: { efecto: { animo: -10, fuerza: -2 }, paso: "No contestó. En la tarde ya no salía en la foto del canal. La cambió él." },
      },
    },
  },
  // ── Semana 6 ──
  {
    id: "mochila", de: "Ximena, que edita", para: "operaciones", asunto: "Perdón", si: (b) => b.includes("ximena"),
    cuerpo: "Me quedé dormida en el camión. Me bajé corriendo y la mochila se fue arriba, con la cámara y la memoria del último video. Ya llamé a la ruta y no aparece. Perdón. No sé qué más decir.",
    pregunta: "¿De quién es la culpa: de quien se durmió o de quien le pidió que aguantara?", oficio: "Resolver una emergencia",
    opciones: [
      o("Rentar una cámara y volver a grabar todo: $9,000", { caja: -9_000, animo: 2 }, "Repitieron hasta los errores, porque eran lo mejor."),
      o("Grabar el final con los celulares", { fuerzaHoy: -4, animo: 4, aficion: 2 }, "Se ve movido y se oye el viento. Se siente como los primeros."),
      o("Cobrarle la cámara a Ximena", { caja: 5_000, animo: -12, fuerza: -3, confianza: -3, bandera: "cobrada" }, "La pagó en abonos. Editó el último video sin decir una palabra y dejó sus llaves en la mesa."),
    ],
  },
  {
    id: "ubicacion", de: "La mamá de una seguidora", para: "operaciones", asunto: "Mi hija encontró la casa",
    cuerpo: "Mi hija tiene 11 años y los admira. Ayer me dijo: «Ya sé dónde viven». Lo sacó de su último video: se ve la tienda, el nombre de la calle y el número. Tardó ocho minutos. Si ella pudo, cualquiera puede. Se los digo como mamá.",
    pregunta: "¿Quién más vive en esa casa?", oficio: "Proteger datos",
    opciones: [
      o("Quitarlo, tapar todo y volver a subirlo", { fuerzaHoy: -4, confianza: 5 }, "Se perdieron las vistas de esa semana. Revisaron los demás: la casa salía en cuatro."),
      o("Tapar solo la calle y dejarlo arriba", { confianza: 1, animo: -2 }, "Ya lo habían visto 90 mil personas. Alguien pegó la captura en los comentarios."),
      o("Dejarlo así: a nadie le va a importar", { confianza: -7, animo: -8, bandera: "timbre" }, "El jueves había doce personas afuera. A las 11 de la noche alguien seguía tocando el timbre. Abrió una abuela."),
    ],
  },
  {
    id: "reparto", de: "Todo el equipo", para: "finanzas", asunto: "¿Cómo repartimos lo que quede?",
    cuerpo: "Mañana sale el último. Nacho se disfrazó seis veces. Ximena editó todo. Alguien puso su casa y alguien más contestó mensajes hasta la una de la mañana. Hay quien quiere partes iguales. Hay quien dice que eso no es justo. Mejor decidirlo antes de saber cuánto es.",
    pregunta: "¿Es lo mismo igual que justo?", oficio: "Repartir ganancias",
    secreto: { para: "prensa", dice: "Esta temporada contestaste 4,100 mensajes. Lo sabes porque llevas la cuenta. Nadie lo ha mencionado.", luego: "¿Qué trabajo se nota en un equipo y cuál no?" },
    opciones: [
      o("Partes iguales", { animo: 4 }, "Fue rápido. Dos personas se quedaron calladas."),
      o("Según lo que hizo cada quien, con lista", { animo: -2, confianza: 4, fuerzaHoy: 1 }, "Hacer la lista tomó dos horas. Salieron cosas que nadie sabía que alguien hacía."),
      o("No repartir: que se quede para la siguiente temporada", { animo: -4, fuerzaHoy: 4 }, "Compraron un micrófono bueno. Alguien pidió que quedara por escrito cuánto era de cada quien."),
    ],
  },
  {
    id: "ultimo", de: "Quienes los siguen", para: "prensa", asunto: "Lo primero que van a decir",
    cuerpo: "El último video empieza con alguien del equipo leyendo a cámara, sin música y sin cortes. Lo van a oír todos: los que se quedaron, los que se fueron y doña Lucha. ¿Qué dicen?",
    pregunta: "Que cada quien diga una frase. Luego júntenlas.", oficio: "Hablarle a mucha gente",
    escribe: {
      pide: "Escríbanlo entre todos.", personaje: "Una seguidora que los vio desde el primer video y dejó de seguirlos después de la broma. Reacciona contando qué sintió al oírlos.",
      trae: ["Dice con honestidad lo que salió mal", "Le agradece a alguien en concreto", "Dice qué van a hacer distinto"],
      niveles: {
        bien: { efecto: { aficion: 8, animo: 6, fuerzaHoy: 5, confianza: 4 }, paso: "Nadie lo adelantó. Ni siquiera los que siempre lo adelantan." },
        regular: { efecto: { aficion: 3, animo: 2, fuerzaHoy: 1 }, paso: "Se oyó bonito. Algunos preguntaron si era un anuncio." },
        mal: { efecto: { aficion: -3 }, paso: "La mayoría lo adelantó en el segundo cuatro." },
      },
    },
  },
];
export const CORREOS: Record<string, Correo> = Object.fromEntries(LISTA.map((c) => [c.id, c]));

/** Tres correos por semana. En cada ranura gana el primero que aplica: por eso lo que decidieron antes regresa. */
export const RANURAS: string[][][] = [
  [["lucha"], ["video-viejo"], ["cuarto"]],
  [["contrato"], ["moneda"], ["recorte"]],
  [["domingo", "nieta"], ["perro", "tendencia"], ["jabon"]],
  [["perdieron", "hater"], ["permiso"], ["cansancio"]],
  [["agencia-manda", "sin-nacho"], ["cuenta"], ["nacho"]],
  [["mochila", "ubicacion"], ["reparto"], ["ultimo"]],
];

/** De qué se trata el video. `seguro` cansa si se repite, `nuevo` puede salir muy bien o muy mal y `gente` se ve menos, pero se queda. */
export type Tipo = "seguro" | "nuevo" | "gente";
export type Idea = { id: string; nombre: string; dice: string; tipo: Tipo; dibujo: Dibujo; comenta: [string, string] };
/** Tres ideas por semana, siempre en este orden: lo de siempre, algo nuevo y algo con la gente. */
export const IDEAS: Idea[][] = [
  [
    { id: "no-reirse", nombre: "Reto: no reírse", dice: "El de siempre. Nacho pierde en el segundo tres.", tipo: "seguro", dibujo: "chat", comenta: ["yo también perdí en el segundo tres", "otra vez este… y otra vez me reí"] },
    { id: "balsa", nombre: "Una balsa de botellas", dice: "Cruzar la fuente del parque sin mojarse. O mojándose.", tipo: "nuevo", dibujo: "foto", comenta: ["se hundió con una dignidad", "quien traía botas de hule ya sabía"] },
    { id: "preguntas", nombre: "Contestar lo que pregunten", dice: "Todo. También lo incómodo.", tipo: "gente", dibujo: "chats", comenta: ["contestaron la mía, ya puedo dormir", "por fin hablaron de la señora de los tamales"] },
  ],
  [
    { id: "dulces", nombre: "Probar dulces raros", dice: "Nacho hace caras. Con eso alcanza.", tipo: "seguro", dibujo: "tienda", comenta: ["la cara del segundo dulce ya es mi foto de perfil", "¿quién inventó el de chícharo y por qué?"] },
    { id: "miedo", nombre: "Una película de miedo de tres minutos", dice: "En un salón vacío, con una sola lámpara.", tipo: "nuevo", dibujo: "ventana", comenta: ["apagué la luz para verlo. fue un error", "salió una escoba y grité"] },
    { id: "inventos", nombre: "Armar los inventos de la gente", dice: "Ellos mandan la idea y ustedes la construyen.", tipo: "gente", dibujo: "engrane", comenta: ["ARMARON EL MÍO. no sirve, pero lo armaron", "el paraguas para zapatos es un buen producto y nadie me va a convencer de lo contrario"] },
  ],
  [
    { id: "no-reirse-2", nombre: "Reto: no reírse, parte 2", dice: "Ahora con agua en la boca.", tipo: "seguro", dibujo: "chat", comenta: ["un saludo a quien trapeó después", "cuatro segundos. es récord"] },
    { id: "verdad", nombre: "Un día entero diciendo la verdad", dice: "Toda, a todos. Hasta a la tía.", tipo: "nuevo", dibujo: "voz", comenta: ["«¿te gustó el suéter?» «no, tía»", "yo no duro ni el desayuno"] },
    { id: "pan", nombre: "Una noche con quien hace el pan", dice: "Empieza a las 4 de la mañana. Ustedes cargan la harina.", tipo: "gente", dibujo: "tienda", comenta: ["ese señor le vendía pan a mi abuelo", "nunca había pensado a qué hora se despierta el pan"] },
  ],
  [
    { id: "veinte", nombre: "Lo más raro por $20", dice: "Gana quien traiga algo que nadie sepa qué es.", tipo: "seguro", dibujo: "moneda", comenta: ["sigo sin saber qué era lo tercero", "yo tengo dos de esos y tampoco sé"] },
    { id: "paraguas", nombre: "Un partido de futbol con paraguas", dice: "Nadie puede cerrar el suyo.", tipo: "nuevo", dibujo: "balon", comenta: ["portería con sombrilla de playa: es trampa y la respeto", "que esto sea un deporte de verdad, por favor"] },
    { id: "mejor-dia", nombre: "Que cada quien cuente su mejor día", dice: "Una silla, una cámara y quien quiera sentarse.", tipo: "gente", dibujo: "personas", comenta: ["el señor que vio nevar una sola vez. ya lloré", "le puse pausa para llamarle a mi mamá"] },
  ],
  [
    { id: "no-reirse-3", nombre: "Reto: no reírse, parte 3", dice: "Ya nadie se acuerda de por qué empezó.", tipo: "seguro", dibujo: "chat", comenta: ["parte 3 y aquí sigo, qué les digo", "esto ya es tradición en mi casa"] },
    { id: "reves", nombre: "Todo el video al revés", dice: "Caminan para atrás, hablan para atrás y comen para atrás.", tipo: "nuevo", dibujo: "bifurca", comenta: ["lo puse al revés para verlo al derecho", "la sopa regresó al plato. no puedo"] },
    { id: "cartas", nombre: "Leer las cartas que les mandan", dice: "De papel. Llegaron 212.", tipo: "gente", dibujo: "sobre", comenta: ["leyeron la mía con voz de locutor, me puedo ir en paz", "¿todavía se pueden mandar cartas?"] },
  ],
  [
    { id: "lo-mejor", nombre: "Lo mejor de la temporada", dice: "Diez minutos con lo que ya funcionó.", tipo: "seguro", dibujo: "calendario", comenta: ["faltó lo del zapato", "los quiero, pero esto ya lo vi"] },
    { id: "sin-cortes", nombre: "Cinco minutos sin un solo corte", dice: "Si alguien se equivoca, empiezan de cero.", tipo: "nuevo", dibujo: "blanco", comenta: ["minuto 4:40 y yo sin respirar", "¿cuántas veces lo repitieron? digan la verdad"] },
    { id: "mesa", nombre: "Una mesa larga en la calle", dice: "Cada vecino trae una silla y un plato.", tipo: "gente", dibujo: "personas", comenta: ["quiero vivir en esa calle", "quien llevó la silla de oficina entendió todo"] },
  ],
];

/** Lo que se va cuando nadie lo revisó: qué pasó y lo que comentan. */
export const FALLAS: readonly { paso: string; comenta: string }[] = [
  { paso: "Se alcanzaba a leer un teléfono en un cuaderno. Hubo que bajarlo y volver a subirlo.", comenta: "minuto 1:20, se ve un teléfono. bórrenlo ya" },
  { paso: "La canción tenía dueño. Les quitaron el sonido todo un día.", comenta: "¿soy yo o no se oye nada?" },
  { paso: "En una toma sale alguien que no quería salir. Escribió para pedir que lo quitaran.", comenta: "ese señor del fondo se ve muy incómodo" },
  { paso: "Subieron la versión que no era: la que todavía traía los cortes.", comenta: "«esto lo quitamos después». no lo quitaron" },
  { paso: "El título prometía algo que nunca pasa en el video.", comenta: "lo vi completo esperando lo del título. sigo esperando" },
  { paso: "El último minuto se fue en negro y nadie se dio cuenta.", comenta: "el final está en negro. ¿es arte?" },
];

/** Lo que se vuelve a ver en los comentarios de lo que ya decidieron. Lo más importante va primero. */
export const SE_ACUERDAN: readonly { si: (e: Estado) => boolean; de?: string; dice: readonly string[] }[] = [
  { si: (e) => e.banderas.includes("moneda") && !e.banderas.includes("devuelto") && e.jornada >= 4, dice: ["¿y la moneda qué?", "metí lo de mi cumpleaños. ¿quién me lo devuelve?", "yo solo vine por lo de MonedaCohete"] },
  { si: (e) => e.banderas.includes("devuelto"), dice: ["devolvieron el dinero. eso no lo había visto nunca"] },
  { si: (e) => e.banderas.includes("moneda") && e.jornada < 4, dice: ["¿dónde compro la moneda?", "ya le dije a mi primo de la moneda, gracias"] },
  { si: (e) => e.banderas.includes("masa"), dice: ["mi tía vende junto a doña Lucha. dice que fueron a ayudar y nadie grabó nada"] },
  { si: (e) => e.banderas.includes("sin-nacho"), dice: ["¿Y Nacho?", "sin Nacho no es lo mismo", "NACHO, DA SEÑALES"] },
  { si: (e) => e.banderas.includes("timbre"), dice: ["¿esa no es la calle de la papelería?"] },
  { si: (e) => e.banderas.includes("robada"), dice: ["¿y los lentes de sol cuándo llegan?", "compré los lentes. ¿no eran de ustedes?"] },
  { si: (e) => e.banderas.includes("profe"), dice: ["¿el profe sabe que está en internet?", "ese señor nada más tenía sueño"] },
  { si: (e) => e.banderas.includes("canelo"), dice: ["vine por Canelo", "más Canelo y menos ustedes", "Canelo ladra mejor de lo que actúan"] },
  { si: (e) => e.banderas.includes("video"), dice: ["¿y el de la señora por qué sigue arriba?", "borren el de los tamales y hablamos"] },
  { si: (e) => e.banderas.includes("nacho"), dice: ["Nacho volvió a ser Nacho"] },
  { si: (e) => e.banderas.includes("libres"), dice: ["¿por qué ahora tienen un 2?", "el 2 es porque regresaron, ¿no?"] },
  { si: (e) => e.banderas.includes("agencia") && !e.banderas.includes("libres"), dice: ["dijeron la marca nueve veces, las conté", "ahora todo es anuncio"] },
  { si: (e) => e.banderas.includes("tortuga"), de: "tortuga.furiosa", dice: ["ya salió, corran", "primer comentario. como siempre"] },
  { si: (e) => e.banderas.includes("jabon"), dice: ["dicen que es publicidad desde el principio. bien ahí", "el jabón sí quita el lodo, ya lo probé"] },
  { si: (e) => e.banderas.includes("borrado") && e.jornada <= 2, dice: ["qué bueno que quitaron ese video"] },
  { si: (e) => e.banderas.includes("azotea") && !e.banderas.includes("regreso"), dice: ["se oye un tinaco", "¿es una azotea? qué buena vista"] },
];
/** Cuando les va bien, cuando les va regular y cuando nadie les cree. */
export const DICEN = {
  bien: ["esto sí, esto SÍ", "mi mamá preguntó de qué me reía", "me acordé de por qué los seguía", "lo vi tres veces y todavía no entiendo lo del zapato", "se lo enseñé a mi abuelo y ahora él también los sigue", "volví después de dos meses y qué bueno", "lo puse en la cena. nadie habló hasta que acabó", "¿cuándo sale el otro?", "lo vi en el camión y me bajé dos paradas después", "mi salón entero habla de esto", "me reí con la boca llena, mala idea", "quien lo editó merece vacaciones"],
  igual: ["está bien", "le adelanté tantito, perdón", "se oye como adentro de una cubeta", "lo puse y me fui a lavar los trastes", "¿esto no lo habían hecho ya?", "llegué temprano para esto", "el minuto dos vale la pena", "mi hermano dice que antes eran mejores", "lo vi sin sonido y entendí todo", "le falta algo y no sé qué", "bueno, ya lo vi", "a mi perro sí le gustó"],
  duda: ["¿cuánto les pagaron por decir eso?", "yo ya no sé cuándo es en serio", "bonito video. ¿y la señora?", "a ver cuánto les dura", "antes de reírme voy a esperar a que salga la otra versión", "la última vez también se veían muy contentos"],
} as const;
/** Cuentas inventadas. */
export const CUENTAS = ["caracol.con.prisa", "sal.de.grano", "la.prima.de.nadie", "mango.con.chile", "soy.el.vecino", "calcetin.perdido", "abuela.rosa", "nube.baja", "tres.tristes.tacos", "pan.de.ayer", "grillo.mojado", "maestra.en.recreo", "uno.mas.del.monton", "cuchara.sola", "ya.casi.llego", "don.nadie.importante"] as const;
