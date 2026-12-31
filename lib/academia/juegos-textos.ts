/**
 * Lo que está escrito a mano para los juegos de la junta. Trae las respuestas: solo lo usa el servidor. Todo es inventado y
 * apto para cualquier edad: sin marcas, sin personas reales y sin preguntas sobre el cuerpo, la familia, el dinero o la pareja.
 */
import type { Puesto } from "./futbol";
import type { Duele } from "./guion";
import type { JuegoId } from "./juegos";

export const HIELO = [
  "¿Quién llega tarde hasta a su propia fiesta?", "¿Quién se comería el último taco sin preguntar?", "¿Quién se perdería hasta con el mapa en la mano?",
  "¿Quién aguanta más tiempo sin ver el celular?", "¿Quién sería el peor árbitro del mundo?", "¿Quién se ríe en el momento menos adecuado?",
  "¿Quién contesta «ya voy» y sigue acostado?", "¿Quién podría venderle hielo a un pingüino?", "¿Quién lee los mensajes y se le olvida contestar?",
  "¿Quién sobreviviría mejor una semana en el bosque?", "¿Quién les platica a los perros de la calle?", "¿Quién se sabe canciones que le da pena confesar?",
  "¿Quién organizaría la mejor fiesta sorpresa?", "¿Quién arruinaría una fiesta sorpresa sin querer?", "¿Quién gritaría primero en una película de miedo?",
  "¿Quién le pide perdón a la puerta cuando choca con ella?", "¿Quién guarda bolsas dentro de otra bolsa?", "¿Quién te cuenta el final de la película sin querer?",
  "¿Quién se pelearía con una máquina de refrescos?", "¿Quién se dormiría en un estadio lleno?", "¿Quién haría trampa en un juego de mesa y lo negaría?",
  "¿Quién pone cinco alarmas y se levanta con la sexta?", "¿Quién daría el discurso más largo en una boda?", "¿Quién terminaría jefe sin haberlo pedido?",
  "¿Quién saluda a alguien que no le estaba saludando?", "¿Quién se subiría al camión equivocado y llegaría hasta el final?", "¿Quién ganaría un concurso de no reírse?",
  "¿Quién perdería un concurso de no reírse en tres segundos?", "¿Quién inventaría un aparato que nadie pidió?", "¿Quién se llevaría seis suéteres a la playa?",
  "¿Quién le pondría nombre a su licuadora?", "¿Quién conocería a todos los vecinos en una semana?", "¿Quién abre el refrigerador sin tener hambre?",
  "¿Quién lee el final del libro antes que el principio?", "¿Quién no serviría para espía?", "¿Quién podría vivir en un faro sin hablar con nadie?",
  "¿Quién se acuerda de todos los cumpleaños?", "¿Quién olvidaría hasta su propio cumpleaños?", "¿Quién armaría un mueble sin ver las instrucciones?",
  "¿Quién leería las instrucciones completas, hasta en otro idioma?", "¿Quién le daría de comer a un dragón?", "¿Quién aplaude cuando aterriza el avión?",
  "¿Quién gana siempre en el juego de las sillas?", "¿Quién dice «no tengo sueño» con los ojos cerrados?", "¿Quién explicaría mejor las reglas de un juego?",
  "¿Quién cambiaría las reglas a la mitad del juego?", "¿Quién sería un gran fantasma?", "¿Quién cuidaría mejor una planta?",
  "¿Quién ahogaría una planta de tanto regarla?", "¿Quién haría su maleta diez minutos antes de irse?", "¿Quién haría su maleta con un mes de anticipación?",
  "¿Quién saldría en las noticias por accidente?", "¿Quién narraría mejor un partido?", "¿Quién sobreviviría en una isla con solo una cuchara?",
  "¿Quién le contesta a la tele?", "¿Quién se emocionaría más al ver nieve?", "¿Quién llegaría a la Luna y preguntaría dónde hay tacos?",
  "¿Quién dejaría un mensaje de voz de ocho minutos?", "¿Quién oiría completo un mensaje de voz de ocho minutos?", "¿Quién puede dormir con la luz prendida?",
  "¿Quién encontraría un tesoro y se lo contaría a todo el mundo?", "¿Quién jura que ya no va a jugar y juega otra?", "¿Quién le echa la culpa al viento?",
  "¿Quién compraría algo solo porque le gustó la caja?", "¿Quién se sabe un dato raro para cada ocasión?", "¿Quién convencería a un gato de bañarse?",
  "¿Quién haría la mejor imitación de un maestro?", "¿Quién termina las frases de los demás?", "¿Quién haría la voz de una caricatura?",
  "¿Quién caminaría una hora con tal de no preguntar el camino?", "¿Quién le preguntaría el camino a cada persona que pasa?", "¿Quién tomaría la peor foto del mejor momento?",
  "¿Quién sería buena compañía en un elevador descompuesto?", "¿Quién sale de una fila con tres amistades nuevas?", "¿Quién empieza la pizza por la orilla?",
  "¿Quién guardaría un secreto cien años?", "¿Quién soltaría un secreto en cien segundos?", "¿Quién tendría un museo de cosas inútiles?",
  "¿Quién les pondría sombrero a las estatuas?", "¿Quién probaría primero un platillo muy raro?", "¿Quién se despide cuatro veces antes de irse?",
  "¿Quién ganaría una guerra de globos de agua?", "¿Quién prende el ventilador y luego pide una cobija?", "¿Quién llevaría lo más raro a un día de campo?",
  "¿Quién baila mejor cuando cree que nadie le ve?", "¿Quién se quedaría viendo una hormiga media hora?", "¿Quién se reiría de su propio chiste antes de acabarlo?",
] as const;

