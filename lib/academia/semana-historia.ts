/**
 * «La semana» de El club: qué sabe, qué calla y qué le toca a cada puesto de lunes a viernes. Escrita a mano; todo es
 * inventado. Reglas: nadie tiene la historia completa (por eso hay que hablar); en `tareas` la opción 0 es la que cuesta,
 * la 1 es neutral (la que haría el becario si nadie ocupa el puesto) y la 2 la fácil que se paga después (la pantalla las
 * revuelve); los acuerdos del jueves no tienen salida buena. Las mañas enseñan su consecuencia, sin regañar.
 */
import type { Nivel, Puesto } from "./futbol";

export { DIAS } from "./dias";

export type Efecto = {
  caja?: number; aficion?: number; animo?: number; confianza?: number; fuerza?: number;
  /** De quien lo hace: lo que piensa de esa persona el jefe y el resto del equipo. */
  jefe?: number; equipo?: number; bandera?: string;
};
/** `delicado` = algo que al jefe no le va a gustar. Si no se lo cuentan, se entera después y sale peor. */
export type Opcion = { texto: string; horas: number; efecto: Efecto; paso: string; delicado?: string };
export type Escrito = { pide: string; trae: [string, string, string]; personaje: string; niveles: Record<Nivel, { efecto: Efecto; paso: string }> };
export type Tarea = { de: string; asunto: string; cuerpo: string; opciones?: [Opcion, Opcion, Opcion]; escribe?: Escrito };
/** Mensaje privado al llegar. Los de `oficina` solo los oye quien fue. */
export type Nota = { de: string; texto: string; oficina?: true };
export type Dia = { notas: Nota[]; tarea: Tarea };

export const JEFE = "Don Rubén, presidente";
export const HORAS_ESCRIBIR = 2;

