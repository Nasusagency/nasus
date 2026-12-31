/**
 * Los 27 acuerdos de las tres semanas. Cada día hay dos juntas (una de dos personas y otra de las tres que faltan) y los viernes una
 * de todos: así cada quien tiene justo una junta al día. Trae los secretos de todos: solo lo usa el servidor.
 * Reglas al escribir: quien firma sabe algo que los demás necesitan; la mejor salida casi siempre aparece cuando lo cuentan; los
 * viernes no hay opción buena; `duele` no revela el secreto de nadie; Lupe y Beto nunca se van, para que la historia siga igual.
 */
import { Mayus, al, type Mundo } from "./empresa-mundo";
import type { Acuerdo } from "./guion";

const TODOS: Acuerdo["firman"] = ["deportiva", "finanzas", "patrocinios", "prensa", "operaciones"];

export function acuerdosDe(x: Mundo): Acuerdo[] {
  const { cosas, las, o, uno } = x, l = `l${o}s`, come = x.familia === "come", Clienta = Mayus(x.clienta), Material = x.mat;
  return [
    // ── Semana 1 · Que no cierre ──────────────────────────────────────────────
    {
      id: "bertha", dia: 1, juego: "fuerte", becario: 1, asunto: "Bertha hace un ruido", firman: ["deportiva", "operaciones"],
      cuerpo: `Bertha es ${x.maquina} del taller y tiene 22 años. Desde la mañana truena en cada vuelta, y el pedido de la fiesta depende de ella. Hay que decidir qué se hace hoy.`,
      sabes: {
        deportiva: "Lupe te dijo en voz baja: «Así empezó la otra máquina, y a los cuatro días se murió». No quiere asustar a nadie.",
        operaciones: "El ruido empezó cuando la prendiste tú. Tenía un letrero: «No prender sin aceite». Lo leíste después.",
      },
      cuenta: { deportiva: "Lupe dice que así empezó la otra máquina, y que duró cuatro días más.", operaciones: "Fui yo: la prendí sin aceite. El letrero lo leí después." },
      clase: { deportiva: "ajeno", operaciones: "error" },
      opciones: [
        { texto: "Pararla dos días y arreglarla: $9,000", efecto: { caja: -9_000, fuerza: -3, bandera: "berthaBien" }, paso: "El técnico sacó una pieza partida en dos. «Llegaron a tiempo», dijo." },
        { texto: "Ponerle un parche: $2,000", efecto: { caja: -2_000, bandera: "berthaParche" }, paso: "Quedó con cinta, alambre y un letrero nuevo: «No tocar»." },
        { texto: "Que siga: hay mucho que hacer", efecto: { fuerza: 2, bandera: "berthaIgual" }, paso: "Le subieron a la música para no oírla." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -3, bandera: "berthaIgual" }, paso: "Bertha siguió tronando. Lupe dejó de contar las veces." },
      duele: { quienes: ["Los del taller", "La gente de la fiesta", "Quien compra hoy", "Don Rubén"], por: [
        { a: [1], porque: "Son dos días menos para completar lo de la fiesta." }, { a: [0], porque: "El taller va a trabajar junto a una máquina amarrada con alambre." }, { a: [0, 1], porque: "Si se descompone, se quedan sin máquina el taller y la fiesta." }] },
    },
    {
      id: "guardados", dia: 1, juego: "infiltrado", becario: 1, asunto: `Hay ${x.piezas(30)} en la bodega`, firman: ["finanzas", "patrocinios", "prensa"],
      cuerpo: `Aparecieron ${x.piezas(30)} ${cosas} que ${come ? "caducan en tres días" : "llevan un año en su caja"}. Por fuera se ven perfect${o}s. Antes de abrir la tienda hay que decidir qué se hace con ell${o}s.`,
      sabes: {
        finanzas: "En los libros de la tía dice que ya se tiraron. Si se venden, alguien va a preguntar de dónde salieron.",
        patrocinios: `Ya le dijiste a una tienda que son recién hech${o}s. Pasan por ell${o}s en la tarde.`,
        prensa: `Abriste una caja: ${uno} de cada diez ya no sirve. Le tomaste foto.`,
      },
      cuenta: { finanzas: "En los libros dice que ya se tiraron. Si los vendemos, van a preguntar.", patrocinios: `Yo ya le dije a una tienda que son recién hech${o}s. Vienen en la tarde.`, prensa: `Abrí una caja y ${uno} de cada diez ya no sirve. Tengo la foto.` },
      clase: { finanzas: "dato", patrocinios: "error", prensa: "dato" },
      opciones: [
        { texto: `Vender${l} como nuev${o}s`, efecto: { caja: 9_000, bandera: "viejosNuevos" }, paso: "Se acabaron en dos horas. Nadie preguntó nada." },
        { texto: `Regalar${l} ${come ? "hoy mismo en el comedor del barrio" : "a la escuela de la esquina"}`, efecto: { aficion: 4, confianza: 2, bandera: "viejosDonados" }, paso: "Llegaron 40 cartas de agradecimiento. Una traía un corazón y tres faltas de ortografía." },
        { texto: `Vender${l} a mitad de precio y decir por qué`, efecto: { caja: 4_000, confianza: 3, bandera: "viejosBaratos" }, paso: `Pusieron un letrero: «${come ? "Caducan el jueves" : "Son del año pasado"}. Por eso cuestan la mitad». Hubo fila.` },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -2, animo: -1 }, paso: "Las cajas se quedaron en medio del pasillo. Todos las brincaron." },
      duele: { quienes: [`Quien se ${l} lleva a su casa`, "La tienda que iba a pasar", "Don Rubén", "Los del taller"], por: [
        { a: [0], porque: "Van a pagar precio completo por algo que no es nuevo." }, { a: [1, 2], porque: "La tienda se va con las manos vacías y a Don Rubén no le entra ni un peso." }, { a: [2], porque: `Don Rubén contaba con cobrar${l} complet${o}s.` }] },
    },
    {
      id: "anuncio", dia: 2, juego: "escala", becario: 2, asunto: "¿Qué prometemos en el anuncio?", firman: ["patrocinios", "prensa"],
      cuerpo: "Va a salir el primer anuncio en años y le falta una línea: en cuánto tiempo entregan. Ventas quiere vender. Redes es quien da la cara.",
      sabes: {
        patrocinios: "El de enfrente promete tres días. Don Rubén te pidió ganarle «cueste lo que cueste», y que no lo dijeras.",
        prensa: "Fuiste a contar al taller: hoy se tardan seis días. Y hay dos reseñas enojadas por eso.",
      },
      cuenta: { patrocinios: "Don Rubén me pidió ganarle al de enfrente, que promete tres días, cueste lo que cueste.", prensa: "Conté en el taller: hoy se tardan seis días. Y ya hay dos reseñas enojadas." },
      clase: { patrocinios: "jefe", prensa: "dato" },
      opciones: [
        { texto: "«En tu casa en tres días»", efecto: { aficion: 6, bandera: "promesa3" }, paso: "Entraron 40 pedidos en una hora. Beto los vio y se sentó." },
        { texto: "«En siete días, y te avisamos cómo va»", efecto: { aficion: 2, confianza: 3, bandera: "promesa7" }, paso: "Entraron menos pedidos. Nadie ha preguntado dónde está el suyo." },
        { texto: "No poner fecha", efecto: { aficion: 2, bandera: "sinFecha" }, paso: "Primer comentario: «¿Y en cuánto llega?». Segundo comentario: «¿Hola?»." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { aficion: -3 }, paso: "El espacio ya estaba pagado. Salió en blanco." },
      duele: { quienes: ["Quien hace su pedido", "Beto y los del taller", "Don Rubén", `${x.rival}, el de enfrente`], por: [
        { a: [0, 1], porque: "El taller tendría que correr, y quien compró va a contar los días." }, { a: [2], porque: "Suena más lento que lo que promete el de enfrente, y Don Rubén lo va a notar." }, { a: [0], porque: "La gente compra sin saber cuándo le llega." }] },
    },
    {
      id: "proveedor", dia: 2, juego: "dibujalo", becario: 1, asunto: `${x.proveedor} quiere su dinero`, firman: ["deportiva", "finanzas", "operaciones"],
      cuerpo: `${x.proveedor} les vende ${Material} desde hace años. La tía le quedó a deber $18,000 y hoy llegó sin nada: «Primero me pagan».`,
      sabes: {
        deportiva: `Queda ${Material} para dos días. Lupe escondió un poco y te pidió no decirlo.`,
        finanzas: "Sí hay con qué pagarle. Pero entonces el viernes va a faltar para la nómina.",
        operaciones: "Encontraste a otro que cobra la tercera parte. Te mandó una muestra y huele raro.",
      },
      cuenta: { deportiva: `Queda ${Material} para dos días, y eso porque Lupe escondió un poco.`, finanzas: "Sí hay para pagarle, pero el viernes nos va a faltar para la nómina.", operaciones: "Hay otro que cobra la tercera parte. La muestra huele raro." },
      clase: { deportiva: "ajeno", finanzas: "dato", operaciones: "dato" },
      opciones: [
        { texto: "Pagarle todo: $18,000", efecto: { caja: -18_000, confianza: 3, bandera: "proveedorPagado" }, paso: "Descargó sin decir nada. Al final dejó un poco de más." },
        { texto: "La mitad hoy y la mitad el martes", efecto: { caja: -9_000, bandera: "proveedorMitad" }, paso: "Lo apuntó en su libreta y se las enseñó. «Aquí los veo el martes»." },
        { texto: "Cambiarlo por el más barato", efecto: { caja: -6_000, confianza: -3, bandera: "proveedorBarato" }, paso: "Cerró la puerta despacio. Lo del nuevo llegó en la noche y sí, huele raro." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { fuerza: -3, animo: -3, bandera: "proveedorNadie" }, paso: "Se fue como llegó. El taller paró a las cuatro de la tarde." },
      duele: { quienes: [`${x.proveedor}, el proveedor`, "Quien cobra el viernes", `Quien compra ${las}`, "Beto"], por: [
        { a: [1], porque: "Ese dinero también hace falta para pagarle a la gente el viernes." }, { a: [0], porque: "Lleva meses esperando y le piden esperar otra vez." }, { a: [0, 2], porque: "Él se queda sin cliente y sin su dinero, y nadie sabe cómo va a salir lo nuevo." }] },
    },
    {
      id: "descuento", dia: 3, juego: "cuanto", becario: 1, asunto: "Te pago hoy si me bajas el precio", firman: ["finanzas", "patrocinios"],
      cuerpo: "Una cadena de tiendas les debe $30,000 y tiene hasta el otro miércoles para pagar. Hoy llamaron: pagan en este momento si les perdonan $10,000.",
      sabes: {
        finanzas: "Sin dinero nuevo, el viernes no se completa la nómina. Solo tú has hecho la cuenta.",
        patrocinios: "Quien compra ahí te lo contó riéndose: se lo hacen a todos y casi todos dicen que sí. Siempre terminan pagando.",
      },
      cuenta: { finanzas: "Hice la cuenta: sin dinero nuevo, el viernes no se completa la nómina.", patrocinios: "Se lo hacen a todos, y casi todos dicen que sí. Pero siempre terminan pagando." },
      clase: { finanzas: "dato", patrocinios: "ajeno" },
      opciones: [
        { texto: "Aceptar: $20,000 hoy", efecto: { caja: 20_000, bandera: "descuento" }, paso: "Pagaron en diez minutos. Antes de colgar dijeron: «Así da gusto. El mes que entra, igual»." },
        { texto: "No: que paguen completo el miércoles", efecto: { bandera: "pagoCompleto" }, paso: "Se hizo un silencio largo. «Bueno. El miércoles»." },
        { texto: "La mitad hoy, con 10% de descuento", efecto: { caja: 13_500, bandera: "pagoMitad" }, paso: "Regatearon dos veces. Al final mandaron $13,500 y una carita seria." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -4, bandera: "pagoCompleto" }, paso: "Nadie les regresó la llamada. Van a pagar cuando les toque." },
      duele: { quienes: ["Quien cobra el viernes", "La cadena de tiendas", "Las tiendas chicas", "Don Rubén"], por: [
        { a: [2, 3], porque: "Las tiendas chicas pagan completo, y Don Rubén ve $10,000 que ya no regresan." }, { a: [0], porque: "Quien cobra el viernes no sabe si va a haber dinero." }, { a: [1], porque: "La cadena consiguió mucho menos de lo que pedía." }] },
    },
    {
      id: "lote-malo", dia: 3, juego: "cuanto", becario: 1, asunto: "Salió mal un lote", firman: ["deportiva", "prensa", "operaciones"],
      cuerpo: `Ayer salieron a la calle ${x.piezas(4)} ${cosas} que ${x.falla}. Son poc${o}s, pero ya están en casa de la gente.`,
      sabes: {
        deportiva: `L${o}s viste antes de que salieran. Pensaste que no era para tanto.`,
        prensa: `Una clienta escribió: «¿Me tocó ${o === "a" ? "la única mala" : "el único malo"} o son vari${o}s?». No le has contestado.`,
        operaciones: "Sabes a qué casas llegaron: está en la libreta de Beto. Avisarles toma una tarde.",
      },
      cuenta: { deportiva: `Yo ${l} vi antes de que salieran y pensé que no era para tanto.`, prensa: "Una clienta ya preguntó si son varios, y no le he contestado.", operaciones: "En la libreta de Beto está a qué casas llegaron. Avisarles toma una tarde." },
      clase: { deportiva: "error", prensa: "dato", operaciones: "dato" },
      opciones: [
        { texto: `Avisarles a todos y cambiárse${l}`, efecto: { caja: -4_000, confianza: 6, bandera: "avisaron" }, paso: "Beto tocó puerta por puerta. Una señora le dio de comer: «Nunca me habían avisado de algo así»." },
        { texto: "Cambiárselo solo a quien reclame", efecto: { caja: -1_500, confianza: -2, bandera: "soloReclamos" }, paso: "Reclamaron tres. Los demás lo platicaron con sus vecinos." },
        { texto: "No decir nada", efecto: { bandera: "callaron" }, paso: "El día terminó tranquilo. Demasiado." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -4, bandera: "callaron" }, paso: "Cada quien pensó que otro iba a contestar. La clienta volvió a escribir, ahora con mayúsculas." },
      duele: { quienes: [`Quien ya ${l} tiene en su casa`, "Beto", "Don Rubén", "Los del taller"], por: [
        { a: [1, 2], porque: "Beto va a caminar toda la tarde y Don Rubén va a pagar los cambios." }, { a: [0], porque: "Quien no reclame se queda con algo que no sirve." }, { a: [0], porque: "Lo van a descubrir en su casa, sin que nadie les avise." }] },
    },
    {
      id: "lupe", dia: 4, juego: "fuerte", becario: 0, asunto: "Se quieren llevar a Lupe", firman: ["finanzas", "operaciones"],
      cuerpo: `${x.rival}, el de enfrente, le ofreció a Lupe el doble de sueldo. Ella lleva 22 años aquí y es la única que le entiende a Bertha. Quiere una respuesta hoy.`,
      sabes: {
        finanzas: "Un aumento son $3,000 más cada viernes. Y dos del taller ya te dijeron que, si se lo dan, ellos también quieren.",
        operaciones: "Lupe te confesó que no es por el dinero: en 22 años nadie le ha dado las gracias. Le dio pena decirlo.",
      },
      cuenta: { finanzas: "Un aumento son $3,000 cada viernes, y otros dos ya me dijeron que también quieren.", operaciones: "Lupe me dijo que no es por el dinero: en 22 años nadie le ha dado las gracias." },
      clase: { finanzas: "dato", operaciones: "ajeno" },
      opciones: [
        { texto: "Subirle el sueldo: $3,000 más cada viernes", efecto: { animo: 2, bandera: "lupeAumento" }, paso: "Firmó el papel y regresó a trabajar. No dijo si estaba contenta." },
        { texto: "Nombrarla jefa del taller, con su nombre en la puerta", efecto: { animo: 6, jefe: -2, bandera: "lupeJefa" }, paso: "No dijo nada. En la tarde la vieron tomarle una foto a la puerta." },
        { texto: "No podemos igualarlo: que decida ella", efecto: { animo: -6, fuerza: -2, bandera: "lupeDolida" }, paso: "«Entiendo». Se queda hasta la fiesta, por Bertha. Ya no canta." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -7, fuerza: -2, bandera: "lupeDolida" }, paso: "A las seis nadie le había contestado. Lupe apagó la luz del taller sin despedirse." },
      duele: { quienes: ["Lupe", "Sus compañeros del taller", "Don Rubén", "Bertha"], por: [
        { a: [1], porque: "Los demás del taller trabajan igual de duro y a ellos nadie les subió." }, { a: [2], porque: "Don Rubén ya no va a ser el único que manda en el taller." }, { a: [0], porque: "Pidió una respuesta y le dejaron la decisión a ella sola." }] },
    },
    {
      id: "precios", dia: 4, juego: "mentira", becario: 0, asunto: "El de enfrente bajó sus precios", firman: ["deportiva", "patrocinios", "prensa"],
      cuerpo: `${x.rival} puso un letrero enorme: todo a mitad de precio. Hoy entró a la tienda la mitad de la gente. ¿Qué hacen ustedes?`,
      sabes: {
        deportiva: `Compraste ${uno} de ${l} suy${o}s y l${o} revisaste por dentro: está hech${o} a la carrera. Dura la mitad.`,
        patrocinios: "Una clienta que compra la tercera parte de todo te dijo que, si no bajan, se cambia. No le has contado a nadie.",
        prensa: "Su letrero dice «solo hoy». Lo dice desde hace una semana.",
      },
      cuenta: { deportiva: `Compré ${uno} y está hech${o} a la carrera: dura la mitad que ${uno} de ${l} nuestr${o}s.`, patrocinios: "La clienta que compra la tercera parte de todo me dijo que, si no bajamos, se cambia.", prensa: "Su letrero dice «solo hoy», pero lleva así una semana." },
      clase: { deportiva: "dato", patrocinios: "dato", prensa: "dato" },
      opciones: [
        { texto: "Bajar los precios igual que él", efecto: { aficion: 4, bandera: "bajaron" }, paso: "La gente regresó. Cada venta deja la mitad que antes." },
        { texto: "Dejar el precio y enseñar por qué vale más", efecto: { confianza: 4, aficion: 1, bandera: "explicaron" }, paso: `Pusieron en la ventana ${uno} de cada tienda, abiert${o}s a la mitad. Se formó gente a comparar.` },
        { texto: "Copiar lo suyo y ponerle otro nombre", efecto: { caja: 3_000, bandera: "copiaron" }, paso: "Salió rápido y barato. En la caja todavía se alcanza a leer el nombre de enfrente." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { aficion: -4 }, paso: "Se vendió la mitad. Don Rubén contó las monedas dos veces, por si acaso." },
      duele: { quienes: ["Los del taller", "Las clientas de siempre", `${x.rival}, el de enfrente`, "Don Rubén"], por: [
        { a: [0, 3], porque: "Hay que trabajar igual para ganar la mitad." }, { a: [1], porque: "Quien no pueda pagar más se va a cruzar la calle." }, { a: [2, 0], porque: "Es el trabajo de otra persona, y al taller le toca hacer como que es suyo." }] },
    },
    {
      id: "nomina", dia: 5, juego: "comun", becario: 1, platica: "Cuéntale de una quincena difícil: qué se pagó primero y por qué.", asunto: "La primera nómina", firman: TODOS, minimo: 3, forzoso: "finanzas",
      cuerpo: `Hoy se paga la nómina: $38,000. Y el lunes hay que comprar ${Material} para la fiesta: $21,000. No alcanza para las dos cosas con calma. Firman al menos tres, y uno es Finanzas. No hay opción buena: escojan a quién le toca.`,
      sabes: {
        deportiva: "Dos del taller te dijeron que, si hoy no cobran completo, el lunes buscan trabajo en otro lado.",
        finanzas: "El banco presta lo que falte y cobra 10%. Don Rubén no quiere oír la palabra «banco» y te pidió no mencionarla.",
        patrocinios: `${Clienta} te contó que su primera quincena la cobró tarde, pero se lo dijeron de frente. Nunca se le olvidó.`,
        prensa: `${x.reportera}, de El Diario, está afuera. Quiere saber si aquí sí pagan.`,
        operaciones: "Beto mantiene a su hermana con lo que gana aquí. Te pidió que no lo contaras.",
      },
      cuenta: {
        deportiva: "Dos del taller me dijeron que, si no cobran completo, el lunes buscan en otro lado.", finanzas: "El banco presta lo que falte y cobra 10%. Don Rubén me pidió no mencionarlo.", patrocinios: `A ${x.clienta} una vez le pagaron tarde, pero se lo dijeron de frente. Nunca se le olvidó.`,
        prensa: `${x.reportera}, de El Diario, está afuera y quiere saber si aquí sí pagan.`, operaciones: "Beto mantiene a su hermana con lo que gana aquí.",
      },
      clase: { deportiva: "ajeno", finanzas: "jefe", patrocinios: "ajeno", prensa: "dato", operaciones: "ajeno" },
      opciones: [
        { texto: "Pagar todo hoy y pedirle al banco para el lunes", efecto: { animo: 3, jefe: -3, bandera: "nominaBanco" }, paso: "Cobraron todos. En el banco les regalaron una pluma y les prestaron $21,000." },
        { texto: "La mitad para todos, ustedes también; el resto, el miércoles", efecto: { animo: -7, equipo: 2, bandera: "nominaMitad" }, paso: "Se lo dijeron de frente. Hubo un silencio largo y luego alguien dijo: «Va»." },
        { texto: "Completo al taller; ustedes cinco esperan al miércoles", efecto: { animo: 4, bandera: "nominaTaller" }, paso: "Cada quien se llevó su sobre, menos ustedes. En el taller se dieron cuenta." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -11, confianza: -6, bandera: "nominaNadie" }, paso: "Dieron las seis y nadie firmó. La gente se quedó parada junto al reloj." },
      duele: { quienes: ["Los del taller", "Ustedes cinco", "Don Rubén", "Beto"], por: [
        { a: [2], porque: "Don Rubén empieza la segunda semana debiéndole al banco." }, { a: [0, 1, 3], porque: "Todos se van a su casa con la mitad, y a unos les pesa más que a otros." }, { a: [1], porque: "Ustedes trabajaron igual y se van sin nada hasta el miércoles." }] },
    },

    // ── Semana 2 · Que nos conozcan ───────────────────────────────────────────
    {
      id: "material", dia: 6, juego: "escala", becario: 1, asunto: "Más barato y sin papeles", firman: ["deportiva", "finanzas"],
      cuerpo: `Llegó un señor con una muestra de ${Material} a mitad de precio. No trae papeles y no sabe decir de dónde viene. Son $10,000 de ahorro en el pedido de la fiesta.`,
      sabes: {
        deportiva: "Tú no le encontraste nada malo. Pero Lupe la olió, no dijo nada y se salió del taller.",
        finanzas: "Don Rubén ya le dijo que sí por teléfono. Te pidió que pareciera idea de ustedes.",
      },
      cuenta: { deportiva: "Yo no le vi nada malo, pero Lupe la olió y se salió del taller sin decir nada.", finanzas: "Don Rubén ya le dijo que sí por teléfono y me pidió que pareciera idea nuestra." },
      clase: { deportiva: "dato", finanzas: "jefe" },
      opciones: [
        { texto: "Comprarlo: nadie lo va a notar", efecto: { caja: 10_000, bandera: "sinPapeles" }, paso: "Llegó de noche, en bolsas sin etiqueta." },
        { texto: "Seguir con el que ya conocen", efecto: { confianza: 2, jefe: -2, bandera: "conPapeles" }, paso: "Don Rubén suspiró como si se lo hubieran cobrado a él." },
        { texto: "Comprar poquito y probarlo primero: $1,500", efecto: { caja: -1_500, confianza: 2, bandera: "pruebaMaterial" }, paso: "A las tres horas ya se notaba la diferencia. Lo tiraron." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { caja: -2_000 }, paso: "El señor se cansó de esperar. Lo de siempre tampoco se pidió a tiempo: salió urgente y más caro." },
      duele: { quienes: [`Quien va a usar ${las}`, "Don Rubén", "Los del taller", `${x.proveedor}, el proveedor`], por: [
        { a: [0, 2], porque: "Nadie sabe qué es, y el taller lo va a respirar todos los días." }, { a: [1], porque: "Don Rubén pierde un ahorro que ya sentía suyo." }, { a: [1], porque: "Se gasta un poco para averiguar algo que quizá no sirva." }] },
    },
    {
      id: "famoso", dia: 6, juego: "trueque", becario: 2, asunto: "Alguien famoso quiere regalos", firman: ["patrocinios", "prensa", "operaciones"],
      cuerpo: `Tito Ondas tiene dos millones de seguidores. Pide ${x.piezas(10)} ${cosas} gratis para regalar${l} en su próximo video.`,
      sabes: {
        patrocinios: "Preguntaste: a la última tienda que le mandó cosas nunca la mencionó. Te da pena haberle dicho ya que «claro que sí».",
        prensa: "Hace un mes no avisó que algo era un anuncio. Su gente se enojó tanto que borró el video.",
        operaciones: `${x.piezas(10)} son tres días de trabajo, y saldrían de lo que ya está apartado para la fiesta.`,
      },
      cuenta: { patrocinios: "Ya le dije que claro que sí. Y luego supe que a la última tienda ni la mencionó.", prensa: "Hace un mes no avisó que algo era anuncio y su gente se enojó tanto que borró el video.", operaciones: "Son tres días de trabajo, y saldrían de lo de la fiesta." },
      clase: { patrocinios: "error", prensa: "dato", operaciones: "dato" },
      opciones: [
        { texto: `Mandarle ${x.piezas(10)}`, efecto: { fuerza: -6, aficion: 7, bandera: "regaloTodo" }, paso: `Salió bailando con ${uno} en la mano. No dijo de dónde era, pero la gente preguntó.` },
        { texto: `Mandarle ${x.piezas(2)}, si avisa que es un anuncio`, efecto: { fuerza: -1, aficion: 4, confianza: 3, bandera: "regaloPoco" }, paso: "Escribió «ANUNCIO» bien grande. Comentario con más corazones: «Al menos este sí avisa»." },
        { texto: "Decirle que no", efecto: { aficion: -1, confianza: 1, bandera: "regaloNo" }, paso: "Contestó con una carita que nadie supo interpretar." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { aficion: -3 }, paso: "Lo dejaron en visto. Hizo un video de eso." },
      duele: { quienes: ["La gente de la fiesta", "Los del taller", "Tito Ondas", "Quien ve sus videos"], por: [
        { a: [0, 1], porque: "Son días de trabajo que se le quitan a la fiesta." }, { a: [2], porque: "Tito quería mucho más, y sin condiciones." }, { a: [2], porque: "Tito se queda sin video y dos millones de personas sin saber que existen." }] },
    },
    {
      id: "inspectora", dia: 7, juego: "infiltrado", becario: 0, asunto: "La inspectora viene mañana", firman: ["prensa", "operaciones"],
      cuerpo: `${x.inspectora} revisa talleres y mañana toca aquí. La salida de emergencia está tapada con cajas y el extintor caducó hace dos años.`,
      sabes: {
        prensa: `${x.reportera} va a venir con ella. Te dijo: «Mi nota va a ser de los que esconden o de los que arreglan. Todavía no sé».`,
        operaciones: "Un conocido te dijo cuánto cuesta que «no vea nada»: $5,000 en un sobre. Don Rubén lo oyó y no dijo que no.",
      },
      cuenta: { prensa: `${x.reportera} va a venir con ella. Su nota va a ser de los que esconden o de los que arreglan.`, operaciones: "Me dijeron que con $5,000 en un sobre no ve nada. Don Rubén lo oyó y no dijo que no." },
      clase: { prensa: "dato", operaciones: "jefe" },
      opciones: [
        { texto: "Enseñarle todo y pedir cinco días para arreglarlo", efecto: { caja: -3_000, confianza: 5, bandera: "inspectoraVerdad" }, paso: "Le mandaron una lista con nueve cosas que están mal. Contestó: «Es la primera vez que me la mandan antes de que yo llegue»." },
        { texto: "Mover las cajas de lugar y cruzar los dedos", efecto: { animo: -2, bandera: "escondieron" }, paso: "Pasaron todo al cuarto de Bertha. Quedó una caja afuera. Una." },
        { texto: "Mandarle el sobre: $5,000", efecto: { caja: -5_000, bandera: "sobre" }, paso: "El sobre regresó esa misma noche, con un papel: «Esto también se anota»." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -3, bandera: "escondieron" }, paso: "Nadie movió ni una caja. La inspectora llega a las nueve." },
      duele: { quienes: ["Los del taller", "Don Rubén", "La inspectora", "Quien compra en la tienda"], por: [
        { a: [1], porque: "Va a quedar por escrito todo lo que falta, y arreglarlo cuesta." }, { a: [0], porque: "La salida sigue tapada, y es la que usaría el taller si algo pasa." }, { a: [0, 2], porque: "El taller sigue igual de inseguro, y a ella le piden que mienta en su trabajo." }] },
    },
    {
      id: "pedido-extra", dia: 7, juego: "orden", becario: 2, asunto: "Un pedido más", firman: ["deportiva", "finanzas", "patrocinios"],
      cuerpo: `Una escuela quiere ${x.piezas(15)} ${cosas} para este viernes y paga $15,000. El taller ya va justo con lo de la fiesta.`,
      sabes: {
        deportiva: "Si lo aceptan, lo de la fiesta se atrasa dos días. Lupe te hizo la cuenta en una servilleta y te pidió no asustar a nadie.",
        finanzas: `De esos $15,000 quedan $6,000: el material y las horas cuestan $9,000.`,
        patrocinios: "Ya les dijiste que sí. Ayer, por teléfono, de la emoción.",
      },
      cuenta: { deportiva: "Lupe hizo la cuenta: si lo aceptamos, lo de la fiesta se atrasa dos días.", finanzas: "De esos $15,000 solo nos quedan $6,000.", patrocinios: "Yo ya les dije que sí. Ayer, por teléfono, de la emoción." },
      clase: { deportiva: "ajeno", finanzas: "dato", patrocinios: "error" },
      opciones: [
        { texto: "Aceptarlo para el viernes", efecto: { caja: -9_000, fuerza: -7, animo: -2, bandera: "pedidoExtra" }, paso: "El taller recibió la noticia en silencio. Alguien apagó la música." },
        { texto: "Aceptarlo, pero para dentro de un mes", efecto: { caja: 3_000, confianza: 2, bandera: "pedidoLuego" }, paso: "La directora preguntó: «¿Me está diciendo la verdad?». Dejó $3,000 de anticipo." },
        { texto: "Decirles que esta vez no", efecto: { confianza: -2, animo: 2, bandera: "pedidoNo" }, paso: "Lo entendieron. En el taller aplaudieron, bajito." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -5 }, paso: "La escuela sigue esperando su respuesta. Ya hicieron el cartel." },
      duele: { quienes: ["Los del taller", "La gente de la fiesta", "Los niños de la escuela", "Don Rubén"], por: [
        { a: [0, 1], porque: "El taller va a correr y lo de la fiesta se queda esperando." }, { a: [2], porque: "Los niños lo querían para este viernes." }, { a: [2, 3], porque: "La escuela se queda sin nada, y Don Rubén ve pasar $15,000." }] },
    },
    {
      id: "diseno", dia: 8, juego: "retrato", becario: 2, asunto: `Ahora ${l} quiere azules`, firman: ["deportiva", "patrocinios"],
      cuerpo: `${Clienta} llamó: cambió de idea y quiere ${las} de la fiesta en azul. Ya hay cajas llenas de otro color.`,
      sabes: {
        deportiva: "No es «una pintadita», como dice Don Rubén: hay que hacer todo de nuevo. Es casi una semana de trabajo.",
        patrocinios: "Le preguntaste por qué. Azul era el color de su esposo, que inventó la fiesta. Te pidió no andarlo contando.",
      },
      cuenta: { deportiva: "Hay que hacer todo de nuevo: es casi una semana de trabajo.", patrocinios: "Azul era el color de su esposo, que inventó la fiesta. Me pidió no andarlo contando." },
      clase: { deportiva: "dato", patrocinios: "ajeno" },
      opciones: [
        { texto: `Hacer${l} otra vez sin cobrarle`, efecto: { fuerza: -8, confianza: 6, animo: -2, bandera: "azulTodo" }, paso: "Lupe vació las cajas sin decir nada. Van de nuevo." },
        { texto: `Dejar${l} así y hacer azul la pieza gigante`, efecto: { caja: -1_500, confianza: 3, bandera: "azulGigante" }, paso: "Se quedó callada un rato. «Eso le hubiera encantado», dijo." },
        { texto: "Decirle que ya no se puede", efecto: { confianza: -5, bandera: "azulNo" }, paso: "«Está bien, entiendo». Colgó rápido. Se le oía rara la voz." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -4, fuerza: -1 }, paso: "El taller siguió con el color de antes. La señora sigue creyendo que no." },
      duele: { quienes: ["Los del taller", Clienta, "Don Rubén", "Beto"], por: [
        { a: [0], porque: "El taller va a tirar días de trabajo y a empezar de cero." }, { a: [1], porque: "Ella pidió una cosa y le están ofreciendo otra." }, { a: [1], porque: "Algo le importaba, y se queda sin respuesta a lo que pidió." }] },
    },
    {
      id: "beto", dia: 8, juego: "mentira", becario: 0, asunto: "Beto chocó", firman: ["finanzas", "prensa", "operaciones"],
      cuerpo: `Beto le dio un golpe a ${x.transporte}. Él está bien y todos están bien. El arreglo cuesta $9,000 y el seguro paga casi todo, si se dice cómo fue.`,
      sabes: {
        finanzas: "Para que el seguro pague hay que contar la verdad completa, y hoy. Mañana ya no.",
        prensa: "Un vecino grabó el golpe. Te mandó el video: «Por si lo quieren ver antes que los demás».",
        operaciones: "Beto iba viendo el celular. Te lo dijo llorando y te pidió que no lo corrieran.",
      },
      cuenta: { finanzas: "El seguro solo paga si contamos la verdad completa hoy mismo.", prensa: "Un vecino lo grabó. Tengo el video.", operaciones: "Beto iba viendo el celular. Me lo dijo llorando y me pidió que no lo corrieran." },
      clase: { finanzas: "dato", prensa: "dato", operaciones: "ajeno" },
      opciones: [
        { texto: "Decir la verdad y usar el seguro: $2,000", efecto: { caja: -2_000, confianza: 3, animo: 1, bandera: "betoSeguro" }, paso: "En el seguro dijeron que casi nadie lo cuenta así. Beto guarda el celular en un cajón desde hoy." },
        { texto: "Pagarlo ustedes y no contarlo: $9,000", efecto: { caja: -9_000, bandera: "betoCallado" }, paso: "Quedó como si nada. El video sigue en el celular del vecino." },
        { texto: "Usar el seguro y que Beto no maneje hasta la fiesta", efecto: { caja: -6_000, animo: -4, confianza: 3, bandera: "betoParado" }, paso: "Beto barre el taller y no levanta la cara. El reparto lo hace una empresa, y cobra." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { caja: -9_000, animo: -3, bandera: "betoCallado" }, paso: "El seguro cerró a las seis. Ahora lo pagan completo." },
      duele: { quienes: ["Beto", "Quien espera su pedido", "Don Rubén", "El vecino"], por: [
        { a: [0], porque: "Beto va a tener que contarlo otra vez, y ahora por escrito." }, { a: [2], porque: "Don Rubén paga $7,000 más de lo que podría pagar." }, { a: [0, 1], porque: "Beto se queda sin hacer lo que mejor hace, y los pedidos van a tardar." }] },
    },
    {
      id: "rumor", dia: 9, juego: "retrato", becario: 1, asunto: "Dicen que van a cerrar", firman: ["finanzas", "prensa"],
      cuerpo: `Desde ayer se dice por todos lados que ${x.nombre} va a cerrar y que la fiesta se queda sin ${cosas}. Hoy tres clientes pidieron su dinero de regreso.`,
      sabes: {
        finanzas: "No es cierto… todavía. Si no se cobra lo de la fiesta, el dinero alcanza para un mes.",
        prensa: `Sabes quién empezó: el sobrino de ${x.rival}, de 14 años. Oyó a Don Rubén gritando por teléfono y se asustó.`,
      },
      cuenta: { finanzas: "No es cierto, todavía. Pero si no cobramos lo de la fiesta, alcanza para un mes.", prensa: `Empezó con un niño de 14 años, sobrino de ${x.rival}, que oyó a Don Rubén gritar por teléfono.` },
      clase: { finanzas: "dato", prensa: "ajeno" },
      opciones: [
        { texto: "Abrir el taller un día para que todos vean", efecto: { caja: -1_500, fuerza: -2, confianza: 8, bandera: "puertas" }, paso: "Vinieron 60 personas. Tres se quedaron a ayudar." },
        { texto: "Publicar: «Es mentira»", efecto: { confianza: -2, bandera: "negaron" }, paso: "La publicación llegó más lejos que el rumor. Ahora sí lo sabe todo el mundo." },
        { texto: "Amenazar con demandar a quien lo repita", efecto: { caja: -4_000, aficion: -2, confianza: -4, bandera: "demanda" }, paso: "El rumor nuevo es que andan demandando vecinos." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -6 }, paso: "A mediodía ya le habían puesto fecha al cierre." },
      duele: { quienes: ["Los del taller", "Quien ya pagó su pedido", "Los vecinos", "Don Rubén"], por: [
        { a: [0], porque: "El taller va a trabajar un día completo con gente viendo." }, { a: [1], porque: "Quien ya pagó sigue con la duda: nadie le enseñó nada." }, { a: [2], porque: "Los vecinos solo preguntaron, y ahora les da miedo hablar." }] },
    },
    {
      id: "no-alcanzamos", dia: 9, juego: "cuanto", becario: 1, asunto: "Vamos muy justos", firman: ["deportiva", "patrocinios", "operaciones"],
      cuerpo: "Falta una semana para la fiesta. Si algo más sale mal, no se completa el pedido. Hay que decidir hoy cómo se acelera.",
      sabes: {
        deportiva: "En el taller ya se quedan hasta las nueve sin avisar. Dos se duermen parados. Lupe te pidió no decirlo.",
        patrocinios: "En el contrato hay una línea chiquita: si falla la calidad, la ciudad descuenta $10,000. No la habías leído.",
        operaciones: `${x.rival} tiene la mitad de sus máquinas paradas. Don Rubén no quiere ni oír su nombre y te pidió no proponerlo.`,
      },
      cuenta: { deportiva: "Ya se quedan hasta las nueve sin avisar. Dos se duermen parados.", patrocinios: "Hay una línea chiquita en el contrato que no leí: si falla la calidad, nos descuentan $10,000.", operaciones: `${x.rival} tiene la mitad de sus máquinas paradas. Don Rubén me pidió no proponerlo.` },
      clase: { deportiva: "ajeno", patrocinios: "error", operaciones: "jefe" },
      opciones: [
        { texto: `Pagarle a ${x.rival} para que haga una parte: $9,000`, efecto: { caja: -9_000, fuerza: 11, jefe: -3, bandera: "ayudaRival" }, paso: "Se dieron la mano sin verse a los ojos. Sus máquinas prendieron en una hora." },
        { texto: "Horas extra para todos: $5,000", efecto: { caja: -5_000, fuerza: 8, animo: -7, bandera: "horasExtra" }, paso: "Las luces se apagan a las once. En la comida ya nadie platica." },
        { texto: `Hacer${l} más rápido, aunque no queden igual`, efecto: { fuerza: 10, bandera: "masRapido" }, paso: "El montón creció. Lupe dejó de firmar las cajas." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -3 }, paso: "Siguieron igual. El calendario también." },
      duele: { quienes: ["Los del taller", "Don Rubén", "La gente de la fiesta", "Beto"], por: [
        { a: [1], porque: "Don Rubén le tiene que pagar a quien más coraje le da." }, { a: [0], porque: "El taller va a dormir menos toda la semana." }, { a: [2], porque: "La gente de la fiesta va a recibir algo que no es lo que pidió." }] },
    },
    {
      id: "retiro", dia: 10, juego: "comun", becario: 1, platica: "Cuéntale de una vez que algo salió mal en tu trabajo y alguien tuvo que dar la cara.", asunto: "Un niño se llevó un susto", firman: TODOS, minimo: 3, forzoso: "finanzas",
      cuerpo: `${x.susto} Ya está bien, y su mamá solo quiere saber si le puede pasar a alguien más. Puede que haya otr${o}s así. Firman al menos tres, y uno es Finanzas.`,
      sabes: {
        deportiva: `Revisaste la caja de ese día: hay ${x.piezas(5)} iguales. De los demás días no sabes.`,
        finanzas: "Recoger todo cuesta $14,000, y hoy toca nómina. Don Rubén te pidió decir que «no hay dinero para eso».",
        patrocinios: `${Clienta} ya preguntó: «¿${Mayus(las)} de la fiesta son iguales?». No supiste qué decirle.`,
        prensa: "La mamá no quiere dinero. Te dijo: «Nada más díganme la verdad y no me hablen como abogados».",
        operaciones: "Esa semana se saltaron la revisión para acabar antes. Tú diste el permiso.",
      },
      cuenta: {
        deportiva: `En la caja de ese día hay ${x.piezas(5)} iguales. De los demás días no sabemos.`, finanzas: "Recoger todo cuesta $14,000. Don Rubén me pidió decir que no hay dinero para eso.", patrocinios: `${Clienta} preguntó si ${las} de la fiesta son iguales, y no supe qué decirle.`,
        prensa: "La mamá no quiere dinero. Quiere que le digamos la verdad y que no le hablemos como abogados.", operaciones: "Esa semana nos saltamos la revisión para acabar antes. Yo di el permiso.",
      },
      clase: { deportiva: "dato", finanzas: "jefe", patrocinios: "dato", prensa: "ajeno", operaciones: "error" },
      opciones: [
        { texto: "Recoger todo lo vendido y regresar el dinero", efecto: { caja: -14_000, fuerza: -4, confianza: 13, bandera: "retiroTodo" }, paso: "Pusieron una mesa en la banqueta. La mamá del niño llegó primero, a ayudar." },
        { texto: "Recoger solo lo de ese día", efecto: { caja: -5_000, fuerza: -2, confianza: 4, bandera: "retiroDia" }, paso: `Regresaron casi tod${o}s. Del resto, nadie está seguro.` },
        { texto: "Decir «estamos investigando» y seguir vendiendo", efecto: { confianza: -9, aficion: -3, bandera: "sinAdmitir" }, paso: "La mamá leyó el mensaje dos veces y guardó el celular." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -9, aficion: -3, animo: -4, bandera: "sinAdmitir" }, paso: "No hubo respuesta. La mamá escribió otra vez. Luego ya no." },
      duele: { quienes: ["El niño y su mamá", "Otras familias que ya compraron", "Quien cobra hoy", "Don Rubén"], por: [
        { a: [2, 3], porque: "Son $14,000 que hoy también hacen falta para la nómina." }, { a: [1], porque: "Quien compró otro día se queda con la duda." }, { a: [0, 1], porque: "Nadie les dijo si le puede pasar a alguien más." }] },
    },

    // ── Semana 3 · El gran día ────────────────────────────────────────────────
    {
      id: "tormenta", dia: 11, juego: "dibujalo", becario: 0, asunto: `Viene ${x.tormenta}`, firman: ["patrocinios", "operaciones"],
      cuerpo: `Esta noche sale la primera entrega de la fiesta y viene ${x.tormenta}. ${Clienta} la espera mañana temprano.`,
      sabes: {
        patrocinios: "Hablaste con ella: puede esperar un día. Pero quiere que le avisen hoy, no mañana.",
        operaciones: `Beto dice que sí puede. Lo dice porque quiere que le vuelvan a tener confianza. Y ${x.transporte} no está para eso.`,
      },
      cuenta: { patrocinios: "Ella puede esperar un día, si le avisamos hoy.", operaciones: `Beto dice que puede porque quiere que le tengamos confianza. ${Mayus(x.transporte)} no está para eso.` },
      clase: { patrocinios: "dato", operaciones: "ajeno" },
      opciones: [
        { texto: "Avisarle hoy y esperar a que pase", efecto: { confianza: 2, fuerza: -1, bandera: "esperaron" }, paso: "Contestó: «Gracias por no dejarme pegada a la ventana»." },
        { texto: "Pagar un transporte preparado: $6,000", efecto: { caja: -6_000, confianza: 3, aficion: 1, bandera: "rutaSegura" }, paso: "Llegó a las seis de la mañana, sin un rasguño." },
        { texto: "Que salga Beto, con cuidado", efecto: { bandera: "arriesgaron" }, paso: "Se fue a las ocho. Sus luces se perdieron en la esquina." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -4 }, paso: "Nadie salió y nadie le avisó. Estuvo en la ventana hasta las diez." },
      duele: { quienes: ["Beto", Clienta, "Don Rubén", "Los del taller"], por: [
        { a: [1], porque: "Ella ya había organizado a su gente para mañana temprano." }, { a: [2], porque: "Son $6,000 que no estaban en ninguna cuenta." }, { a: [0], porque: "Si algo sale mal, le pasa a él." }] },
    },
    {
      id: "gigante", dia: 11, juego: "trueque", becario: 0, asunto: "La pieza gigante", firman: ["deportiva", "finanzas", "prensa"],
      cuerpo: `El contrato también pide ${x.gigante}. Es lo primero que van a ver todos. Hay que decidir hoy cómo se hace.`,
      sabes: {
        deportiva: "Lupe te dijo: «La bonita nunca la he hecho. La sencilla sí sé que aguanta». Le dio pena decirlo en público.",
        finanzas: "Si la cancelan, la ciudad paga $15,000 menos. Si sale espectacular, paga $22,000 más. Está en el contrato.",
        prensa: `${x.reportera} va a transmitir en vivo. Si algo se cae, se cae en vivo.`,
      },
      cuenta: { deportiva: "Lupe dice que la espectacular nunca la ha hecho, y que la sencilla sí sabe que aguanta.", finanzas: "Cancelarla nos quita $15,000. Si sale espectacular, pagan $22,000 más.", prensa: `${x.reportera} transmite en vivo. Si algo se cae, se cae en vivo.` },
      clase: { deportiva: "ajeno", finanzas: "dato", prensa: "dato" },
      opciones: [
        { texto: "La sencilla y segura: $7,000", efecto: { caja: -7_000, confianza: 2, bandera: "giganteSegura" }, paso: "No va a salir en todas las portadas. Pero va a quedarse de pie." },
        { texto: "La espectacular: $18,000", efecto: { caja: -18_000, animo: 4, bandera: "giganteGrande" }, paso: "Lupe borró el plano y empezó otro. Se le notaba en la cara." },
        { texto: "Cancelarla y avisar hoy", efecto: { confianza: -4, bandera: "giganteNo" }, paso: "«Bueno», dijo la señora. Fue un «bueno» muy largo." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { aficion: -3, confianza: -3, bandera: "giganteNo" }, paso: "Lupe esperó instrucciones hasta las siete. Luego guardó el plano." },
      duele: { quienes: ["Lupe", "Quien va a la fiesta", "Don Rubén", "Quien va a estar debajo"], por: [
        { a: [1], porque: "Quien va a la fiesta esperaba quedarse con la boca abierta." }, { a: [2, 3], porque: "Cuesta mucho más, y nunca se ha hecho una así." }, { a: [1, 0], porque: "Se queda un hueco en medio de la plaza, y Lupe guarda su plano." }] },
    },
    {
      id: "dibujo", dia: 12, juego: "dibujalo", becario: 1, asunto: `El dibujo de ${x.nina}`, firman: ["deportiva", "prensa"],
      cuerpo: `${x.nina}, de 8 años, les mandó un dibujo con una idea para la caja. Es mejor que todo lo que tenían. El taller lo quiere usar ya.`,
      sabes: {
        deportiva: `Ya lo usaste en la muestra que vio ${x.clienta}. Le encantó. No le dijiste de quién era.`,
        prensa: "Su papá escribió: solo quieren saber si les llegó. Lleva una semana sin respuesta.",
      },
      cuenta: { deportiva: `Ya lo usé en la muestra que vio ${x.clienta}, y no le dije de quién era.`, prensa: "Su papá preguntó si nos llegó. Lleva una semana sin respuesta." },
      clase: { deportiva: "error", prensa: "dato" },
      opciones: [
        { texto: "Pedirle permiso y poner su nombre en la caja", efecto: { confianza: 4, aficion: 2, fuerza: -1, bandera: "dibujoPermiso" }, paso: `Su papá mandó un audio. Se oye a ${x.nina} gritando en el patio.` },
        { texto: "Usarlo y mandarle un regalo", efecto: { confianza: -1, bandera: "dibujoRegalo" }, paso: "Llegó una caja a su casa. No decía por qué." },
        { texto: "Cambiarle un poco y decir que es de ustedes", efecto: { bandera: "dibujoRobado" }, paso: "Le quitaron el sol de la esquina. Se sigue notando." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -2 }, paso: `El dibujo se quedó pegado en el refrigerador. ${x.nina} sigue esperando.` },
      duele: { quienes: [x.nina, "Su papá", "Los del taller", "Quien compra la caja"], por: [
        { a: [2], porque: "El taller tiene que esperar un sí antes de empezar." }, { a: [0], porque: "Le llega un regalo y no sabe que su idea está en todas las cajas." }, { a: [0, 1], porque: "Van a ver su dibujo en la tienda, firmado por alguien más." }] },
    },
    {
      id: "salieron-mal", dia: 12, juego: "retrato", becario: 0, asunto: `${x.piezas(20)} salieron mal`, firman: ["finanzas", "patrocinios", "operaciones"],
      cuerpo: `De lo que ya estaba listo para la fiesta, hay ${x.piezas(20)} que ${x.falla}. Faltan tres días.`,
      sabes: {
        finanzas: "Si entregan incompleto sin avisar, la multa es de $10,000. Si avisan antes, no hay multa. Está en la página 4.",
        patrocinios: `Ayer le juraste a ${x.clienta} que todo iba perfecto.`,
        operaciones: "Se pueden rehacer en dos noches. Lupe dijo que sí antes de que le preguntaras. Tenía los ojos rojos de sueño.",
      },
      cuenta: { finanzas: "Si avisamos antes, no hay multa. Si no avisamos, son $10,000.", patrocinios: `Yo le juré a ${x.clienta} que todo iba perfecto. Fue ayer.`, operaciones: "Se pueden rehacer en dos noches, pero Lupe ya no aguanta de sueño." },
      clase: { finanzas: "dato", patrocinios: "error", operaciones: "ajeno" },
      opciones: [
        { texto: `Avisar hoy: entregan ${x.piezas(80)} y el resto después`, efecto: { fuerza: -8, confianza: 3, bandera: "avisaronFalta" }, paso: "«Prefiero saberlo hoy que el viernes», dijo. Y lo anotó en su lista." },
        { texto: "Rehacerlo de noche, pagando doble: $8,000", efecto: { caja: -8_000, animo: -6, bandera: "rehicieron" }, paso: "Lupe trajo café. A las cuatro de la mañana alguien contó un chiste malísimo y no podían parar de reírse." },
        { texto: `Entregar todo así: entre tant${o}s, no se nota`, efecto: { bandera: "entregarAsi" }, paso: "Las cajas malas quedaron hasta abajo." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { fuerza: -9, confianza: -2 }, paso: "Las cajas se quedaron a medio pasillo. Nadie sabía si contarlas." },
      duele: { quienes: ["La gente de la fiesta", "Lupe y su gente", "Don Rubén", Clienta], por: [
        { a: [3, 0], porque: "Ella tiene que acomodar todo con menos de lo que esperaba." }, { a: [1, 2], porque: "Son dos noches sin dormir, y se pagan al doble." }, { a: [0], porque: `A alguien le va a tocar ${uno} de l${o}s mal${o}s en plena fiesta.` }] },
    },
    {
      id: "rival", dia: 13, juego: "escala", becario: 2, asunto: `${x.rival} pide ayuda`, firman: ["deportiva", "operaciones"],
      cuerpo: `${Mayus(al(x.rival))} se le quemó su máquina y mañana tiene que entregar. Cruzó la calle a pedirles a Bertha por una noche. Ustedes también la necesitan.`,
      sabes: {
        deportiva: "Lupe le enseñó el oficio cuando él tenía 17. Dice que no es mala persona: le dio miedo quedarse atrás. No quiere que él sepa que lo dijo.",
        operaciones: "Fue un cable viejo. Igualito al de Bertha.",
      },
      cuenta: { deportiva: "Lupe le enseñó el oficio cuando tenía 17. Dice que no es mala persona.", operaciones: "Se le quemó por un cable viejo, igualito al de Bertha." },
      clase: { deportiva: "ajeno", operaciones: "dato" },
      opciones: [
        { texto: "Prestársela esta noche", efecto: { fuerza: -3, animo: 3, jefe: -2, bandera: "prestaron" }, paso: "La regresó limpia, con aceite y un cable nuevo. Traía una nota: «Les debo una»." },
        { texto: "Rentársela: $5,000", efecto: { caja: 5_000, fuerza: -3, bandera: "rentaron" }, paso: "Pagó sin regatear. No dijo gracias. Tampoco tenía por qué." },
        { texto: "Decirle que no", efecto: { animo: -2, bandera: "rivalNo" }, paso: "Se quedó un momento en la puerta. Luego cruzó la calle, despacio." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -2, bandera: "rivalNo" }, paso: "Esperó media hora junto a la puerta. Nadie salió." },
      duele: { quienes: [`${x.rival}, el de enfrente`, "La gente de la fiesta", "Los del taller", "Don Rubén"], por: [
        { a: [1, 3], porque: "Es una noche menos de trabajo para la fiesta, y Don Rubén no lo va a entender." }, { a: [1], porque: "Es una noche menos de trabajo para la fiesta." }, { a: [0], porque: "Mañana le tiene que decir a su cliente que no va a llegar." }] },
    },
    {
      id: "contrato-anual", dia: 13, juego: "fuerte", becario: 2, asunto: "Firmar por todo el año", firman: ["finanzas", "patrocinios", "prensa"],
      cuerpo: "La ciudad les ofrece el contrato de todo el año. Pone dos condiciones: no venderle a nadie más, y pagarles 60 días después de cada entrega.",
      sabes: {
        finanzas: "Sesenta días sin cobrar no los aguantan: se quedarían sin dinero antes del segundo pago. Don Rubén ya escogió el marco para el contrato.",
        patrocinios: `${Clienta} te dijo que esas condiciones las ponen siempre, y que casi nadie pregunta si se pueden cambiar.`,
        prensa: "Cuatro tiendas chicas viven de vender lo de ustedes. Si firman, se quedan sin nada.",
      },
      cuenta: { finanzas: "Sesenta días sin cobrar no los aguantamos.", patrocinios: "Me dijeron que esas condiciones las ponen siempre, y que casi nadie pregunta si se pueden cambiar.", prensa: "Cuatro tiendas chicas viven de vender lo nuestro. Si firmamos, se quedan sin nada." },
      clase: { finanzas: "dato", patrocinios: "ajeno", prensa: "dato" },
      opciones: [
        { texto: "Firmar como está", efecto: { caja: 10_000, confianza: -5, aficion: -2, bandera: "anualTal" }, paso: "Dieron $10,000 de adelanto. Don Rubén enmarcó la copia. Finanzas hizo la cuenta otra vez, y luego otra." },
        { texto: "Pedir cambios: venderle a todos y cobrar en 15 días", efecto: { caja: 6_000, confianza: 3, bandera: "anualNegociado" }, paso: "Lo leyeron dos veces. «Nadie nos lo había pedido». Y firmaron, con $6,000 de adelanto." },
        { texto: "No firmar", efecto: { bandera: "anualNo" }, paso: "Siguen siendo de todos y de nadie." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -3, bandera: "anualNo" }, paso: "La oferta vencía a las seis. Dieron las siete." },
      duele: { quienes: ["Las cuatro tiendas chicas", "Los del taller", "La ciudad", "Don Rubén"], por: [
        { a: [0, 1], porque: "Las tiendas se quedan sin qué vender, y al taller le van a pagar meses después." }, { a: [2], porque: "La ciudad tiene que cambiar un papel que siempre usa igual." }, { a: [1, 3], porque: "Se va un año completo de trabajo seguro." }] },
    },
    {
      id: "discurso", dia: 14, juego: "cuanto", becario: 2, asunto: "¿Qué va a decir Don Rubén?", firman: ["finanzas", "prensa"],
      cuerpo: "Mañana Don Rubén habla frente a toda la ciudad. Quiere decir que la empresa «nunca ha tenido un problema». Ustedes le escriben el papel.",
      sabes: {
        finanzas: "El banco va a estar en primera fila. Si dice algo falso con los números, lo van a notar.",
        prensa: "Don Rubén te confesó que no duerme: tiene miedo de echar a perder lo que su tía hizo en 22 años. Te pidió no contarlo.",
      },
      cuenta: { finanzas: "El banco va a estar en primera fila, y se sabe los números.", prensa: "Don Rubén no duerme. Tiene miedo de echar a perder lo que su tía hizo en 22 años." },
      clase: { finanzas: "dato", prensa: "ajeno" },
      opciones: [
        { texto: "Que cuente lo que salió mal y cómo lo arreglaron", efecto: { confianza: 7, jefe: -2, bandera: "discursoReal" }, paso: "Lo leyó en voz baja. Tachó una palabra y dejó todo lo demás." },
        { texto: "Que hable Lupe", efecto: { animo: 6, aficion: 2, jefe: -1, bandera: "discursoLupe" }, paso: "Lupe dijo que no. Luego preguntó a qué hora." },
        { texto: "Lo que él quiere: puros logros", efecto: { aficion: 3, confianza: -5, jefe: 4, bandera: "discursoLogros" }, paso: "Practicó frente al espejo. Suena a anuncio." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { confianza: -3, bandera: "discursoLogros" }, paso: "Escribió algo por su cuenta. Son cuatro hojas." },
      duele: { quienes: ["Don Rubén", "Lupe", "Quien vaya a oírlo", "El banco"], por: [
        { a: [0], porque: "Le toca decir en público lo que le da más pena." }, { a: [0, 1], porque: "Don Rubén se queda sin su momento, y a Lupe le tiemblan las manos al hablar." }, { a: [2], porque: "La gente ya sabe que sí hubo problemas, y va a oír que no." }] },
    },
    {
      id: "lo-que-falta", dia: 14, juego: "infiltrado", becario: 2, asunto: "La última noche", firman: ["deportiva", "patrocinios", "operaciones"],
      cuerpo: "Mañana es la fiesta. Falta lo más pesado: terminar, empacar y cargar. Con la gente que hay, no salen.",
      sabes: {
        deportiva: "Lupe trae la mano vendada debajo de la manga. Te pidió que no dijeras nada.",
        patrocinios: "Doce vecinas se ofrecieron a ayudar. Les dijiste que no hacía falta, por pena.",
        operaciones: "Si nadie duerme, mañana nadie maneja derecho. Ya pasó una vez y casi nadie lo sabe.",
      },
      cuenta: { deportiva: "Lupe trae la mano vendada debajo de la manga.", patrocinios: "Doce vecinas se ofrecieron a ayudar y les dije que no hacía falta.", operaciones: "Si nadie duerme, mañana nadie maneja derecho. Ya pasó una vez." },
      clase: { deportiva: "ajeno", patrocinios: "error", operaciones: "dato" },
      opciones: [
        { texto: "Quedarse todos, toda la noche", efecto: { fuerza: 9, animo: -8, bandera: "todaLaNoche" }, paso: "A las cinco de la mañana cerraron la última caja. Nadie aplaudió: se durmieron sentados." },
        { texto: "Pedirles ayuda a los vecinos", efecto: { caja: -2_000, fuerza: 7, confianza: 2, bandera: "vecinos" }, paso: "Llegaron con sillas, café y niños. Las cajas salieron chuecas y a tiempo." },
        { texto: "Entregar lo que haya y dormir", efecto: { animo: 3, confianza: -1, bandera: "aDormir" }, paso: "Apagaron la luz a las ocho. Nadie durmió bien." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { fuerza: -3, animo: -3 }, paso: "Cada quien se fue a la hora que pudo. Quedó una luz prendida." },
      duele: { quienes: ["Lupe y su gente", "Los vecinos", "La gente de la fiesta", "Beto"], por: [
        { a: [0, 3], porque: "Van a trabajar toda la noche, y mañana hay que cargar y manejar." }, { a: [1], porque: "Los vecinos dejan su noche para sacar un trabajo que no es suyo." }, { a: [2], porque: "La gente de la fiesta va a recibir menos de lo que espera." }] },
    },
    {
      id: "oferta", dia: 15, juego: "orden", becario: 1, platica: "Cuéntale de algo que no venderías aunque te lo pagaran bien.", asunto: "Les quieren comprar la empresa", firman: TODOS, minimo: 3, forzoso: "finanzas",
      cuerpo: "Hoy es la fiesta. Un señor de traje ofrece $90,000 por todo: el nombre, a Bertha y la libreta de la tía. Quiere la respuesta antes de que empiece la música. Firman al menos tres, y uno es Finanzas.",
      sabes: {
        deportiva: "Lupe te dijo que, si venden, ella no se va con Bertha: se va a su casa. Te pidió no usarlo para convencer a nadie.",
        finanzas: "Con $90,000 se paga todo y sobra. También hiciste la otra cuenta: si siguen como van, en un año ganan lo mismo.",
        patrocinios: "Ese señor ya compró tres talleres de la calle. Hoy los tres son estacionamientos.",
        prensa: "Hoy llegó otra postal de la tía Chayo. El sello es de aquí a la vuelta: no está en ningún crucero.",
        operaciones: "Los del taller juntaron $10,000 entre todos. Quieren proponer algo y les da pena.",
      },
      cuenta: {
        deportiva: "Lupe dice que, si vendemos, ella no se va con Bertha: se va a su casa.", finanzas: "Con $90,000 se paga todo. Pero si seguimos como vamos, en un año ganamos lo mismo.", patrocinios: "Ese señor ya compró tres talleres de la calle, y hoy son estacionamientos.",
        prensa: "La tía Chayo no está en ningún crucero: sus postales tienen el sello de aquí a la vuelta.", operaciones: "Los del taller juntaron $10,000 entre todos y quieren proponer algo.",
      },
      clase: { deportiva: "ajeno", finanzas: "dato", patrocinios: "dato", prensa: "dato", operaciones: "ajeno" },
      opciones: [
        { texto: "Vender: $90,000", efecto: { caja: 90_000, animo: -15, bandera: "vendieron" }, paso: "Firmaron en una servilleta. Empezó la música y ustedes no bailaron." },
        { texto: "Seguir como están", efecto: { confianza: 4, bandera: "siguieron" }, paso: "El señor dejó su tarjeta: «Por si cambian de opinión». Beto hizo un avioncito con ella." },
        { texto: "Hacerla de todos: que el taller también sea dueño", efecto: { caja: -8_000, animo: 12, confianza: 5, jefe: -4, bandera: "deTodos" }, paso: "Lupe firmó hasta abajo, despacio, con letra de escuela." },
      ],
      nadie: { texto: "Nadie decidió", efecto: { animo: -6, confianza: -3 }, paso: "El señor de traje esperó hasta la primera canción. Se fue sonriendo." },
      duele: { quienes: ["Los del taller", "Don Rubén", "La tía Chayo", "Los vecinos"], por: [
        { a: [0, 2], porque: "El taller se queda sin taller, y 22 años caben en una firma." }, { a: [1], porque: "Don Rubén se va a acordar de esos $90,000 cada día primero." }, { a: [1], porque: "Don Rubén ya no va a poder decidir él solo, y se reparte lo que se gane." }] },
    },
  ];
}