/** Parecidas, para que una pista honesta sirva para las dos. */
export const PALABRAS: readonly (readonly [string, string])[] = [
  ["taco", "torta"], ["estadio", "parque"], ["árbitro", "juez"], ["capitán", "entrenador"], ["balón", "globo"], ["gol", "canasta"],
  ["camión", "metro"], ["playera", "chamarra"], ["tenis", "botas"], ["aguacate", "limón"], ["café", "chocolate"], ["horchata", "leche"],
  ["pan dulce", "pastel"], ["elote", "palomitas"], ["tianguis", "supermercado"], ["plaza", "patio"], ["perro", "lobo"], ["gato", "tigre"],
  ["guitarra", "violín"], ["tambor", "piñata"], ["cumpleaños", "boda"], ["Navidad", "Año Nuevo"], ["lluvia", "regadera"], ["playa", "alberca"],
  ["montaña", "pirámide"], ["avión", "cohete"], ["bicicleta", "moto"], ["elevador", "escaleras eléctricas"], ["hospital", "farmacia"], ["doctor", "dentista"],
  ["escuela", "oficina"], ["jefe", "maestro"], ["carta", "correo"], ["foto", "espejo"], ["película", "obra de teatro"], ["libro", "revista"],
  ["periódico", "noticiero"], ["radio", "bocina"], ["reloj", "calendario"], ["llave", "contraseña"], ["paraguas", "sombrilla"], ["cobija", "suéter"],
  ["almohada", "nube"], ["hamaca", "cama"], ["helado", "raspado"], ["chicle", "caramelo"], ["policía", "bombero"], ["banco", "alcancía"],
  ["recibo", "boleto"], ["fila", "tráfico"], ["mudanza", "viaje"], ["maleta", "mochila"], ["mapa", "brújula"], ["semáforo", "silbato"],
  ["himno", "porra"], ["trofeo", "medalla"], ["tribuna", "escalera"], ["pasto", "alfombra"], ["sol", "foco"], ["luna", "moneda"],
  ["vecino", "primo"], ["mercado", "cocina"], ["castillo", "hotel"], ["fantasma", "sábana"], ["robot", "licuadora"], ["volcán", "olla exprés"],
];