export const TURNOS: Record<Puesto, [Dia, Dia, Dia, Dia, Dia]> = {
  deportiva: [
    {
      notas: [{ de: "Doctora Paz", texto: "Te lo digo solo a ti: Cometa trae el tobillo inflamado. Con terapia diaria llega al viernes; sin ella, no. Cuesta $24,000. Él me pidió que no le contara a nadie, ni a ti." },
        { de: "En la cafetería", oficina: true, texto: "Dicen que Patrocinios ya le prometió cosas a la panadería sin avisarle a nadie." }],
      tarea: { de: "Tu cuerpo técnico", asunto: "¿Cómo entrenamos esta semana?", cuerpo: "El viernes jugamos contra Real Mezquite. Hay que decidir hoy cómo se entrena, porque de eso depende cómo lleguen.",
        opciones: [
          { texto: "Hacer un plan para cada jugador", horas: 5, efecto: { fuerza: 3, animo: 3 }, paso: "Te llevó la tarde completa, pero cada quien sabe qué le toca." },
          { texto: "Entrenar parejo y descansar el jueves", horas: 3, efecto: { fuerza: 1 }, paso: "Un plan normal para una semana que no va a ser normal." },
          { texto: "Repetir el plan de la semana pasada", horas: 1, efecto: { animo: -3 }, paso: "Tavo, el capitán, se dio cuenta en cinco minutos.", delicado: "Se repitió el entrenamiento de la semana pasada" },
        ] },
    },
    {
      notas: [{ de: "Beto «Cometa» Salas", texto: "Ya sé que la doctora te dijo. Por favor no lo cuentes. Si el patrocinador se entera, me cambian por otro." }],
      tarea: { de: "Nico, 17 años", asunto: "¿Cuándo me toca?", cuerpo: "Llevo ocho meses entrenando y no he jugado ni un minuto. Mi abuela me pregunta cada viernes. Dígame la verdad, ¿me van a dar chance?",
        opciones: [
          { texto: "Quedarte después del entrenamiento a prepararlo", horas: 4, efecto: { fuerza: 1, animo: 3, bandera: "nico" }, paso: "Salieron de noche. Nico tiene algo que no se enseña." },
          { texto: "Decirle que esta semana no, y por qué", horas: 1, efecto: { animo: -1, equipo: 2 }, paso: "Le dolió. Te dio las gracias por no darle largas." },
          { texto: "Prometerle que el viernes juega", horas: 1, efecto: { animo: 3, bandera: "promesaNico" }, paso: "Le habló a su abuela enfrente de ti.", delicado: "Le prometiste a Nico que jugaba, sin consultarlo" },
        ] },
    },
    {
      notas: [{ de: "En el vestidor", oficina: true, texto: "Los jugadores ya hablan de que el viernes no les van a pagar. Se callaron cuando entraste." }],
      tarea: { de: "Tavo, el capitán", asunto: "¿Nos van a pagar o no?", cuerpo: "Hay rumores. Yo tengo dos hijos y varios de aquí viven al día. No quiero un discurso, quiero saber qué sabes.",
        escribe: { pide: "Contéstale a Tavo.", personaje: "Tavo, 32 años, capitán. Directo y cansado de promesas. Respeta a quien le dice «no sé» con honestidad.",
          trae: ["No promete algo que no puede asegurar", "Dice cuándo o cómo le va a tener una respuesta", "Demuestra que entiende lo que le preocupa"],
          niveles: {
            bien: { efecto: { animo: 8, equipo: 3 }, paso: "Tavo se lo leyó al vestidor. Entrenaron en serio." },
            regular: { efecto: { animo: 1 }, paso: "«Ok». Nada más contestó eso." },
            mal: { efecto: { animo: -7 }, paso: "Tavo le tomó captura y la mandó al grupo de los jugadores." },
          } } },
    },
    {
      notas: [{ de: "Doctora Paz", texto: "Mañana me van a preguntar si Cometa puede jugar. Lo que decidan, que sea sabiendo todo. Yo no voy a mentir." }],
      tarea: { de: "Tu cuerpo técnico", asunto: "Dos jugadores se agarraron a golpes", cuerpo: "Fue por el dinero: uno dijo que iba a renunciar y el otro le dijo cobarde. Todo el equipo lo vio.",
        opciones: [
          { texto: "Sentarlos juntos hasta que hablen", horas: 3, efecto: { animo: 6, equipo: 2 }, paso: "Tardaron dos horas en decir la primera palabra. Salieron por tacos." },
          { texto: "Dejar a los dos fuera del partido", horas: 1, efecto: { fuerza: -2, confianza: 2 }, paso: "Quedó claro que hay reglas. Y que faltan dos." },
          { texto: "Hacer como que no te enteraste", horas: 1, efecto: { animo: -6 }, paso: "Todos vieron que lo viste.", delicado: "Hubo golpes en el entrenamiento y no se hizo nada" },
        ] },
    },
    {
      notas: [{ de: "La abuela de Nico", texto: "Buenas tardes. Ya compré mi boleto por si acaso. Que Dios los bendiga." }],
      tarea: { de: "El vestidor", asunto: "Faltan horas para el partido", cuerpo: "Están todos sentados, en silencio. Te toca.",
        opciones: [
          { texto: "Hablar un rato con cada jugador", horas: 5, efecto: { animo: 7, fuerza: 1 }, paso: "Nadie sabe qué le dijiste a cada quien. Salieron distintos." },
          { texto: "Repasar juntos el video del rival", horas: 3, efecto: { fuerza: 2 }, paso: "Real Mezquite deja sola la banda derecha. Ya lo vieron." },
          { texto: "«Ya saben qué hacer»", horas: 1, efecto: { animo: -3 }, paso: "Se voltearon a ver. No, no sabían." },
        ] },
    },
  ],
  finanzas: [
    {
      notas: [{ de: "Lo que nadie más sabe", texto: "Todos ven $120,000 en el banco. Pero el martes se pagan $18,000 de lavandería, el miércoles $35,000 de renta del estadio y el viernes $65,000 de nómina. Libres hay $2,000. Don Rubén te pidió «no asustar a la gente»." },
        { de: "En el pasillo", oficina: true, texto: "Alguien comentó que Protección Civil anduvo en la tribuna norte y que Operaciones salió con cara larga." }],
      tarea: { de: JEFE, asunto: "Fírmame esto", cuerpo: "Es una carta para la liga: dice que el club tiene sus finanzas en orden. Puro trámite. La necesito hoy.",
        opciones: [
          { texto: "Firmarla con una nota que explica la situación real", horas: 3, efecto: { confianza: 5, jefe: -3 }, paso: "Don Rubén torció la boca, pero la mandó así." },
          { texto: "Decirle que primero quieres revisarla con calma", horas: 2, efecto: { jefe: -1 }, paso: "Te dio hasta el viernes. Un problema menos por hoy." },
          { texto: "Firmarla tal cual", horas: 1, efecto: { jefe: 7, confianza: -4, bandera: "firmo" }, paso: "Tu nombre quedó en la carta, no el de él.", delicado: "Se firmó que las finanzas están en orden, y no es cierto" },
        ] },
    },
    {
      notas: [{ de: "Recibo del almacén", texto: "Ramiro entregó $4,800 de gasolina. El mes pasado fueron $1,900 y el camión se movió lo mismo." }],
      tarea: { de: "Tus papeles", asunto: "Algo no cuadra", cuerpo: "Son seis meses de recibos de Ramiro, el del almacén. Los últimos tres traen números redondos y la misma letra.",
        opciones: [
          { texto: "Revisar los seis meses, recibo por recibo", horas: 5, efecto: { confianza: 2, bandera: "investigo" }, paso: "Son $11,400 de más en tres meses. Ya no es una sospecha: está anotado." },
          { texto: "Preguntarle a Ramiro directamente", horas: 1, efecto: { bandera: "aviso" }, paso: "Se puso rojo. Dijo que lo iba a checar." },
          { texto: "Pagarlos y ya: hay cosas peores", horas: 1, efecto: { caja: -4_800 }, paso: "$4,800 menos. El mes que entra serán más.", delicado: "Se pagaron recibos de gasolina que no cuadran" },
        ] },
    },
    {
      notas: [{ de: "En el elevador", oficina: true, texto: "Patrocinios trae una oferta de una casa de apuestas y no se la ha contado a nadie." }],
      tarea: { de: "El dueño del estadio", asunto: "Hoy se paga la renta", cuerpo: "Son $35,000. Siempre han pagado tarde y ya me cansé. Dime algo que me deje tranquilo.",
        opciones: [
          { texto: "Ir a verlo y negociar pagar la mitad hoy", horas: 4, efecto: { confianza: 1, bandera: "rentaMitad" }, paso: "Aceptó $17,500 hoy y el resto el lunes. Quiere verte la cara otra vez." },
          { texto: "Pagar completo", horas: 1, efecto: { confianza: 3 }, paso: "Quedó pagado. Ahora sí falta para el viernes." },
          { texto: "Decirle que la transferencia ya va en camino", horas: 1, efecto: { confianza: -6, bandera: "rentaMentira" }, paso: "Te creyó. Hasta el viernes.", delicado: "Se le dijo al dueño del estadio que ya se le había pagado" },
        ] },
    },
    {
      notas: [{ de: "En el estacionamiento", oficina: true, texto: "Ramiro llegó en moto nueva." }],
      tarea: { de: "Doña Mercedes, Panadería La Espiga", asunto: "Antes de pagar, quiero entender", cuerpo: "Yo llevo mis cuentas en una libreta y me salen. ¿Por qué a ustedes no? Explíquemelo como a una persona, no como a un banco.",
        escribe: { pide: "Explícale a Doña Mercedes cómo están las cuentas.", personaje: "Doña Mercedes, dueña de tres panaderías. Desconfiada con el dinero y de buen corazón. No soporta las palabras rebuscadas.",
          trae: ["Dice el problema con claridad, sin esconderlo", "Usa palabras sencillas o un ejemplo", "Dice qué van a hacer para arreglarlo"],
          niveles: {
            bien: { efecto: { confianza: 6, bandera: "cuentasClaras" }, paso: "«Ahora sí le entendí». Hizo una seña y sacó la chequera." },
            regular: { efecto: { confianza: 1 }, paso: "Dijo que sí con la cabeza, pero volvió a leerlo." },
            mal: { efecto: { confianza: -5, bandera: "cuentasOscuras" }, paso: "Cerró la libreta: «Cuando sepan, me avisan»." },
          } } },
    },
    {
      notas: [{ de: "Banco del Valle", texto: "Si hoy no alcanza, el banco cubre la diferencia y cobra 10%. Solo es para que lo sepas." }],
      tarea: { de: "Los sobres", asunto: "Día de pago", cuerpo: "Están listos los sobres de la nómina. Son 34. Se entregan antes del partido.",
        opciones: [
          { texto: "Revisarlos uno por uno y entregarlos en persona", horas: 4, efecto: { caja: 3_000, animo: 4, equipo: 2 }, paso: "Encontraste uno repetido. Y varios te dieron la mano." },
          { texto: "Entregarlos como vienen", horas: 1, efecto: {}, paso: "Se repartieron. Nadie reclamó." },
          { texto: "Mandar al becario a repartirlos", horas: 1, efecto: { caja: -3_000, animo: -3 }, paso: "Se perdió un sobre. Hubo que pagarlo otra vez.", delicado: "Se perdió un sobre de la nómina" },
        ] },
    },
  ],
  patrocinios: [
    {
      notas: [{ de: "Tu correo del viernes pasado", texto: "«Claro que sí, Doña Mercedes: su lona en el estadio y 200 boletos para sus clientes». Lo mandaste tú, sin preguntarle a nadie. Con eso, el jueves ella paga $30,000." },
        { de: "En el baño", oficina: true, texto: "La doctora estaba hablando por teléfono: «…del tobillo, sí, pero no quiere que se sepa»." }],
      tarea: { de: "Doña Mercedes, Panadería La Espiga", asunto: "¿Vamos bien?", cuerpo: "Mija, mijo, ya les conté a mis clientes de los boletos. ¿Vamos bien con lo que quedamos?",
        opciones: [
          { texto: "Ir a verla a la panadería", horas: 4, efecto: { confianza: 3, bandera: "visita" }, paso: "Te dio un café y te contó cómo empezó con un horno prestado. Ahora te conoce." },
          { texto: "Escribirle que estás en eso", horas: 1, efecto: {}, paso: "Contestó con un pulgar arriba." },
          { texto: "Decirle que sí, y que además Cometa va a firmar autógrafos", horas: 1, efecto: { bandera: "autografos" }, paso: "Le encantó. A Cometa todavía no le preguntas.", delicado: "Prometiste autógrafos de Cometa sin preguntarle" },
        ] },
    },
    {
      notas: [{ de: "GanaYa Apuestas", texto: "Tenemos $20,000 de adelanto, hoy, en efectivo. Nomás que no se entere nadie hasta el viernes, ¿va?" }],
      tarea: { de: "GanaYa Apuestas", asunto: "¿Lo toma o lo deja?", cuerpo: "Es dinero que su club necesita. A cambio: nuestro logo en la playera, también en la de los niños. ¿Le damos?",
        opciones: [
          { texto: "Pedirles el contrato completo por escrito", horas: 3, efecto: { confianza: 3, equipo: 1 }, paso: "En la página 6 decía que el logo se quedaba tres años. Dijiste que no, con razones." },
          { texto: "Decirles que no", horas: 1, efecto: { confianza: 2 }, paso: "«Usted se lo pierde». Puede ser." },
          { texto: "Tomar los $20,000", horas: 1, efecto: { caja: 20_000, confianza: -9, bandera: "apuestas" }, paso: "El sobre pesa. Finanzas va a preguntar de dónde salió.", delicado: "Se aceptó dinero de una casa de apuestas" },
        ] },
    },
    {
      notas: [{ de: "En la taquilla", oficina: true, texto: "La sobrina de Doña Mercedes trabaja en la taquilla. Le cuenta todo." }],
      tarea: { de: "Doña Mercedes, Panadería La Espiga", asunto: "Pasé por el estadio", cuerpo: "Pasé hoy por el estadio. No sé si no busqué bien, pero no vi nada mío. ¿Hay algo que me quiera decir?",
        escribe: { pide: "Contéstale a Doña Mercedes.", personaje: "Doña Mercedes, dueña de tres panaderías. Ya sospecha que algo anda mal. Perdona un retraso; no perdona que le mientan.",
          trae: ["Le dice cómo está la situación en realidad", "Le da una fecha o un siguiente paso claro", "Le ofrece algo concreto o se hace responsable"],
          niveles: {
            bien: { efecto: { confianza: 5, bandera: "mercedesTranquila" }, paso: "«Gracias por hablarme derecho. Aquí sigo»." },
            regular: { efecto: {}, paso: "«Bueno. Vamos a ver»." },
            mal: { efecto: { confianza: -4, bandera: "mercedesMolesta" }, paso: "Te dejó en visto. Su sobrina ya sabía la verdad." },
          } } },
    },
    {
      notas: [{ de: "Radio Barrio", texto: "Karla Ríos preguntó si es cierto que mañana Cometa no juega. No le contestes sin hablar con Prensa." }],
      tarea: { de: "Tu lista de clientes", asunto: "Hay que vender la barda del estadio", cuerpo: "Son 40 metros de barda en blanco y falta dinero. Es jueves. ¿Cómo le haces?",
        opciones: [
          { texto: "Salir a tocar puerta por puerta", horas: 6, efecto: { caja: 18_000, aficion: 2 }, paso: "Once dijeron que no. Cuatro dijeron que sí. $18,000." },
          { texto: "Llamarles a los tres de siempre", horas: 3, efecto: { caja: 8_000 }, paso: "La ferretería entró otra vez. $8,000." },
          { texto: "Rematarla a mitad de precio en el grupo del barrio", horas: 1, efecto: { caja: 4_000, confianza: -3 }, paso: "$4,000. La ferretería, que pagó completo el mes pasado, ya se enteró.", delicado: "Se remató la barda a mitad de precio" },
        ] },
    },
    {
      notas: [{ de: "Doña Mercedes", texto: "Voy a ir al partido con mis nietos. Ojalá me toque saludarlos a todos." }],
      tarea: { de: "La entrada del estadio", asunto: "Llegaron los invitados", cuerpo: "Vinieron los negocios que pusieron dinero. Es la única vez en la semana que los vas a tener juntos.",
        opciones: [
          { texto: "Caminar con ellos todo el partido", horas: 4, efecto: { confianza: 5, aficion: 1 }, paso: "La señora de la ferretería gritó más que la porra." },
          { texto: "Recibirlos y dejarles su lugar apartado", horas: 1, efecto: { confianza: 1 }, paso: "Se sentaron contentos." },
          { texto: "Mandarles un mensaje: «¡Bienvenidos!»", horas: 1, efecto: { confianza: -3 }, paso: "Dos no encontraron sus asientos y se fueron al medio tiempo." },
        ] },
    },
  ],
  prensa: [
    {
      notas: [{ de: "Karla Ríos, Radio Barrio", texto: "Me dicen que el viernes no hay para la nómina. El miércoles lo saco. Te lo digo a ti primero: ¿me lo confirmas o me lo desmientes?" },
        { de: "Junto a la impresora", oficina: true, texto: "Finanzas imprimió tres veces la misma hoja y se la guardó en la bolsa." }],
      tarea: { de: "Karla Ríos, Radio Barrio", asunto: "¿Qué me dices?", cuerpo: "No quiero hacerles daño, quiero hacer bien mi trabajo. Pero si no me contestas, saco lo que tengo.",
        opciones: [
          { texto: "Pedirle un día, preguntar adentro y llamarle", horas: 3, efecto: { confianza: 4, bandera: "honesto" }, paso: "Preguntaste a dos personas. Una te contestó raro. Karla te esperó." },
          { texto: "«Por ahora no tenemos comentarios»", horas: 1, efecto: { confianza: -2 }, paso: "Karla lo anotó tal cual." },
          { texto: "«Es totalmente falso»", horas: 1, efecto: { confianza: 1, bandera: "desmintio" }, paso: "Suena bien. No le preguntaste a nadie si era verdad.", delicado: "Se desmintió una noticia sin haberla revisado" },
        ] },
    },
    {
      notas: [{ de: "Tu celular", texto: "Hay un video de los jugadores bailando en el vestidor. Ya anda en un grupo y todos se están riendo." }],
      tarea: { de: "Tu celular", asunto: "El video del baile", cuerpo: "Es muy bueno. Si lo subes desde la cuenta del club, revienta. En una esquina sale uno llorando.",
        opciones: [
          { texto: "Pedirles permiso a todos y luego subirlo", horas: 3, efecto: { aficion: 6, animo: 3 }, paso: "Cortaron la esquina. Cuarenta mil vistas y nadie salió lastimado." },
          { texto: "No subirlo", horas: 1, efecto: {}, paso: "Se quedó en el grupo. A la larga, nadie se acordó." },
          { texto: "Subirlo ya, antes de que otro lo haga", horas: 1, efecto: { aficion: 7, animo: -8 }, paso: "Sesenta mil vistas. El de la esquina no fue a entrenar.", delicado: "Se publicó un video sin permiso de los jugadores" },
        ] },
    },
    {
      notas: [{ de: "Karla Ríos, Radio Barrio", texto: "Hoy sale mi nota a las 8. Lo que me digan hoy, va completo." }],
      tarea: { de: "Lupita, de la porra", asunto: "Dicen que el club va a cerrar", cuerpo: "Mi mamá me traía de niña. Dígame la verdad: ¿compro mi abono o ya no va a haber club?",
        escribe: { pide: "Contéstale a Lupita.", personaje: "Lupita, 34 años, líder de la porra. Quiere al club con el alma. Si le hablan bonito pero vacío, lo nota.",
          trae: ["Le habla como persona, no como comunicado", "Es honesta sobre lo que sí se sabe y lo que no", "Le propone algo o la invita a hacer algo"],
          niveles: {
            bien: { efecto: { aficion: 8, confianza: 2 }, paso: "La porra organizó una rifa. Nadie se los pidió." },
            regular: { efecto: { aficion: 1 }, paso: "«Gracias. Ojalá»." },
            mal: { efecto: { aficion: -7 }, paso: "Leyó tu respuesta en la tribuna, con voz de anuncio. Se rieron." },
          } } },
    },
    {
      notas: [{ de: "Junto a la cafetera", oficina: true, texto: "Alguien vio a Ramiro llorando en la bodega. Nadie le preguntó por qué." }],
      tarea: { de: "Un fotógrafo del barrio", asunto: "Tengo una foto de Cometa cojeando", cuerpo: "La tomé hoy. No se la he dado a nadie. ¿La quieren ver antes?",
        opciones: [
          { texto: "Hablar con Cometa y contarlo ustedes primero", horas: 3, efecto: { confianza: 6, bandera: "cometaPublico" }, paso: "Cometa lo dijo con sus palabras. Le llovieron mensajes de ánimo." },
          { texto: "Pedirle que la guarde hasta el viernes", horas: 1, efecto: { confianza: -1 }, paso: "Dijo que sí. Vas a deberle una." },
          { texto: "Decir que la foto es vieja", horas: 1, efecto: { confianza: -7, bandera: "fotoVieja" }, paso: "En la foto se ve el periódico de hoy.", delicado: "Se dijo que una foto de hoy era vieja" },
        ] },
    },
    {
      notas: [{ de: "Karla Ríos, Radio Barrio", texto: "Voy a estar en la tribuna. Pase lo que pase, me ha gustado cubrirlos." }],
      tarea: { de: "La cabina", asunto: "Te toca narrar", cuerpo: "Don Memo se quedó sin voz. El micrófono está prendido y el estadio, esperando.",
        opciones: [
          { texto: "Preparar una historia de cada jugador", horas: 4, efecto: { aficion: 6, animo: 2 }, paso: "Cuando dijiste el nombre de la abuela de Nico, se paró medio estadio." },
          { texto: "Narrar lo que se vaya viendo", horas: 2, efecto: { aficion: 2 }, paso: "Te equivocaste de nombre dos veces. Hasta eso les gustó." },
          { texto: "Poner música y ya", horas: 1, efecto: { aficion: -3 }, paso: "La gente se enteró de los goles por los gritos." },
        ] },
    },
  ],
  operaciones: [
    {
      notas: [{ de: "Protección Civil", texto: "La tribuna norte queda cerrada hasta que arreglen el barandal. Sin ella caben 2,200 personas en lugar de 3,000. Entregado a: Operaciones." },
        { de: "En la bodega", oficina: true, texto: "Don Rubén le dijo a alguien por teléfono: «si esto no sale, vendo el club»." }],
      tarea: { de: "Protección Civil", asunto: "El barandal de la tribuna norte", cuerpo: "Está flojo. Si alguien se recarga, se cae de tres metros. Nadie más en el club lo sabe todavía.",
        opciones: [
          { texto: "Arreglarlo bien: $12,000", horas: 4, efecto: { caja: -12_000, confianza: 3, bandera: "norte" }, paso: "Quedó firme. Te recargaste tú primero." },
          { texto: "Cerrar la tribuna y poner letreros", horas: 2, efecto: { bandera: "norteCerrada" }, paso: "Caben 800 personas menos, pero nadie se va a caer." },
          { texto: "Que Ramiro lo amarre con alambre", horas: 1, efecto: { bandera: "norteMal" }, paso: "De lejos se ve bien.", delicado: "El barandal quedó amarrado con alambre" },
        ] },
    },
    {
      notas: [{ de: "Ramiro, del almacén", texto: "Le pido un favor: si preguntan por la gasolina, diga que usted la autorizó. Luego le explico. Es algo de mi casa." }],
      tarea: { de: "Ramiro, del almacén", asunto: "¿Me echa la mano?", cuerpo: "Ramiro lleva nueve años aquí. Nunca había pedido nada. No te mira a los ojos.",
        opciones: [
          { texto: "Sentarte con él hasta que te cuente", horas: 3, efecto: { equipo: 2, bandera: "sabeRamiro" }, paso: "Su mamá lleva tres meses en el hospital. Infló recibos para las medicinas. Lloró." },
          { texto: "Decirle que hable con Finanzas", horas: 1, efecto: { bandera: "aviso" }, paso: "Dijo que sí. No fue." },
          { texto: "Decir que tú autorizaste la gasolina", horas: 1, efecto: { equipo: -2, bandera: "cubrio" }, paso: "Te dio las gracias. Ahora los dos deben una explicación.", delicado: "Se cubrió a Ramiro con lo de la gasolina" },
        ] },
    },
    {
      notas: [{ de: "En el estacionamiento", oficina: true, texto: "El dueño del estadio salió de aquí muy serio y contando algo con los dedos." }],
      tarea: { de: "El estadio", asunto: "¿Quién limpia para el viernes?", cuerpo: "Las cuatro personas de limpieza no se dan abasto. Hay que dejar el estadio listo para el viernes.",
        opciones: [
          { texto: "Organizar una tarde de limpieza con la porra", horas: 5, efecto: { aficion: 6, confianza: 1 }, paso: "Llegaron 30 personas con sus escobas. Alguien llevó tamales." },
          { texto: "Pagar horas extra: $4,000", horas: 1, efecto: { caja: -4_000, animo: 1 }, paso: "Quedó limpio. Se fueron de noche." },
          { texto: "Limpiar solo donde se ve", horas: 1, efecto: { confianza: -4 }, paso: "Lupita entró al baño. Ya hay foto.", delicado: "El estadio se limpió solo por encima" },
        ] },
    },
    {
      notas: [{ de: "En la bodega", oficina: true, texto: "La moto de Ramiro no es suya: se la prestó su hermano para llevar medicinas al hospital." }],
      tarea: { de: "La imprenta", asunto: "Los boletos salieron con otra fecha", cuerpo: "Dicen sábado. El partido es el viernes. Ya están impresos dos mil.",
        opciones: [
          { texto: "Corregirlos a mano con quien se deje", horas: 5, efecto: { animo: 3, equipo: 3 }, paso: "Terminaron con los dedos azules y contando chistes." },
          { texto: "Mandarlos a hacer otra vez: $3,000", horas: 1, efecto: { caja: -3_000 }, paso: "Llegaron en la noche, con la fecha bien." },
          { texto: "Venderlos así: la gente va a entender", horas: 1, efecto: { aficion: -5, bandera: "fechaMal" }, paso: "No, no entendió. Hay gente planeando ir el sábado.", delicado: "Se vendieron boletos con la fecha equivocada" },
        ] },
    },
    {
      notas: [{ de: "Las de limpieza", texto: "Pase lo que pase con nosotras, gracias por preguntar siempre cómo estábamos." }],
      tarea: { de: "Jefa de seguridad", asunto: "¿Por dónde entra y sale la gente?", cuerpo: "Traigo a ocho personas y no conocen el estadio. Mándeme en un mensaje lo que necesitan saber, porque hoy no hay tiempo de junta.",
        escribe: { pide: "Mándale las indicaciones. Inventa puertas y horas; no uses teléfonos de verdad.", personaje: "Jefa de seguridad de un estadio pequeño. Práctica y rápida. Solo quiere instrucciones que se entiendan a la primera.",
          trae: ["Dice por dónde y a qué hora entra la gente", "Dice qué hacer o a quién buscar si pasa algo", "Está ordenado: se entiende a la primera"],
          niveles: {
            bien: { efecto: { confianza: 5, aficion: 2 }, paso: "Entraron todos en 25 minutos. Nadie notó que hubo un plan: así se nota que salió bien." },
            regular: { efecto: { confianza: 1 }, paso: "Hubo una fila rara en la puerta dos, pero fluyó." },
            mal: { efecto: { confianza: -5, aficion: -3 }, paso: "Media tribuna entró con el partido empezado." },
          } } },
    },
  ],
};

