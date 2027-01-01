/**
 * La historia de «El club»: los correos de cada jornada. Escrita a mano. Todo es inventado (personas, marcas y equipos).
 * Reglas: ninguna opción es «la correcta» a simple vista, todas tienen un costo; lo que se decide regresa después; y las
 * que enseñan mañas (apuestas, sobrecupo, pagar sin factura) muestran su consecuencia, sin regañar.
 */
import type { Estado } from "./futbol";
import type { Correo as CorreoDe, Efecto, Opcion as OpcionDe } from "./mesa";

/** Lo que mueve cada decisión; `viaje` cambia lo que cuesta cada salida. */
export type EfectoClub = Efecto & { viaje?: number };
type Opcion = OpcionDe<Estado, EfectoClub>;
export type Correo = CorreoDe<Estado, EfectoClub>;

const o = (texto: string, efecto: EfectoClub, paso: string): Opcion => ({ texto, hace: () => ({ efecto, paso }) });
/** Playeras: se vende lo que la afición alcanza a comprar; lo demás se queda en la bodega. */
const playeras = (n: number): Opcion => ({
  texto: `Mandar a hacer ${n} (cuestan $90 y se venden en $180)`,
  hace: ({ aficion }) => {
    const venden = Math.min(n, Math.round(aficion * 3)), quedan = n - venden, gana = venden * 180 - n * 90;
    return { efecto: { caja: gana, aficion: 2 }, paso: `Se vendieron ${venden} de ${n}.${quedan ? ` Quedaron ${quedan} en la bodega: es dinero parado.` : " Se acabaron y todavía había gente pidiendo."} ${gana >= 0 ? `Ganaron $${gana.toLocaleString("es-MX")}.` : `Perdieron $${(-gana).toLocaleString("es-MX")}.`}` };
  },
});