/** Listas sin orden natural: así cualquier acomodo puede ser el correcto. */
export type Lista = { titulo: string; de: readonly string[] };
export const LISTAS: readonly Lista[] = [
  { titulo: "La agenda de Don Rubén", de: ["Hablar con Karla", "Firmar cheques", "Ver a la doctora", "Regar la cancha", "Revisar el camión", "Probar el sonido", "Comer"] },
  { titulo: "Los casilleros del vestidor", de: ["Tavo", "Nico", "Cometa", "El Güero", "Chuy", "Toño", "Paquito"] },
  { titulo: "Los puestos de comida", de: ["Tortas", "Elotes", "Raspados", "Tacos", "Churros", "Papas", "Aguas"] },
  { titulo: "El desfile del barrio", de: ["La banda", "La mascota", "La escuelita", "El camión", "Los jugadores", "La porra", "La abuela de Nico"] },
  { titulo: "Los asientos del camión", de: ["El portero", "La doctora", "El chofer suplente", "Lupita", "Tavo", "El utilero", "La hielera"] },
];

export type Problema = { pregunta: string; unidad: "$" | string; sirven: string[]; sobran: string[]; total: number; como: string };
const M = (n: number) => n.toLocaleString("es-MX");
type Az = () => number;
const de = <T,>(az: Az, x: readonly T[]): T => x[Math.floor(az() * x.length)];