export type OpcionAcuerdo = { texto: string; efecto: Efecto; paso: string };
export type Acuerdo = {
  id: string; dia: number; asunto: string; cuerpo: string;
  /** Quiénes tienen que firmar. Con `minimo` basta con esa cantidad, siempre que firme `forzoso`. */
  firman: Puesto[]; minimo?: number; forzoso?: Puesto;
  /** Lo que solo ese puesto sabe del asunto. Cada quien decide cuánto cuenta. */
  sabes: Partial<Record<Puesto, string>>;
  opciones: [OpcionAcuerdo, OpcionAcuerdo, OpcionAcuerdo];
  nadie: OpcionAcuerdo;
  /** Lo que resuelve el becario si todos los puestos que firman están vacantes: lo prudente, nunca lo mejor. */
  becario: 0 | 1 | 2;
};

export const ACUERDOS: Acuerdo[] = [
  {
    id: "una-cosa", dia: 1, becario: 2, asunto: "Solo alcanza para una cosa", firman: ["deportiva", "patrocinios", "finanzas"],
    cuerpo: "Dirección deportiva pide $24,000 para gastos médicos del plantel. Patrocinios pide $22,000 para una lona en el estadio. No se pueden las dos.",
    sabes: {
      deportiva: "Sin la terapia, Cometa no llega al viernes. Él te pidió no contarlo. ¿Cuánto vas a decir para que te crean?",
      patrocinios: "Si no hay lona, Doña Mercedes no paga los $30,000 del jueves. Y se la prometiste tú, sin avisar.",
      finanzas: "Si gastan en cualquiera de las dos, el viernes no se completa la nómina. Don Rubén no quiere que lo digas.",
    },
    opciones: [
      { texto: "Gastos médicos: $24,000", efecto: { caja: -24_000, bandera: "fisio" }, paso: "La doctora empezó hoy mismo la terapia." },
      { texto: "La lona: $22,000", efecto: { caja: -22_000, bandera: "lona" }, paso: "La lona de La Espiga ya se ve desde la avenida." },
      { texto: "Ninguna: guardar el dinero", efecto: { animo: -3, bandera: "ahorro" }, paso: "El dinero se quedó en el banco. Dos personas salieron molestas." },
    ],
    nadie: { texto: "Nadie decidió", efecto: { animo: -5, confianza: -3 }, paso: "Se fue el día. No hubo ni terapia ni lona, y tampoco una explicación." },
  },
  {
    id: "boletos", dia: 2, becario: 1, asunto: "Doscientos boletos para la panadería", firman: ["patrocinios", "operaciones"],
    cuerpo: "Patrocinios necesita 200 boletos de cortesía para los clientes de La Espiga. Operaciones controla cuántos lugares hay.",
    sabes: {
      patrocinios: "Ya los prometiste. Doña Mercedes se lo contó a sus clientes. Y nadie aquí lo sabe.",
      operaciones: "Si la tribuna norte no está arreglada, no caben. Y nadie más sabe lo de Protección Civil.",
    },
    opciones: [
      { texto: "Dar los 200", efecto: { bandera: "boletos200" }, paso: "Los 200 boletos salieron rumbo a la panadería." },
      { texto: "Dar 80 y explicarle por qué", efecto: { confianza: 3, bandera: "boletos80" }, paso: "Doña Mercedes hizo una rifa con los 80. Le salió mejor." },
      { texto: "No dar ninguno", efecto: { confianza: -4 }, paso: "Doña Mercedes tuvo que darle la cara a sus clientes por ustedes." },
    ],
    nadie: { texto: "Nadie decidió", efecto: { confianza: -5 }, paso: "Llegaron 40 clientes de la panadería a la taquilla a preguntar por sus boletos. Nadie supo qué decir." },
  },
  {
    id: "karla", dia: 3, becario: 1, asunto: "¿Qué le decimos a Karla?", firman: ["prensa", "finanzas"],
    cuerpo: "Hoy a las 8 sale la nota de Radio Barrio sobre el dinero del club. Prensa y Finanzas tienen que dar una sola respuesta.",
    sabes: {
      prensa: "Karla ya tiene la hoja de la nómina. Si le mienten, lo va a publicar también.",
      finanzas: "Es verdad: hoy no se completa. Don Rubén te pidió decir que todo está en orden.",
    },
    opciones: [
      { texto: "La verdad: falta dinero y lo estamos juntando", efecto: { confianza: 9, aficion: -2, jefe: -5, bandera: "verdad" }, paso: "La nota salió dura y justa. En los comentarios, alguien preguntó cómo ayudar." },
      { texto: "Pedirle 24 horas a cambio de la entrevista completa", efecto: { confianza: 2, bandera: "karlaEspera" }, paso: "Karla aceptó. El viernes va a preguntar todo." },
      { texto: "«Las finanzas del club están en orden»", efecto: { confianza: -8, jefe: 5, bandera: "negaron" }, paso: "Karla publicó su respuesta. Abajo puso la foto de la hoja." },
    ],
    nadie: { texto: "Nadie decidió", efecto: { confianza: -6, aficion: -3 }, paso: "La nota salió con esta línea: «El club no respondió»." },
  },
  {
    id: "no-alcanza", dia: 4, becario: 1, asunto: "Mañana se paga y no alcanza", firman: ["deportiva", "finanzas", "patrocinios", "prensa", "operaciones"], minimo: 3, forzoso: "finanzas",
    cuerpo: "Mañana son $65,000 de nómina y $20,000 de luz y seguridad. No alcanza para todo. Hoy tienen que firmar al menos tres, y uno es Finanzas. No hay opción buena: escojan a quién le toca.",
    sabes: {
      deportiva: "Tavo ya te dijo: con media quincena, varios no juegan. Y él no los va a detener.",
      finanzas: "Tú sabes cuánto hay de verdad. Si se pasan, el banco cubre lo que falte y cobra 10%.",
      patrocinios: "Doña Mercedes te contó que ella, cuando no pudo pagar, empezó por bajarse el sueldo a sí misma.",
      prensa: "Lo que decidan se va a saber hoy en la noche. Piensa cuál podrías explicar viendo a la gente a los ojos.",
      operaciones: "Las cuatro de limpieza llevan once años aquí. Una es la mamá de Nico. Nadie más lo ha mencionado.",
    },
    opciones: [
      { texto: "Nómina completa; la luz se queda a deber", efecto: { confianza: -7, animo: 3, bandera: "sinLuz" }, paso: "Cobraron todos. Mañana se juega con la mitad de las lámparas." },
      { texto: "Media quincena para todos, también para ustedes", efecto: { animo: -9, equipo: 3, bandera: "mitad" }, paso: "Se los dijeron de frente. Hubo silencio, y luego Tavo dijo: «Al menos es parejo»." },
      { texto: "Nómina y luz completas, despidiendo a las cuatro de limpieza", efecto: { animo: -7, aficion: -7, confianza: -4, bandera: "recorte" }, paso: "Una de ellas es la mamá de Nico. Él se enteró en el entrenamiento." },
    ],
    nadie: { texto: "Nadie decidió", efecto: { animo: -12, confianza: -10, bandera: "sinDecidir" }, paso: "Nadie quiso firmar. Mañana la gente va a llegar por su sobre y nadie sabe qué decirle." },
  },
  {
    id: "cometa", dia: 5, becario: 1, asunto: "¿Juega Cometa?", firman: ["deportiva", "patrocinios"],
    cuerpo: "La gente viene a verlo a él. La doctora solo dice: «Decidan sabiendo todo».",
    sabes: {
      deportiva: "Tú sabes si hizo la terapia o no. Si no la hizo, se puede romper.",
      patrocinios: "Doña Mercedes trae a sus nietos, y vienen a ver a Cometa.",
    },
    opciones: [
      { texto: "Que juegue completo", efecto: { bandera: "cometaTodo" }, paso: "Salió del túnel y el estadio se paró." },
      { texto: "Que entre los últimos 20 minutos", efecto: { fuerza: 1, bandera: "cometaPoco" }, paso: "Calentó en la banda todo el segundo tiempo, con la gente gritándole." },
      { texto: "Que no juegue", efecto: { fuerza: -2, animo: 2, bandera: "cometaFuera" }, paso: "Se sentó en la banca con su playera puesta y fue el que más gritó." },
    ],
    nadie: { texto: "Nadie decidió", efecto: { fuerza: -3, animo: -3, bandera: "cometaFuera" }, paso: "La alineación salió tarde y con su nombre tachado a mano." },
  },
  {
    id: "ramiro", dia: 5, becario: 2, asunto: "Ramiro, el del almacén", firman: ["finanzas", "operaciones"],
    cuerpo: "Hay que cerrar el tema de los recibos de gasolina antes de que acabe la semana. Junten lo que sabe cada quien.",
    sabes: {
      finanzas: "Los recibos no cuadran. Lo que no sabes es por qué.",
      operaciones: "Ramiro te pidió un favor el martes. Lo que no sabes es cuánto dinero es.",
    },
    opciones: [
      { texto: "Que lo devuelva poco a poco y siga trabajando", efecto: { animo: 4, bandera: "ramiroSeQueda" }, paso: "Firmó un papel con ustedes dos. El lunes llegó media hora antes." },
      { texto: "Despedirlo y explicarle al equipo por qué", efecto: { confianza: 4, animo: -5, bandera: "ramiroFuera" }, paso: "Se fue con una caja. Nadie supo qué decirle." },
      { texto: "Dejarlo pasar por esta vez", efecto: { confianza: -4, bandera: "ramiroNada" }, paso: "No pasó nada. Eso también lo vio todo el almacén." },
    ],
    nadie: { texto: "Nadie decidió", efecto: { confianza: -4, bandera: "ramiroNada" }, paso: "Cada quien pensó que el otro lo iba a arreglar." },
  },
];
export const acuerdo = (id: string): Acuerdo | null => ACUERDOS.find((a) => a.id === id) ?? null;