const LISTA: Correo[] = [
  // ── Jornada 1 ──
  {
    id: "lavanderia", de: "Lavandería Burbujas", para: "finanzas", asunto: "Nos deben $18,000",
    cuerpo: "Buen día. La directiva anterior nos quedó a deber tres meses de lavar uniformes: $18,000. Sabemos que ustedes acaban de llegar, pero nosotros también tenemos que pagar sueldos. ¿Cómo le hacemos?",
    pregunta: "La deuda no la hicieron ustedes. ¿Eso cambia algo para la lavandería?", oficio: "Negociar una deuda",
    opciones: [
      o("Pagar todo hoy", { caja: -18_000, confianza: 6 }, "La lavandería les contó a otros proveedores que ustedes sí pagan."),
      o("Proponer tres pagos de $6,000", { caja: -6_000, confianza: 3, bandera: "abonos" }, "Aceptaron, y lo pusieron por escrito. Los otros dos pagos salen en las jornadas 2 y 3."),
      o("Decir que esa deuda no es suya", { confianza: -8, bandera: "lavanderia" }, "Colgaron el teléfono. Los uniformes siguen allá."),
    ],
  },
  {
    id: "camion", de: "Tres cotizaciones", para: "operaciones", asunto: "¿Con quién viajamos?",
    cuerpo: "Hay dos partidos fuera de casa y hay que contratar camión.\n\nTransportes Serrano: $14,000 por viaje. Seguro, dos choferes y factura.\nSerrano, si pagan los dos viajes hoy: $25,000 en total.\nDon Chuy: $7,000 por viaje. «Yo los llevo, no se preocupen por papeles».",
    pregunta: "¿Qué está incluido en el precio barato y qué no?", oficio: "Comparar proveedores",
    secreto: { para: "deportiva", dice: "Un jugador te contó que el año pasado Don Chuy se quedó dormido manejando. No pasó nada, pero fue un susto. Te pidió que no dijeras quién te lo contó.", luego: "¿Se puede avisar de un peligro sin echar de cabeza a quien lo contó?" },
    opciones: [
      o("Serrano, pagando cada viaje", { viaje: 14_000, confianza: 2 }, "Quedó contratado, con seguro. Se paga cuando se viaja."),
      o("Serrano, los dos viajes hoy", { caja: -25_000, viaje: 0, confianza: 2 }, "Ahorraron $3,000, pero ese dinero ya no está en la caja."),
      o("Don Chuy", { viaje: 7_000, bandera: "camion" }, "Don Chuy llegó a verlos con una sonrisa y un camión de 1994."),
    ],
  },
  {
    id: "panaderia", de: "Doña Mercedes, Panadería La Espiga", para: "patrocinios", asunto: "¿Por qué pondría mi dinero en el último lugar?",
    cuerpo: "Me dijeron que buscan patrocinador. Tengo tres panaderías en el barrio y a mí el futbol no me gusta mucho. Van en último lugar. Díganme por qué me conviene.",
    pregunta: "¿Qué le importa a ella: el futbol o vender pan?", oficio: "Vender un patrocinio",
    escribe: {
      pide: "Contéstenle para convencerla.", personaje: "Doña Mercedes, dueña de tres panaderías de barrio. Directa, desconfiada con el dinero y de buen corazón. No le interesa el futbol: quiere saber qué gana su negocio.",
      trae: ["Dice qué gana la panadería, no solo el club", "Da una idea concreta (pan en el medio tiempo, su nombre en la playera…)", "Propone el siguiente paso: una cita, una llamada, una visita"],
      niveles: {
        bien: { efecto: { ingreso: 12_000, confianza: 5 }, paso: "Doña Mercedes firmó: $12,000 por jornada y venta de pan en el estadio." },
        regular: { efecto: { ingreso: 6_000 }, paso: "Entró, pero con la mitad: $6,000 por jornada «y luego vemos»." },
        mal: { efecto: { confianza: -2 }, paso: "Dijo que lo va a pensar. No volvió a escribir." },
      },
    },
  },
  // ── Jornada 2 ──
  {
    id: "cometa", de: "Beto «Cometa» Salas, delantero", para: "deportiva", asunto: "Quiero hablar de mi sueldo",
    cuerpo: "Llevo la mitad de los goles del equipo y gano igual que hace dos años. No quiero irme, pero ya me buscaron de otro lado. ¿Qué me ofrecen?",
    pregunta: "Si le suben a él, ¿qué van a pensar los demás jugadores?", oficio: "Negociar un sueldo",
    opciones: [
      o("Subirle $8,000 por jornada", { nomina: 8_000, animo: 5, fuerza: 2 }, "Cometa se quedó contento. La nómina subió para todo lo que falta de temporada."),
      o("Un bono de $5,000 para todos cada vez que ganen", { animo: 6, bandera: "bono" }, "Lo aceptó, y a los demás les gustó: ahora ganan juntos."),
      o("Explicarle que ahorita no se puede", { animo: -6, fuerza: -1 }, "Lo entendió, pero en el entrenamiento ya no corre igual."),
    ],
  },
  {
    id: "apuestas", de: "GanaYa Apuestas", para: "patrocinios", asunto: "$90,000 hoy mismo",
    cuerpo: "Hola, equipo. Les depositamos $90,000 esta tarde a cambio de poner nuestro logo en todas las playeras, también en las de la escuelita de niños. Contrato sencillo. ¿Firmamos?",
    pregunta: "¿Quién va a traer puesta esa playera?", oficio: "Revisar un contrato",
    secreto: { para: "prensa", dice: "Quien vende por GanaYa es amigo de tu familia. Ayer te dijo que, si el club firma, te regala un celular nuevo.", luego: "Eso se llama conflicto de interés y se dice antes de votar. ¿Lo dijo? ¿Cambia algo saberlo ahora?" },
    opciones: [
      o("Firmar completo", { caja: 90_000, confianza: -12, bandera: "apuestas" }, "El dinero cayó en una hora. En la escuelita empezaron a preguntar."),
      o("Aceptar solo en el primer equipo", { caja: 45_000, confianza: -5, bandera: "apuestas" }, "Pagaron la mitad. Los niños no traen el logo, pero el estadio sí."),
      o("Decir que no", { confianza: 7, aficion: 3 }, "Se corrió la voz de que el club dijo que no. La caja sigue igual de apretada."),
    ],
  },
  {
    id: "audio", de: "Karla Ríos, Radio Barrio", para: "prensa", asunto: "Tengo un audio del vestidor",
    cuerpo: "Me llegó un audio donde el capitán le grita muy feo a un jugador de 17 años. Lo voy a sacar a las 6. ¿El club tiene algo que decir?",
    pregunta: "¿Qué pasa si dicen que el audio es falso y luego se comprueba que no?", oficio: "Comunicar en una crisis",
    escribe: {
      pide: "Escriban la respuesta oficial del club.", personaje: "Karla Ríos, reportera de una radio local. Seria, rápida y justa: si le dicen la verdad lo reconoce; si le mienten, lo nota.",
      trae: ["Reconoce lo que pasó, sin mentir ni decir «sin comentarios»", "Dice qué va a hacer el club", "No exhibe ni le echa la culpa al jugador joven"],
      niveles: {
        bien: { efecto: { confianza: 10, animo: 4 }, paso: "La nota salió con su respuesta completa. Varios escribieron: «así se dan las cosas»." },
        regular: { efecto: { confianza: 1 }, paso: "La nota salió. No los dejó mal, tampoco bien." },
        mal: { efecto: { confianza: -9, aficion: -5 }, paso: "El titular fue: «El club no da la cara»." },
      },
    },
  },
  // ── Jornada 3 ──
  {
    id: "sin-uniformes", de: "Lavandería Burbujas", para: "operaciones", asunto: "Los uniformes se quedan aquí",
    si: (b) => b.includes("lavanderia"),
    cuerpo: "Mañana juegan en casa y sus uniformes están aquí, limpios y doblados. Salen cuando se pague lo que se debe. Son $18,000.",
    pregunta: "¿Cuánto les costó de verdad no arreglar esto en la jornada 1?", oficio: "Resolver con un proveedor",
    opciones: [
      o("Pagar los $18,000 y disculparse", { caja: -18_000, confianza: 4 }, "Los entregaron esa misma tarde. Hasta plancharon los números."),
      o("Comprar uniformes nuevos de urgencia", { caja: -24_000, confianza: -3 }, "Llegaron a tiempo, más caros que la deuda. Y la deuda sigue."),
      o("Jugar con playeras prestadas", { animo: -7, aficion: -6 }, "Salieron de tres tonos distintos. Las fotos ya son memes."),
    ],
  },
  {
    id: "playeras", de: "Taller Hilo Fino", para: "operaciones", asunto: "¿Cuántas playeras les hago?",
    cuerpo: "Ya quedó el diseño de la playera para vender en el estadio. Cada una les cuesta $90 y la pueden vender en $180. Solo díganme cuántas, porque lo que se hace no se devuelve.",
    pregunta: "¿Cuánta gente va al estadio, y cuántos de ellos comprarían una?", oficio: "Manejar inventario",
    opciones: [playeras(80), playeras(180), playeras(400)],
  },
  {
    id: "banco", de: "Banco del Valle", para: "finanzas", asunto: "Préstamo aprobado: $60,000",
    cuerpo: "Su club califica para $60,000 inmediatos. Al terminar la temporada pagan $72,000. También pueden tomar solo la mitad: $30,000 y pagan $36,000.",
    pregunta: "¿Para qué usarían ese dinero? Si no saben, ¿lo necesitan?", oficio: "Evaluar un crédito",
    secreto: { para: "patrocinios", dice: "La contadora te contó por qué se fue la directiva anterior: también pidieron un préstamo «para respirar» y no lo pudieron pagar. Te pidió que no la mencionaras.", luego: "¿Sirve un dato aunque no puedas decir de dónde salió?" },
    opciones: [
      o("Tomar los $60,000", { caja: 60_000, prestamo: 72_000 }, "Hay aire en la caja. En la última jornada salen $72,000."),
      o("Tomar solo $30,000", { caja: 30_000, prestamo: 36_000 }, "Un colchón. En la última jornada salen $36,000."),
      o("No pedir nada", { confianza: 2 }, "Siguen con lo que tienen, sin deberle a nadie más."),
    ],
  },
  {
    id: "porra", de: "Lupita, de la porra La Resistencia", para: "prensa", asunto: "Cada vez es más caro venir",
    cuerpo: "Vengo desde niña. Entre boleto, camión y una torta, a una familia de cuatro ya no le alcanza. Hay gente que va a dejar de venir. ¿Les importa o solo quieren llenar la caja?",
    pregunta: "¿Qué le pueden prometer que sí vayan a cumplir?", oficio: "Atender una queja",
    escribe: {
      pide: "Contéstenle a Lupita.", personaje: "Lupita, 34 años, líder de la porra. Quiere al club con el alma, está cansada de promesas y sabe reconocer cuando alguien la escucha.",
      trae: ["Demuestra que la escucharon (no es una respuesta de machote)", "Dice con claridad qué sí se puede y qué no", "Propone algo concreto: boleto familiar, un día barato…"],
      niveles: {
        bien: { efecto: { aficion: 10, confianza: 4 }, paso: "Lupita la leyó en voz alta en la tribuna. Le aplaudieron." },
        regular: { efecto: { aficion: 2 }, paso: "Contestó: «Ok. Vamos a ver si es cierto»." },
        mal: { efecto: { aficion: -8 }, paso: "La porra dejó su lado de la tribuna vacío." },
      },
    },
  },
  // ── Jornada 4 ──
  {
    id: "carretera", de: "Don Chuy", para: "operaciones", asunto: "Jefe, se paró el camión", si: (b) => b.includes("camion"),
    cuerpo: "Estamos en la carretera, se calentó el motor. No traigo seguro ni otro chofer. El partido empieza en cuatro horas y faltan dos de camino. Los muchachos ya se bajaron.",
    pregunta: "¿Cuánto se ahorraron con Don Chuy y cuánto les va a costar hoy?", oficio: "Resolver una emergencia",
    opciones: [
      o("Mandar dos camionetas de renta: $16,000", { caja: -16_000 }, "Llegaron justo para calentar. El camión barato salió más caro que el otro."),
      o("Esperar al mecánico: $3,000", { caja: -3_000, fuerzaHoy: -9, animo: -3 }, "Llegaron con 20 minutos para el partido, sin comer y sin calentar."),
      o("Pedirle al rival mover el partido una hora", { caja: -3_000, confianza: -4, fuerzaHoy: -3 }, "Aceptaron de mala gana. La liga anotó una amonestación."),
    ],
  },
  {
    id: "salida", de: "Transportes Serrano", para: "operaciones", asunto: "Datos para la salida de mañana",
    cuerpo: "Buenas tardes. Para sacar el camión mañana necesito la información del viaje. Sin eso no puedo mandar al chofer. Somos 31 personas según el contrato, el partido es a las 5 y son tres horas de camino.",
    pregunta: "Si el chofer solo tuviera este correo, ¿sabría a dónde ir y a quién llamar?", oficio: "Coordinar un transporte",
    escribe: {
      pide: "Mándenle los datos del viaje. Ustedes deciden hora y lugar; no usen teléfonos de verdad.", personaje: "Rogelio, coordinador de una empresa de camiones. Amable y breve. Solo necesita datos claros para mandar al chofer.",
      trae: ["Dice a qué hora y de dónde salen, y da tiempo de llegar", "Dice cuántas personas viajan y a quién buscar", "Pide confirmar o pregunta lo que falta"],
      niveles: {
        bien: { efecto: { confianza: 4, animo: 4, fuerzaHoy: 3 }, paso: "El camión llegó antes de la hora. Comieron, descansaron y entraron frescos." },
        regular: { efecto: { fuerzaHoy: -1 }, paso: "Hubo tres llamadas para aclarar dudas, pero salieron." },
        mal: { efecto: { fuerzaHoy: -6, animo: -3 }, paso: "El chofer llegó a otro lugar. Salieron dos horas tarde." },
      },
    },
  },
  {
    id: "lesion", de: "Doctora Paz", para: "deportiva", asunto: "Cometa se lesionó",
    cuerpo: "Es el tobillo. Tres semanas fuera, y si lo meten antes se puede lastimar en serio. Sé que es su goleador. Ustedes deciden, pero mi firma no la van a tener.",
    pregunta: "¿Quién paga el costo si lo meten y sale mal?", oficio: "Decidir con riesgo",
    secreto: { para: "operaciones", dice: "Ayer encontraste a Cometa solo en las gradas, llorando. Le duele mucho más de lo que le dijo a la doctora. Te pidió que no contaras nada, porque quiere jugar.", luego: "Si alguien te pide guardar algo que le puede hacer daño, ¿qué se hace?" },
    opciones: [
      o("Darle la oportunidad a Nico, de 17 años", { aficion: 5, animo: 3, fuerza: -1, bandera: "nico" }, "Nico no durmió. Su abuela ya compró boletos."),
      o("Traer un delantero a préstamo: $30,000", { caja: -30_000, fuerza: 3 }, "Llegó un veterano que sabe lo que hace. La caja lo sintió."),
      o("Pedirle a Cometa que juegue así", { fuerzaHoy: 2, fuerza: -4, animo: -7, confianza: -7 }, "Aguantó 40 minutos y salió en camilla. La doctora renunció."),
    ],
  },
  {
    id: "familias", de: "Familias de la escuelita", para: "prensa", asunto: "¿Apuestas en un club de niños?", si: (b) => b.includes("apuestas"),
    cuerpo: "Nuestros hijos entrenan ahí. Ayer uno de 9 años preguntó qué es «apostar». Somos 40 familias y queremos una respuesta hoy, no una excusa.",
    pregunta: "¿Se puede arreglar sin devolver el dinero?", oficio: "Dar la cara",
    escribe: {
      pide: "Contéstenles a las familias.", personaje: "Una vocera de 40 familias de una escuela infantil de futbol. Firme y preocupada, sin insultar. Quiere saber qué va a cambiar.",
      trae: ["Reconoce la preocupación sin ponerse a la defensiva", "Dice qué va a cambiar y desde cuándo", "Invita a hablarlo en persona"],
      niveles: {
        bien: { efecto: { confianza: 8, aficion: 2 }, paso: "Fueron a la junta. Se quedaron todas las familias." },
        regular: { efecto: { confianza: -2 }, paso: "Se quedaron, pero diez niños ya no fueron el lunes." },
        mal: { efecto: { confianza: -12, aficion: -7 }, paso: "Se fueron 25 niños y la carta de las familias salió en la radio." },
      },
    },
  },
  {
    id: "secundaria", de: "Maestro Iván, Secundaria 14", para: "patrocinios", asunto: "¿Nos prestan la cancha los martes?",
    cuerpo: "Tenemos 60 alumnos y un patio de cemento. No podemos pagar mucho. ¿Habrá manera de que entrenen ahí los martes?",
    pregunta: "¿Todo lo que vale para un club se mide en dinero?", oficio: "Construir una alianza",
    opciones: [
      o("Prestarla gratis", { caja: -4_000, aficion: 9, confianza: 5 }, "Sesenta chavos ahora dicen que ese es su club. La luz de los martes la pagan ustedes."),
      o("Cobrarles una cuota pequeña", { caja: 6_000, aficion: 4 }, "Juntaron la cuota vendiendo tortas. Van todos los martes."),
      o("Decirles que ahorita no", { aficion: -2 }, "El maestro dio las gracias. El patio sigue siendo de cemento."),
    ],
  },
  // ── Jornada 5 ──
  {
    id: "oferta-nico", de: "Un club de la capital", para: "deportiva", asunto: "Queremos a Nico: $80,000", si: (b) => b.includes("nico"),
    cuerpo: "Vimos jugar al chico. Pagamos $80,000 y se viene esta semana. Tiene 17 años y todo el futuro por delante.",
    pregunta: "¿Alguien ya le preguntó a Nico qué quiere?", oficio: "Cuidar a tu gente",
    opciones: [
      o("Venderlo esta semana", { caja: 80_000, aficion: -7, animo: -5, fuerza: -2 }, "Nico se fue con su mochila y una foto del equipo. La caja respiró."),
      o("Hablar primero con él y con su abuela", { confianza: 7, animo: 6, fuerza: 2 }, "Quiere terminar la prepa y la temporada. Se queda. Entrenó como nunca."),
      o("Decir que no sin contarle a nadie", { animo: -4, confianza: -5 }, "Nico se enteró por las redes. Le dolió que no le dijeran."),
    ],
  },
  {
    id: "concierto", de: "Producciones Estruendo", para: "operaciones", asunto: "Rentamos su estadio: $40,000",
    cuerpo: "Queremos hacer un concierto el jueves. $40,000 en efectivo. Ustedes juegan el sábado, ¿verdad? El pasto aguanta, no se preocupen.",
    pregunta: "¿Quién paga el pasto si no aguanta?", oficio: "Rentar un espacio",
    opciones: [
      o("Aceptar tal cual", { caja: 40_000, fuerzaHoy: -7, animo: -3 }, "Estuvo buenísimo. El sábado había un hoyo en el área chica."),
      o("Pedir que protejan el pasto, por escrito, aunque paguen menos", { caja: 24_000, fuerzaHoy: -1, confianza: 3 }, "Pusieron tablas sobre toda la cancha. Pagaron $24,000 y dejaron limpio."),
      o("No rentar antes de un partido", { animo: 2 }, "El concierto se fue a otro lado. La cancha amaneció perfecta."),
    ],
  },
  {
    id: "factura", de: "Material Deportivo Norte", para: "finanzas", asunto: "Dos facturas por pagar",
    cuerpo: "Les comparto lo pendiente:\n\nFactura A-1187 · 12 balones y redes · $8,400\nFactura A-1187 · 12 balones y redes · $8,400\n\nTotal: $16,800. Agradecemos su pago hoy.",
    pregunta: "Léanlas en voz alta, despacio. ¿Notan algo?", oficio: "Revisar facturas",
    secreto: { para: "operaciones", dice: "Tú recibiste ese pedido y firmaste sin contar. Llegó una sola vez: 12 balones y las redes. Te da pena decir que no revisaste.", luego: "¿Qué hace más fácil decir «me equivoqué» en un equipo?" },
    opciones: [
      o("Pagar los $16,800", { caja: -16_800 }, "Era la misma factura dos veces. Recuperar ese dinero va a tomar meses."),
      o("Pagar una y preguntar por la otra", { caja: -8_400, confianza: 5 }, "Fue un error de ellos. Se disculparon y les regalaron una red."),
      o("No pagar nada hasta aclarar", { confianza: -2 }, "Tenían razón en dudar, pero los balones sí llegaron. Se paga después."),
    ],
  },
  {
    id: "capitan", de: "Tavo, el capitán", para: "deportiva", asunto: "Creo que ya no me quieren aquí",
    cuerpo: "Desde lo del audio nadie me habla igual. Me equivoqué, ya pedí perdón. Llevo nueve años en este club. Si estorbo, díganme y me voy al terminar la temporada.",
    pregunta: "¿Qué necesita oír alguien que se equivocó y ya lo reconoció?", oficio: "Liderar personas",
    escribe: {
      pide: "Contéstenle a Tavo.", personaje: "Tavo, 32 años, capitán. Orgulloso y dolido. Se equivocó, lo sabe y no quiere lástima: quiere saber si todavía cuenta.",
      trae: ["Le reconoce algo concreto, no un «eres importante» vacío", "Le pregunta o lo escucha, no solo le ordena", "Propone hablarlo en persona"],
      niveles: {
        bien: { efecto: { animo: 12, fuerza: 2 }, paso: "Tavo llegó temprano al entrenamiento y se quedó una hora con los más jóvenes." },
        regular: { efecto: { animo: 2 }, paso: "Contestó «gracias» y siguió entrenando, serio." },
        mal: { efecto: { animo: -10, fuerza: -2 }, paso: "Vació su casillero antes del partido." },
      },
    },
  },
  // ── Jornada 6 ──
  {
    id: "sobrecupo", de: "Taquilla", para: "operaciones", asunto: "¡Quieren entrar 800 más!",
    cuerpo: "Es el último partido y hay fila hasta la esquina. Caben 3,000 personas. Si vendemos 800 boletos más, «se acomodan en los pasillos». Son $64,000 extra.",
    pregunta: "Si pasa algo en un pasillo lleno, ¿por dónde sale la gente?", oficio: "Cuidar la seguridad",
    secreto: { para: "finanzas", dice: "Treinta de los que están formados afuera son de tu familia. Les prometiste que sí entraban.", luego: "¿Se vale decir «en esta mejor no voto»?" },
    opciones: [
      o("Vender los 800", { caja: 24_000, confianza: -18, aficion: -5 }, "Protección Civil paró la entrada media hora y puso una multa de $40,000. Por suerte no hubo heridos."),
      o("Respetar el cupo y poner una pantalla afuera: $10,000", { caja: -10_000, aficion: 9, confianza: 4 }, "Se armó una fiesta en la calle. Cantaron los de adentro y los de afuera."),
      o("Respetar el cupo y ya", { confianza: 2 }, "Hubo caras largas en la fila, pero todos adentro estuvieron seguros."),
    ],
  },
  {
    id: "premio", de: "El vestidor", para: "finanzas", asunto: "Si nos salvamos, ¿qué hay?",
    cuerpo: "Los jugadores lo platicaron. No piden una fortuna, pero quieren saber si el club va a reconocer el esfuerzo del último partido.",
    pregunta: "¿Qué motiva más: el dinero, o sentir que el logro también es suyo?", oficio: "Motivar a un equipo",
    opciones: [
      o("$30,000 para repartir si ganan", { animo: 5, fuerzaHoy: 2, bandera: "premio" }, "Lo pegaron en la puerta del vestidor."),
      o("El 10% de la taquilla, ganen o pierdan", { animo: 7, confianza: 3, bandera: "reparto" }, "Tavo dijo: «Entonces hay que llenar el estadio», y salieron a repartir volantes."),
      o("Nada de dinero: una comida con las familias", { caja: -5_000, animo: 4 }, "Fueron 80 personas. Nico llevó a su abuela y Cometa, sus muletas."),
    ],
  },
  {
    id: "carta", de: "Todo el barrio", para: "prensa", asunto: "Las palabras antes del partido",
    cuerpo: "En dos horas empieza el último partido. El locutor va a leer lo que ustedes escriban, con el estadio lleno y en silencio. ¿Qué quieren decir?",
    pregunta: "Que cada quien diga una frase. Luego júntenlas.", oficio: "Hablarle a mucha gente",
    escribe: {
      pide: "Escriban entre todos lo que va a leer el locutor.", personaje: "Don Memo, 70 años, locutor del estadio desde hace cuatro décadas. Cálido y con la voz quebrada. Responde contando cómo reaccionó la gente al oír la carta.",
      trae: ["Cuenta con honestidad cómo llegaron hasta aquí, también lo que salió mal", "Agradece a alguien en concreto", "Invita a la gente a hacer algo juntos hoy"],
      niveles: {
        bien: { efecto: { aficion: 10, animo: 8, fuerzaHoy: 3, confianza: 5 }, paso: "Hubo un silencio. Luego no se oía nada más que el estadio entero." },
        regular: { efecto: { aficion: 4, animo: 3 }, paso: "Aplaudieron. Algunos se pusieron de pie." },
        mal: { efecto: { aficion: -2 }, paso: "Se oyó como un anuncio. La gente siguió platicando." },
      },
    },
  },
];
export const CORREOS: Record<string, Correo> = Object.fromEntries(LISTA.map((c) => [c.id, c]));

/** Tres correos por jornada. En cada ranura gana el primero que aplica: por eso lo que decidieron antes regresa. */
export const RANURAS: string[][][] = [
  [["lavanderia"], ["camion"], ["panaderia"]],
  [["cometa"], ["apuestas"], ["audio"]],
  [["sin-uniformes", "playeras"], ["banco"], ["porra"]],
  [["carretera", "salida"], ["lesion"], ["familias", "secundaria"]],
  [["oferta-nico", "concierto"], ["factura"], ["capitan"]],
  [["sobrecupo"], ["premio"], ["carta"]],
];