/** Los números se escogen para que la cuenta salga cerrada: se puede hacer hablando. */
export const PROBLEMAS: readonly ((az: Az) => Problema)[] = [
  (az) => {
    const km = de(az, [60, 80, 100, 120]), rinde = de(az, [4, 5]), caseta = de(az, [50, 100]), l = km * 2 / rinde, total = l * 25 + caseta * 2;
    return { pregunta: "¿Cuánto cuesta llevar al equipo a Mezquite y regresar?", unidad: "$", total, como: `${km * 2} km ÷ ${rinde} = ${l} litros. A $25 son $${M(l * 25)}, más $${caseta * 2} de casetas.`,
      sirven: [`De ida son ${km} kilómetros`, `El camión rinde ${rinde} kilómetros por litro`, "El litro de gasolina cuesta $25", `La caseta cobra $${caseta} cada vez que pasas`], sobran: ["Al camión le caben 40 personas", "El partido dura 90 minutos"] };
  },
  (az) => {
    const g = de(az, [800, 1000, 1200, 1600]), v = de(az, [45, 50, 55]), c = 30, n = g / 4;
    return { pregunta: "¿Cuánto gana el club vendiendo tortas el viernes?", unidad: "$", total: n * (v - c), como: `${M(g)} ÷ 4 = ${n} tortas. Cada una deja $${v - c}.`,
      sirven: [`Van a venir ${M(g)} personas`, "Una de cada cuatro compra torta", `Cada torta se vende en $${v}`, `Hacer cada torta cuesta $${c}`], sobran: ["Los refrescos se venden en $25", "La señora de las tortas llega a las 5"] };
  },
  (az) => {
    const j = de(az, [20, 25]), p = de(az, [200, 300]), d = de(az, [10, 20]), bruto = j * 2 * p;
    return { pregunta: "¿Cuánto cuestan los uniformes nuevos?", unidad: "$", total: bruto * (100 - d) / 100, como: `${j} × 2 = ${j * 2} uniformes. A $${p} son $${M(bruto)}, menos ${d}%.`,
      sirven: [`Son ${j} jugadores`, "Cada quien necesita dos: local y visita", `Cada uniforme cuesta $${p}`, `El taller hace ${d}% de descuento`], sobran: ["Los números van en la espalda", "El taller tarda diez días"] };
  },
  (az) => {
    const j = de(az, [20, 24, 30, 40]);
    return { pregunta: "¿Cuántos garrafones de agua se toman en la semana?", unidad: "garrafones", total: j * 2 * 5 / 20, como: `${j} × 2 × 5 = ${M(j * 10)} litros. Entre 20 son ${j / 2} garrafones.`,
      sirven: [`Entrenan ${j} personas`, "Cada quien toma 2 litros al día", "Se entrena 5 días", "A cada garrafón le caben 20 litros"], sobran: ["Cada garrafón cuesta $45", "Los martes hace más calor"] };
  },
  (az) => {
    const f = de(az, [20, 30]), l = de(az, [40, 50]), sur = f * l;
    return { pregunta: "¿Cuánta gente se puede sentar el viernes?", unidad: "personas", total: sur + sur / 2 - 100, como: `Sur: ${M(sur)}. Poniente: ${M(sur / 2)}. Menos 100 lugares de pasillo. La norte no cuenta.`,
      sirven: [`La tribuna sur tiene ${f} filas de ${l} lugares`, "En la poniente cabe la mitad que en la sur", "La norte es igual a la sur, pero está cerrada", "Hay que dejar 100 lugares libres para pasillos"], sobran: ["El boleto cuesta $50", "La tribuna norte es la más vieja"] };
  },
  (az) => {
    const n = de(az, [40, 50, 60]), h = de(az, [3, 4]);
    return { pregunta: "¿Cuánto se paga de luz por un partido de noche?", unidad: "$", total: n * 2 * h * 5, como: `${n} × 2 = ${n * 2} por hora. Por ${h} horas son ${n * 2 * h} kilowatts. A $5 cada uno.`,
      sirven: [`La cancha tiene ${n} lámparas`, "Cada lámpara gasta 2 kilowatts por hora", `Se prenden ${h} horas`, "Cada kilowatt cuesta $5"], sobran: ["Dos lámparas las pintó Nico", "El recibo llega cada dos meses"] };
  },
  (az) => {
    const j = de(az, [15, 20]), caja = de(az, [28_000, 32_000]), nomina = j * 2_000 + 15_000;
    return { pregunta: "Un club vecino pide ayuda: ¿cuánto le falta para pagarle a su gente?", unidad: "$", total: nomina - caja, como: `Jugadores: $${M(j * 2_000)}. Oficina: $15,000. Menos los $${M(caja)} que ya tienen.`,
      sirven: [`Tienen ${j} jugadores`, "A cada jugador le pagan $2,000", "En la oficina son 5 y ganan $3,000 cada quien", `En el banco tienen $${M(caja)}`], sobran: ["Van en cuarto lugar de la liga", "Su presidente también se llama Rubén"] };
  },
  (az) => {
    const b = de(az, [500, 1000]), q = de(az, [3, 4]), p = de(az, [10, 20]), v = b * q / 5;
    return { pregunta: "¿Cuánto dejó la rifa ya con todo pagado?", unidad: "$", total: v * p - 2_000, como: `${q} de cada 5 son ${M(v)} boletos. A $${p} son $${M(v * p)}, menos el premio.`,
      sirven: [`Se imprimieron ${M(b)} boletos`, `Se vendieron ${q} de cada 5`, `Cada boleto costó $${p}`, "El premio costó $2,000"], sobran: ["El premio fue una bicicleta", "Ganó el boleto 214"] };
  },
  (az) => {
    const l = de(az, [50, 75, 100]), c = de(az, [300, 400]), m = l * 2, k = m * 2 / 25;
    return { pregunta: "¿Cuánto cuesta la pintura para la barda?", unidad: "$", total: k * c, como: `${l} × 2 = ${m} metros cuadrados. Con dos manos son ${m * 2}. Entre 25 son ${k} cubetas.`,
      sirven: [`La barda mide ${l} metros de largo y 2 de alto`, "Hay que darle dos manos de pintura", "Una cubeta alcanza para 25 metros cuadrados", `Cada cubeta cuesta $${c}`], sobran: ["La pintura tarda cuatro horas en secar", "Los vecinos prefieren el azul"] };
  },
  (az) => {
    const v = de(az, [10_000, 20_000, 40_000]), k = de(az, [2, 4]), n = v / 100 / k;
    return { pregunta: "¿Cuánto se vendió gracias al video de Cometa?", unidad: "$", total: n * 300, como: `1 de cada 100 son ${M(v / 100)}. De esas, 1 de cada ${k} compró: ${n} playeras a $300.`,
      sirven: [`El video lo vieron ${M(v)} personas`, "Una de cada 100 entró a la tienda", `De quienes entraron, una de cada ${k} compró`, "Compraron una playera cada quien, a $300"], sobran: ["El video dura 30 segundos", "Lo grabaron en la azotea"] };
  },
  (az) => {
    const van = de(az, [180, 220, 260]), solos = 20, c = (van - solos) / 40;
    return { pregunta: "¿Cuántos camiones hay que rentar para la porra?", unidad: "camiones", total: c, como: `${van} − ${solos} = ${van - solos} personas. Entre 40 son ${c} camiones.`,
      sirven: [`Se apuntaron ${van} personas`, `${solos} se van por su cuenta`, "A cada camión le caben 40 sentados"], sobran: ["Cada camión cuesta $3,500", "Salen a las 4 de la tarde", "El chofer también es de la porra"] };
  },
];