/** Lo que el jefe pregunta cada día en el peor momento. Con `casa`, si la persona trabaja desde casa. */
export const PINGS: { texto: string; casa?: string }[] = [
  { texto: "¿Cómo va lo de hoy? ¿Ya terminaste?", casa: "¿Sí estás conectado? ¿Ya terminaste lo de hoy?" },
  { texto: "Pasé por tu lugar y no estabas. ¿Ya quedó?", casa: "Te veo inactivo. ¿Ya quedó lo de hoy?" },
  { texto: "Me dijeron que ayer casi no hiciste nada." },
  { texto: "Necesito algo tuyo en diez minutos. ¿Ya terminaste?" },
  { texto: "Hoy es el partido. Dime que ya acabaste.", casa: "¿Hoy, el día del partido, desde tu casa? Dime que ya acabaste." },
];
/** El miércoles el jefe está equivocado: no hay nada que terminar, hay que ver qué se hace con eso. */
export const PING_INJUSTO = 3;
export const RESPUESTAS = {
  si: "Sí, ya quedó", voy: "Todavía no, voy a la mitad", ayuda: "Me atoré, ¿me ayudas?",
  mostrar: "Enseñarle lo que hiciste (1 hora)", callar: "No decir nada", culpar: "Decir que fue culpa de otra persona",
} as const;
export type Respuesta = keyof typeof RESPUESTAS;