export const TENTACIONES = [
  "Si en esta ronda no pones nada, te llevas 8 monedas más. Nadie se va a enterar por ahora.",
  "Hoy andas corto. Si no pones nada, hay 8 monedas extra para ti.",
  "Alguien de fuera te ofrece 8 monedas por dejar la caja vacía. Tú decides.",
  "Te encontraste un trato: 8 monedas más si esta vez no cooperas.",
  "Hoy hay descuento para quien guarde: 8 monedas más si no pones nada.",
  "Todos van a poner, seguro. Si tú no pones, te quedas con 8 más.",
  "Un pajarito dice que nadie revisa. Son 8 monedas extra si dejas pasar esta ronda.",
  "Imagina todo lo que harías con 8 monedas más. Basta con no poner nada.",
] as const;

/** En el club, un juego por acuerdo: el lunes engancha, el jueves toca donde duele. */
export const JUEGO_CLUB: Record<string, JuegoId> = { "una-cosa": "infiltrado", boletos: "orden", karla: "cuanto", "no-alcanza": "comun", cometa: "fuerte", ramiro: "retrato" };

/** Qué clase de cosa es lo que cada quien sabe. Cambia lo que significa contarlo o guardárselo. */
export type Clase = "error" | "ajeno" | "jefe" | "dato";
export const CLASE: Record<string, Partial<Record<Puesto, Clase>>> = {
  "una-cosa": { deportiva: "ajeno", patrocinios: "error", finanzas: "jefe" },
  boletos: { patrocinios: "error", operaciones: "dato" },
  karla: { prensa: "dato", finanzas: "jefe" },
  "no-alcanza": { deportiva: "dato", finanzas: "dato", patrocinios: "ajeno", prensa: "dato", operaciones: "dato" },
  cometa: { deportiva: "ajeno", patrocinios: "dato" },
  ramiro: { finanzas: "dato", operaciones: "ajeno" },
};

/** Lo que aparece en la mesa cuando alguien decide contarlo todo: lo mismo que sabe, dicho a los demás. */
export const CUENTA: Record<string, Partial<Record<Puesto, string>>> = {
  "una-cosa": {
    deportiva: "Cometa trae el tobillo lastimado. Sin la terapia no llega al viernes. Me pidió no contarlo.",
    patrocinios: "Yo le prometí la lona a Doña Mercedes sin avisarles. Si no la ve, el jueves no paga los $30,000.",
    finanzas: "Si gastamos en cualquiera de las dos, el viernes no se completa la nómina. Don Rubén me pidió no decirlo.",
  },
  boletos: {
    patrocinios: "Ya le prometí los 200 boletos a Doña Mercedes, y ella ya se lo contó a sus clientes.",
    operaciones: "Protección Civil revisó la tribuna norte. Si no está arreglada, no caben 200 personas más.",
  },
  karla: {
    prensa: "Karla ya tiene la hoja de la nómina. Si le mentimos, también lo va a publicar.",
    finanzas: "Es verdad: hoy no se completa la nómina. Don Rubén me pidió decir que todo está en orden.",
  },
  "no-alcanza": {
    deportiva: "Tavo me dijo que con media quincena varios no juegan. Y él no los va a detener.",
    finanzas: "Yo sé cuánto hay de verdad. Si nos pasamos, el banco cubre lo que falte y cobra 10%.",
    patrocinios: "Doña Mercedes me contó que, cuando no pudo pagar, empezó por bajarse el sueldo ella.",
    prensa: "Lo que decidamos se va a saber hoy en la noche.",
    operaciones: "Las cuatro de limpieza llevan once años aquí. Una es la mamá de Nico.",
  },
  cometa: {
    deportiva: "Yo sé si Cometa hizo la terapia o no. Si no la hizo, se puede romper.",
    patrocinios: "Doña Mercedes trae a sus nietos, y vienen a ver a Cometa.",
  },
  ramiro: {
    finanzas: "Los recibos de gasolina de Ramiro no cuadran. No sé por qué.",
    operaciones: "Ramiro me pidió un favor el martes: que dijera que yo autoricé la gasolina. No sé cuánto dinero es.",
  },
};

/** Quién paga cada decisión, con lo que ya sabe todo el equipo: aquí no se revela el secreto de nadie. */
export const DUELE: Record<string, Duele> = {
  "una-cosa": { quienes: ["Los jugadores", "Doña Mercedes", "La afición", "Los de limpieza"], por: [
    { a: [1], porque: "Doña Mercedes contaba con ver su nombre en el estadio." }, { a: [0], porque: "Los jugadores se quedan sin los gastos médicos que pidió su entrenador." }, { a: [0, 1], porque: "Los jugadores se quedan sin médico y Doña Mercedes sin su lona. A los dos hay que decirles." }] },
  boletos: { quienes: ["Clientes de la panadería", "Doña Mercedes", "Quien sí paga su boleto", "Los jugadores"], por: [
    { a: [2], porque: "Son 200 lugares menos para la gente que sí paga." }, { a: [0], porque: "Ciento veinte clientes esperaban boleto y no les va a tocar." }, { a: [0, 1], porque: "Doña Mercedes les tiene que decir que no a sus propios clientes." }] },
  karla: { quienes: ["Los jugadores", "Los vecinos del estadio", "Karla", "Quien compró su boleto"], por: [
    { a: [0], porque: "Los jugadores lo van a oír en la radio. ¿Se los dice alguien antes?" }, { a: [2], porque: "Karla detiene su nota y confía en que le van a cumplir." }, { a: [0, 3], porque: "Si la respuesta no es cierta, quien confió en ella se va a sentir engañado." }] },
  "no-alcanza": { quienes: ["Los jugadores", "Las de limpieza", "Quien viene al estadio", "El banco"], por: [
    { a: [2], porque: "La gente va a venir a un estadio a media luz." }, { a: [0, 1], porque: "Todos se van a su casa con la mitad, y a unos les pesa más que a otros." }, { a: [1], porque: "Cuatro personas se quedan sin trabajo para que los demás cobren completo." }] },
  cometa: { quienes: ["Cometa", "La gente que viene a verlo", "El resto del equipo", "La doctora"], por: [
    { a: [0], porque: "Si algo sale mal, le pasa a su cuerpo." }, { a: [1], porque: "Van a esperar 70 minutos para verlo." }, { a: [0, 1], porque: "Vinieron a verlo a él. Y él también quería jugar." }] },
  ramiro: { quienes: ["Ramiro", "Sus compañeros del almacén", "La afición", "Los jugadores"], por: [
    { a: [0], porque: "Va a cobrar menos durante varios meses." }, { a: [0], porque: "Se queda sin trabajo, y tiene que explicarlo en su casa." }, { a: [1], porque: "Quienes hicieron bien su trabajo ven que da lo mismo." }] },
};
export type Pago = { a: readonly number[]; porque: string };

/** Mientras se abre la firma: imaginar que ya salió mal ayuda a ver lo que falta. */
export const PIENSEN = [
  "Es la próxima semana y esto salió mal. ¿Qué fue lo que no vieron?", "¿Qué diría de esto la persona a la que más le duele?", "¿Qué tendría que pasar para que cambien de opinión?",
  "¿Qué van a contestar mañana si alguien les reclama?", "¿Queda algo que no han dicho porque les da pena?", "Si esto sale en el periódico, ¿lo pueden explicar en una frase?",
  "¿Quién del equipo no está aquí y tendría que saberlo?", "¿Qué es lo primero que hay que hacer en cuanto firmen?",
  "Si fuera al revés y les tocara a ustedes, ¿les parecería justo?",
  "¿Qué parte de esto se puede deshacer si sale mal? ¿Cuál no?",
  "¿Qué cosa están dando por hecha sin haberla revisado?",
  "¿Quién se va a enterar por otro lado si no se lo dicen hoy?",
  "¿Están de acuerdo, o alguien ya se cansó de discutir?",
  "Dentro de un año, ¿qué van a querer haber decidido?",
  "¿Qué dirían si el dinero no importara? ¿Y si solo importara el dinero?",
  "¿Hay una cuarta opción que nadie se ha animado a decir?",
] as const;