/** Portada del periódico de cada mañana: sale la primera que aplique. */
export const TITULARES: { dia: number; si: string; titular: string; nota: string }[] = [
  { dia: 2, si: "lona", titular: "Aparece una lona en el estadio", nota: "«¿Entonces sí hay dinero?», preguntan los vecinos." },
  { dia: 2, si: "fisio", titular: "Doble turno en la enfermería del club", nota: "Nadie quiso decir quién es el paciente." },
  { dia: 2, si: "ahorro", titular: "El club cierra la cartera", nota: "Fuentes de adentro hablan de una junta «con portazo»." },
  { dia: 2, si: "", titular: "Junta de tres horas, ningún acuerdo", nota: "En el club apagaron las luces a las nueve de la noche." },
  { dia: 3, si: "apuestas", titular: "Ven a gente de una casa de apuestas salir del club", nota: "Las familias de la escuelita piden explicaciones." },
  { dia: 3, si: "boletos200", titular: "La panadería reparte 200 boletos", nota: "Hubo fila desde las seis. Se acabó el pan y también los boletos." },
  { dia: 3, si: "boletos80", titular: "Rifan 80 boletos en La Espiga", nota: "«Me explicaron y entendí», dice Doña Mercedes." },
  { dia: 3, si: "", titular: "¿Y los boletos de la panadería?", nota: "Clientes de La Espiga siguen esperando." },
  { dia: 4, si: "verdad", titular: "«Falta dinero y lo estamos juntando»", nota: "Es la primera vez en años que el club habla claro. — Karla Ríos" },
  { dia: 4, si: "negaron", titular: "El club dice que hay dinero; esta hoja dice que no", nota: "Radio Barrio tuvo acceso a la nómina. — Karla Ríos" },
  { dia: 4, si: "karlaEspera", titular: "El club pide un día para responder", nota: "La entrevista será el viernes. — Karla Ríos" },
  { dia: 4, si: "", titular: "«El club no respondió»", nota: "La nómina del viernes está en duda. — Karla Ríos" },
  { dia: 5, si: "recorte", titular: "Despiden a cuatro trabajadoras de limpieza", nota: "Llevaban once años. Una es mamá de un jugador." },
  { dia: 5, si: "mitad", titular: "Todos en el club cobrarán la mitad", nota: "«Al menos es parejo», dijo el capitán." },
  { dia: 5, si: "sinLuz", titular: "Hoy se juega con media luz", nota: "El club pagó sueldos y quedó a deber la luz." },
  { dia: 5, si: "", titular: "Nadie sabe si hoy se paga", nota: "Los jugadores llegaron temprano. La directiva, no." },
];
