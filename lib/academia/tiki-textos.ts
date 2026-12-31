/**
 * Academia · los videos de Tiki Taka, escritos a mano. Los de la historia los suben los de afuera y cambian con lo que decidió el equipo;
 * otros dicen qué está de moda hoy, y los demás son de gatos, vecinos y gente que promete demasiado. Todas las cuentas son inventadas.
 * Reglas al escribir: nadie de verdad, nada que revele un secreto de un puesto, y una decisión solo se cuenta desde el día siguiente.
 */
import { dado, elige, revuelve } from "./azar";
import { Mayus, type Mundo } from "./empresa-mundo";
import { LISTA_PUESTOS } from "./futbol";
import { LISTA_QUES, type Como, type Mueve, type Que, type Red, type Video } from "./tiki";

/** La tía siempre graba con sus palmeras atrás. */
const v = (de: string, dice: string, texto: string, dibujo: string, mueve: Mueve, c1: string, c2: string): Video => ({ de, dice, texto, dibujo, mueve, ...(dibujo === CHAYO ? { atras: "palmera" } : {}), coments: [c1, c2] });
/** «la señora Ingrid» → la.senora.ingrid */
export const cuentaDe = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, ".").slice(0, 22).replace(/^\.+|\.+$/g, "") || "la.empresa";
const RUBEN = "don.ruben.oficial", TIA = "tia.chayo.en.altamar", TONO = "tono.del.taller", LUPE = "lupe.y.bertha", VECINA = "vecina.del.segundo", LUPA = "compra.con.lupa", CLARAS = "cuentas.claras", CLIENTE = "cliente.de.siempre", DICEN = "dicen.que.dicen", GATO = "gato.de.la.bodega", BETO = "beto.reparte", SEGUNDO = "segundo.b", VISTO = "en.visto", MAGO = "dona.mago";
const DON = "cara:Don Rubén", CHAYO = "cara:La tía Chayo";

/** De moda: el video lo enseña y el segundo comentario lo dice con todas sus letras. */
export const MODAS: Record<Que, readonly [Video, Video, Video]> = {
  hacer: [
    v("asi.se.hace", "Así se hace un lápiz", "Son once pasos. Nadie pidió este video.", "cuaderno", "pasa", "lapicera.azul: No sabía que necesitaba saber esto", "tres.cafes: Hoy solo quiero ver cómo se hacen las cosas"),
    v("manos.a.la.obra", "De un tronco a una cuchara", "Sin música. Nada más el ruidito.", "escoba", "gira", "sueno.ligero: El ruidito me durmió", "mi.hermana.dice: Todo mundo está subiendo cómo hace lo suyo y no me quejo"),
    v("el.taller.de.beni", "Nadie sabe cómo se hace un trompo", "Ahora tú sí.", "trofeo", "gira", "trompo.loco: Lo vi seis veces", "vecina.del.cinco: Más videos de cómo se hacen las cosas, por favor. Hoy no veo otra cosa"),
  ],
  gente: [
    v("panaderia.la.nube", "Él es Nico. Lleva tres días.", "Hoy presentamos a quien hace el pan.", "taza", "zoom", "pan.con.todo: Hola, Nico", "lloro.facil: Hoy todos presentan a su gente y ya lloré con cuatro"),
    v("zapateria.dos.pasos", "38 años pegando suelas", "Se llama Irma y hoy cumple años.", "tenis", "zoom", "pie.izquierdo: Felicidades, Irma", "tres.cafes: Ya no quiero ver productos. Quiero ver a quien los hace"),
    v("hotel.la.siesta", "¿Quién tiende 40 camas al día?", "Ella. En dos horas y cantando.", "cama", "pasa", "sueno.ligero: Ver a alguien hacer bien su trabajo me da paz", "mi.hermana.dice: Suban a su gente. Es lo único que estoy viendo hoy"),
  ],
  chiste: [
    v("farmacia.la.memoria", "«¿Tiene algo para la memoria?»", "«Sí». «¿Sí qué?».", "foco", "salta", "tres.cafes: Me reí más de lo que debía", "lloro.facil: Hoy las tiendas amanecieron chistosas. Que no se les quite"),
    v("tres.tuercas", "Nos falta un tornillo", "Es en serio. Es de la repisa de arriba.", "maquina", "tiembla", "pie.izquierdo: Lo chistoso es que es cierto", "vecina.del.cinco: Puro chiste malo hoy. Estoy feliz"),
    v("relojes.a.tiempo", "Abrimos tarde", "Vendemos relojes. Ya sabemos.", "reloj", "tiembla", "sueno.ligero: No puedo respirar", "mi.hermana.dice: Hoy gana quien me haga reír"),
  ],
  error: [
    v("panaderia.la.nube", "Así no era", "Nos pidieron un cisne.", "pato", "zoom", "pan.con.todo: Es el mejor pato que he visto", "lloro.facil: Hoy todos enseñan lo que les salió mal y es lo más bonito de esta red"),
    v("cortinas.casi.a.la.medida", "Medimos mal", "Por un metro. Ya la estamos haciendo otra vez.", "escoba", "tiembla", "pie.izquierdo: A mí me pasó y nadie me lo dijo. Gracias", "tres.cafes: Enseñen sus errores. Hoy vine a ver eso"),
    v("clima.sin.ciencia", "Dijimos que no iba a llover", "Perdón.", "nube", "pasa", "paraguas.roto: Estoy empapado y los perdono", "vecina.del.cinco: Hoy no quiero ver nada perfecto. Más así"),
  ],
  oferta: [
    v("muebles.medio.comedor", "Cuatro sillas por el precio de tres", "Una se nos cayó. Funciona. Nada más tiene historia.", "silla", "gira", "pie.izquierdo: Una oferta que explica por qué. Qué raro y qué bien", "mi.hermana.dice: Amanecí con ganas de ofertas"),
    v("plantas.sin.luz", "Esta planta está triste. Va a mitad de precio.", "Solo necesita sol y que le hablen.", "planta", "tiembla", "lloro.facil: Ya la compré. Se llama Gloria", "tres.cafes: Hoy todo son ofertas y yo con mi sueldo en la mano"),
    v("tacos.de.la.esquina", "Sobraron tortillas. Hoy, dos por uno.", "No es truco. Es que sobraron.", "taco", "salta", "sueno.ligero: Esto es honestidad con salsa", "vecina.del.cinco: Ando buscando ofertas. ¿Quién más tiene?"),
  ],
};

/** Sale el primero de ese día y ese lugar que aplique; el último siempre aplica. */
type Suceso = { dia: number; lugar: 0 | 1; si: string; video: Video };
export function sucesosDe(x: Mundo): Suceso[] {
  const rival = `${cuentaDe(x.rival)}.oficial`, papa = `papa.de.${cuentaDe(x.nina)}`, ella = x.o === "a", Tormenta = Mayus(x.tormenta);
  const s = (dia: number, lugar: 0 | 1, si: string, ...r: Parameters<typeof v>): Suceso => ({ dia, lugar, si, video: v(...r) });
  return [
    s(1, 0, "", VECINA, "El taller de Chayo ya tiene gente nueva", "Son cinco. Traen cajas y cara de susto.", "caja", "pasa", `${MAGO}: A ver cuánto duran`, `${CLIENTE}: Yo nada más pido que no suban de precio`),
    s(1, 1, "", rival, "Bienvenidos, vecinos", "Les mandé una planta. Es de plástico: esa no se muere.", "planta", "zoom", "chismes.de.la.calle: Esto se va a poner bueno", `${LUPE}: Ya la regamos`),

    s(2, 0, "viejosDonados", "escuela.de.la.esquina", `${x.piezas(30)} ${x.cosas} y una sola maestra`, "Gracias. De verdad. Nadie oyó la clase.", x.dibujo, "salta", "maestra.con.cafe: Para la otra manden café también", `${SEGUNDO}: El mejor lunes de mi vida`),
    s(2, 0, "viejosBaratos", LUPA, "Cuestan la mitad y dicen por qué", "Tienen un letrero: «Son del año pasado». Nunca había visto una tienda que lo dijera.", "cuaderno", "zoom", `cartera.flaca: Fui por ${x.uno} y salí con tres`, `${CLARAS}: Así sí dan ganas`),
    s(2, 0, "viejosNuevos", "abrelo.conmigo", "Vamos a abrir juntos mi compra", `Dicen que es nuev${x.o}. Huele a guardad${x.o}.`, x.dibujo, "tiembla", "nariz.fina: Eso lleva un año en una caja", "abrelo.conmigo: Voy a preguntar"),
    s(2, 0, "", VECINA, "Siguen brincando las mismas cajas", "Las veo por la ventana. Llevan así desde ayer.", "caja", "salta", "rodillas.de.acero: Es ejercicio", `${MAGO}: ¿Y qué traen adentro?`),
    s(2, 1, "", TIA, "¡Hola desde el Caribe!", "Aquí todo es sol. Se oye un poco de eco.", CHAYO, "tiembla", `${VECINA}: ¿Esa palmera no es una cortina de baño?`, `${RUBEN}: Qué bonito barco, tía`),

    s(3, 0, "promesa3", "quiero.ya.mis.cosas", "Dijeron tres días", "Empiezo a contar. Traigo calendario.", "reloj", "zoom", "paciencia.cero: Yo también voy contando", `${BETO}: Y yo`),
    s(3, 0, "promesa7", LUPA, "Siete días, y te avisan cómo va", "Los demás dicen «mañana» y nunca es mañana. Voy a probar.", "reloj", "pasa", "paciencia.cero: ¿Siete? Yo no puedo esperar siete", "ya.me.toca: A mí me escribieron hoy para decirme cómo va. Nunca me había pasado"),
    s(3, 0, "", "preguntas.al.aire", "¿Y en cuánto llega?", "Le pregunté a un anuncio. No me contestó.", "foco", "tiembla", "eco: ¿Y en cuánto llega?", "eco.dos: ¿Hola?"),
    s(3, 1, "resenas", "detective.de.resenas", "Diez personas. La misma falta.", "Las diez escribieron «exelente». Caso cerrado.", "foco", "zoom", "ortografia.y.paz: Exelente trabajo, detective", "sobrino.numero.uno: ¿Cómo nos cachó?"),
    s(3, 1, "ruta", VECINA, "Hoy pasó una sola vez", "Beto pasaba tres veces por mi calle. Ya hasta lo extraño.", "camioneta", "pasa", `${BETO}: Ahora sí alcanzo a comer`, `${MAGO}: Yo lo saludaba las tres`),
    s(3, 1, "", BETO, "Tres vueltas por la misma calle", "Los perros ya me saludan por mi nombre.", "camioneta", "pasa", "perro.que.trabaja: Adiós, Beto", `${VECINA}: Buenas otra vez`),

    s(4, 0, "avisaron", "mi.mama.cuenta", `Vinieron a cambiarme ${x.uno} que salió mal`, "Yo ni sabía. Beto se quedó a comer y repitió.", x.dibujo, "zoom", `${BETO}: Gracias por la sopa`, `${LUPA}: ¿Una tienda que avisa? ¿Existe?`),
    s(4, 0, "callaron", "tres.vecinas", "¿A ustedes también les salió mal?", "Pregunté en el edificio. Ya somos cuatro.", x.dibujo, "tiembla", "vecina.del.quinto: Cinco", "tres.vecinas: Les escribí ayer y nada"),
    s(4, 0, "", LUPA, "Reclamen. Sí funciona.", `Me cambiaron ${ella ? "la mala" : "el malo"} en cinco minutos. Lo raro es que nadie avisó antes.`, "cuaderno", "zoom", "vecina.del.quinto: ¿Había que reclamar?", "tres.vecinas: Le voy a decir a mi mamá"),
    s(4, 1, "", rival, "¡TODO A LA MITAD!", "¿Por qué? ¡Porque sí!", "fuego", "tiembla", "cartera.flaca: Voy corriendo", `${LUPA}: «Porque sí» no me explica nada`),

    s(5, 0, "lupeJefa", TONO, "Hay un nombre nuevo en la puerta", "Lupe le tomó once fotos. Las once salieron movidas.", "cara:Lupe", "zoom", `${LUPE}: Bórralo, Toño`, "medio.taller: NO LO BORRES"),
    s(5, 0, "lupeAumento", LUPE, "22 años y sigue arrancando", "Hablo de la máquina.", "maquina", "salta", `${TONO}: Las dos, jefa`, `${CLIENTE}: Que no se jubile ninguna`),
    s(5, 0, "", TONO, "Hoy no cantó", "Bertha arrancó igual. Pero se oye todo muy callado.", "maquina", "zoom", `${VECINA}: Con razón. Pensé que no habían abierto`, `${CLIENTE}: ¿Qué le hicieron a Lupe?`),
    s(5, 1, "bajaron", "cartera.flaca", "Guerra de precios en mi calle", "Enfrente, a la mitad. Aquí, también. Yo, con dos bolsas.", "trofeo", "salta", `${CLARAS}: ¿Y de qué van a vivir?`, "cartera.flaca: Eso no viene en el letrero"),
    s(5, 1, "explicaron", LUPA, `Abrieron ${x.uno} de aquí y ${x.uno} de enfrente`, `Ya vi por qué cuestan distinto. Me llevo ${ella ? "la" : "el"} que cuesta más.`, "foco", "zoom", `${rival}: Eso es trampa`, `${CLARAS}: Eso es enseñar`),
    s(5, 1, "copiaron", "ojo.de.aguila", "Encuentra las diferencias", "Dos tiendas. Cero diferencias.", "foco", "tiembla", `${rival}: Interesante`, "mi.hermana.dice: La caja todavía trae el otro nombre"),
    s(5, 1, "", "cartera.flaca", "Enfrente cuestan la mitad", "Fui a comparar. Regresé con más preguntas.", "reloj", "gira", `${LUPA}: Compara cuánto duran, no cuánto cuestan`, "cartera.flaca: Eso no viene en el letrero"),

    s(6, 0, "nominaTaller", TONO, "Ya cobré", "Los de la oficina no. Nos lo dijeron de frente. Nunca me había tocado.", "sobre", "salta", "el.tio.paco: Cuídenlos", `${CLARAS}: Eso habla bien de ellos`),
    s(6, 0, "nominaMitad", TONO, "Me pagaron la mitad", "A los jefes también. El miércoles, la otra.", "sobre", "zoom", "el.tio.paco: ¿Y les crees?", `${TONO}: Me lo dijeron a la cara. Sí`),
    s(6, 0, "nominaBanco", TONO, "Cobré y me compré unos tenis", "Son para trabajar. No es cierto.", "tenis", "salta", `${LUPE}: Con esos no entras al taller`, "mama.de.tono: ¿Y el recibo de la luz?"),
    s(6, 0, "nominaNadie", TONO, "Seis de la tarde, junto al reloj", "Estábamos ocho esperando. Nadie salió a decir nada.", "reloj", "tiembla", "el.tio.paco: Eso no se hace", "mama.de.tono: Vente a cenar"),
    s(6, 0, "", TONO, "Es lunes", "Nadie me preguntó si quería.", "cama", "tiembla", "sueno.ligero: A mí tampoco", `${LUPE}: Van diez minutos, Toño`),
    s(6, 1, "fotoFalsa", "viajera.con.mapa", "Vine a conocer el ventanal", "No hay ventanal. Hay una pared. Todos muy amables.", "foco", "pasa", "ojo.de.aguila: En la foto un señor tiene seis dedos", `${LUPA}: ¿Y si mejor suben la pared?`),
    s(6, 1, "", TIA, "Cena con el capitán", "Muy guapo. Casi no se mueve.", CHAYO, "zoom", `${VECINA}: Eso es una foto pegada en una silla`, `${RUBEN}: Salúdemelo, tía`),

    s(7, 0, "regaloTodo", "tito.ondas", `Reto: bailar con ${x.uno} en la cabeza`, `No sé de dónde son. Me ${x.art} regalaron.`, x.dibujo, "salta", `quien.sabe: ¿Dónde ${x.art} venden?`, "busca.y.busca: Nadie sabe. Ni él"),
    s(7, 0, "regaloPoco", "tito.ondas", "ESTO ES UN ANUNCIO", `Me dieron ${ella ? "varias" : "varios"} y me pidieron decirlo. Lo digo.`, x.dibujo, "salta", `${LUPA}: El primero que avisa`, "quien.sabe: Me cae bien quien le pidió eso"),
    s(7, 0, "regaloNo", "tito.ondas", "Me dijeron que no", "Fueron muy amables. Igual me dolió.", "corazon", "tiembla", `${CLARAS}: Dos millones de seguidores y no puedes comprar ${x.uno}`, "tito.ondas: Ok. Buen punto"),
    s(7, 0, "", "tito.ondas", "Me dejaron en visto", `Les pedí ${x.piezas(10)} ${x.cosas}. Siguen pensando.`, "reloj", "zoom", `${VISTO}: Bienvenido al club`, `${CLARAS}: ¿Y si ${x.art} compras?`),
    s(7, 1, "conocen", CLIENTE, "Me preguntaron qué me gusta", "En la puerta y sin venderme nada. Hablé veinte minutos.", "cuaderno", "zoom", "diez.de.diez: A mí me apuntaron hasta el chiste", `${VECINA}: Yo dije que le bajen a la música`),
    s(7, 1, "nuevo", TONO, "Estamos probando algo", "No puedo decir qué. Lupe me está viendo.", "caja", "tiembla", `${LUPE}: Te estoy viendo`, `${CLIENTE}: ¡Ya dinos!`),
    s(7, 1, "", VECINA, "Hasta acá se oye su música", "Es la misma canción desde la mañana. Ya me la sé.", "bocina", "salta", `${LUPE}: Es la única que le gusta a Bertha`, `${MAGO}: Que le cambien`),

    s(8, 0, "simulacro", VECINA, "Salieron todos en cincuenta segundos", "Con reloj. El último fue el gato.", "fuego", "pasa", `${GATO}: Estaba dormido`, "bombero.jubilado: Cincuenta está muy bien"),
    s(8, 0, "", "chismes.de.la.calle", "Llegó una señora con una libreta", "Sonríe poco. Escribe mucho.", "cuaderno", "zoom", `${VECINA}: Es la que revisa los talleres`, "panaderia.la.nube: A nosotros nos cerró dos días. Tenía razón"),
    s(8, 1, "pedidoExtra", "directora.con.prisa", "Ya tenemos el cartel", `Y el viernes llegan ${x.piezas(15)} ${x.cosas}. Nadie ha dormido de la emoción.`, "trofeo", "salta", `${SEGUNDO}: Somos nosotros`, `${TONO}: En el taller tampoco hemos dormido`),
    s(8, 1, "pedidoLuego", "directora.con.prisa", "Me dijeron «para el viernes no alcanzamos»", "Cambiamos la fecha. Mejor eso que esperar en la puerta.", "reloj", "zoom", "mama.de.segundo: Yo prefiero saber", `${SEGUNDO}: Un mes más de emoción`),
    s(8, 1, "pedidoNo", "directora.con.prisa", "¿Quién nos ayuda para el viernes?", "En el taller no pudieron. Por lo menos lo dijeron rápido.", "bocina", "pasa", `${rival}: ¿Cuánt${x.o}s?`, "mama.de.segundo: Yo pongo la mesa"),
    s(8, 1, "", "directora.con.prisa", "¿Alguien contesta en esa empresa?", "Ya hicimos el cartel. Nos falta todo lo demás.", "bocina", "tiembla", `${VISTO}: Bienvenida al club`, `${rival}: Yo sí contesto`),

    s(9, 0, "", DICEN, "Que ya van a cerrar", "Me lo dijo alguien que lo oyó en una fila.", "bocina", "tiembla", `${CLIENTE}: ¿Quién te dijo?`, `${DICEN}: Alguien`),
    s(9, 1, "azulTodo", TONO, "Todo azul. Todo.", "Ya hasta sueño en azul.", x.dibujo, "gira", `${LUPE}: Menos video, Toño`, `${CLIENTE}: ¿Por qué azul?`),
    s(9, 1, "etiqueta", "abuela.rosa", "Ya la pude leer sin lentes", "La letra es grande y dice lo que es. Qué descanso.", "cuaderno", "zoom", "nieto.de.rosa: Abuela, ¿quién te enseñó a subir videos?", "abuela.rosa: Tú, el sábado"),
    s(9, 1, "", "abuela.rosa", "¿Qué dice aquí?", "Le pregunté a tres jóvenes. Tampoco pudieron.", "cuaderno", "zoom", "ojo.de.aguila: Dice «hecho en». Lo demás, ni idea", "nieto.de.rosa: Abuela, prende la luz"),

    s(10, 0, "puertas", CLIENTE, "Entré al taller", "Conocí a Bertha. Es más grande que mi cocina.", "maquina", "zoom", `${DICEN}: ¿Entonces no cierran?`, "sesenta.y.uno: Yo me quedé a ayudar. Pegué cuatro etiquetas"),
    s(10, 0, "demanda", DICEN, "Ahora dicen que van a demandar", "Borré mi video. Este también lo voy a borrar.", "sobre", "tiembla", `${VECINA}: ¿A mí también?`, `${CLARAS}: Quien está tranquilo no amenaza`),
    s(10, 0, "negaron", DICEN, "Dijeron que es mentira", "O sea que hay algo que desmentir.", "bocina", "zoom", "yo.ni.sabia: Yo ni sabía. Ahora ya sé", `${CLIENTE}: ¿Y si mejor enseñan el taller?`),
    s(10, 0, "", DICEN, "Ya hay fecha", "Cierran el viernes. O el otro. Estoy por confirmar.", "reloj", "tiembla", `${CLIENTE}: Ayer me atendieron muy bien`, `${DICEN}: Eso hacen antes de cerrar`),
    s(10, 1, "betoCallado", "vecino.de.la.curva", "Así fue el golpe", "Lo grabé el otro día. Nadie ha venido a decir nada.", "camioneta", "tiembla", `${CLARAS}: ¿Están bien todos? Eso primero`, "vecino.de.la.curva: Todos bien. Pero nadie ha dicho nada"),
    s(10, 1, "betoSeguro", "vecino.de.la.curva", "Me tocaron la puerta", "Venían a contarme lo del golpe. Yo lo tenía grabado, y ya no hizo falta.", "camioneta", "zoom", `${CLARAS}: Así da gusto`, `${BETO}: Perdón por el susto`),
    s(10, 1, "", VECINA, "Hoy reparte otra persona", "No saluda. Extraño a Beto.", "camioneta", "pasa", "perro.que.trabaja: Yo también", `${BETO}: Al rato nos vemos`),

    s(11, 0, "retiroTodo", "mama.de.un.valiente", "Pidieron que les regresaran todo", "Me senté en la mesa a ayudar. Vino gente que ni conozco a dar las gracias.", "corazon", "zoom", `${LUPA}: Les vuelvo a comprar`, `${CLARAS}: Esto les costó mucho. Se nota`),
    s(11, 0, "retiroDia", LUPA, `¿Y ${x.art} de los otros días?`, `Solo recogen lo de un día. ${ella ? "La mía" : "El mío"} es de uno antes.`, x.dibujo, "tiembla", `vecina.del.quinto: ¿${ella ? "La" : "Lo"} llevo o no?`, "mama.de.un.valiente: Yo también quisiera saber"),
    s(11, 0, "", "mama.de.un.valiente", "«Estamos investigando»", "Eso contestaron. Yo solo pregunté si le puede pasar a alguien más.", "sobre", "zoom", `${CLARAS}: Es una pregunta muy fácil`, "otra.mama: ¿Le puede pasar a alguien más?"),
    s(11, 1, "", TIA, `${Tormenta} en el Caribe`, "Qué casualidad: la misma que allá.", CHAYO, "tiembla", "clima.sin.ciencia: Eso no pasa en el Caribe", `${RUBEN}: Abríguese, tía`),

    s(12, 0, "rutaSegura", "madrugadora", "Seis de la mañana y ya habían llegado", "Ni un rasguño. Yo salí en pijama a verlo.", "camioneta", "pasa", "clima.sin.ciencia: Con la noche que hizo", `${CLARAS}: Eso costó. Y valió`),
    s(12, 0, "esperaron", "madrugadora", "Avisaron antes de que alguien esperara", "«Hoy no salimos: es peligroso». Todos dormimos.", "cama", "zoom", "quiero.ya.mis.cosas: ¿Y el pedido?", "madrugadora: Llega hoy. Y quien maneja, también"),
    s(12, 0, "arriesgaron", "madrugadora", "Vi unas luces en la tormenta", "¿Quién sale con este clima?", "camioneta", "tiembla", `${VECINA}: Beto`, "clima.sin.ciencia: Yo dije que nadie saliera"),
    s(12, 0, "", "madrugadora", "Mi vecina esperó en la ventana hasta las diez", "No llegó nadie. Tampoco un mensaje.", "reloj", "zoom", `${CLARAS}: Un mensaje es gratis`, `${VISTO}: Bienvenida al club`),
    s(12, 1, "maqueta", TONO, "Trece personas empujando una miniatura", "Se cayó dos veces. Por eso se hacen miniaturas.", "trofeo", "tiembla", `${GATO}: Una la tiré yo`, "bombero.jubilado: Así se hace"),
    s(12, 1, "giganteNo", CLIENTE, "¿Y la pieza grande?", `Siempre hay una en ${x.fiesta}.`, "foco", "zoom", `${DICEN}: Dicen que este año no`, `${SEGUNDO}: NOOOOO`),
    s(12, 1, "", VECINA, "Hay algo enorme debajo de una lona", "Llevo dos días tratando de ver. Voy por unos binoculares.", "caja", "zoom", `${MAGO}: Préstame uno`, `${LUPE}: No se asome, vecina`),

    s(13, 0, "dibujoPermiso", papa, "La caja la dibujó mi hija", "Trae su nombre. Ya la vio toda la familia. Toda.", "cuaderno", "salta", "abuela.rosa: ¿Dónde compro diez?", `${SEGUNDO}: Va en nuestro salón`),
    s(13, 0, "dibujoRegalo", papa, "Llegó un regalo y no dice por qué", `${x.nina} cree que es por su dibujo. Nadie se lo ha dicho.`, "caja", "zoom", `${CLARAS}: Pregúnteles`, `${SEGUNDO}: Sí es por su dibujo. Ya vimos la caja`),
    s(13, 0, "dibujoRobado", LUPA, "Qué bonita la caja nueva", "Tiene una esquina rara, como si faltara algo. ¿Quién la dibujó?", "cuaderno", "zoom", `${SEGUNDO}: Se parece a algo que vimos en clase`, `${LUPA}: ¿A qué?`),
    s(13, 0, "", papa, "Mandó un dibujo y está esperando", "Revisa el buzón cada hora. Yo también.", "sobre", "tiembla", `${CLARAS}: Que le contesten, aunque sea que no`, `${SEGUNDO}: Nosotros sí le contestamos`),
    s(13, 1, "", rival, "Se nos quemó la máquina", "Hoy no hay chiste. Mañana teníamos que entregar.", "fuego", "zoom", "cliente.de.enfrente: Ánimo", `${VECINA}: Cruzando la calle hay una`),

    s(14, 0, "prestaron", rival, "Gracias, vecinos", "Nos prestaron a Bertha una noche. Hace un ruido horrible. Funciona perfecto.", "maquina", "salta", `${LUPE}: Volvió más limpia que yo`, "chismes.de.la.calle: ¿Entonces ya no son enemigos?"),
    s(14, 0, "rentaron", rival, "Entregamos a tiempo", "Nos costó $5,000. Ni más ni menos.", "trofeo", "pasa", "chismes.de.la.calle: ¿Y ya se hablan?", `${rival}: Lo necesario`),
    s(14, 0, "", rival, "No pudimos entregar", "Perdón a quien estaba esperando. Preguntamos en todos lados.", "caja", "zoom", "cliente.de.enfrente: Se entiende", `${VECINA}: Yo los vi cruzar la calle`),
    s(14, 1, "dibujoRobado", "ojo.de.aguila", "Encuentra las diferencias, parte dos", "De un lado, el dibujo de una niña. Del otro, una caja. Falta un sol.", "cuaderno", "tiembla", `${SEGUNDO}: Va en nuestro salón`, "mi.hermana.dice: Ay, no"),
    s(14, 1, "", VECINA, "Nadie ha apagado la luz", `Mañana es ${x.fiesta} y esa gente no duerme.`, "foco", "tiembla", `${MAGO}: ¿Les llevamos café?`, `${VECINA}: Ya puse el agua`),

    s(15, 0, "vecinos", VECINA, "Fuimos once, con sillas", "Empacamos hasta la una. Mi caja es la chueca.", "caja", "salta", `${MAGO}: La mía también`, `${LUPE}: Todas están chuecas. Todas llegaron`),
    s(15, 0, "todaLaNoche", TONO, "Cinco de la mañana", "Esto que ven son ocho personas dormidas, sentadas.", "cama", "zoom", "mama.de.tono: Tápate", `${VECINA}: Les dejé pan en la puerta`),
    s(15, 0, "", SEGUNDO, "¡ES HOY!", `Que nadie nos pida poner atención. Hoy es ${x.fiesta}.`, "corazon", "salta", "maestra.con.cafe: Yo tampoco puse", "escuela.de.la.esquina: Maestra"),
    s(15, 1, "", TIA, "Desde mi camarote se oye la fiesta", "Han de ser delfines.", CHAYO, "zoom", `${VECINA}: Chayo, ¿por qué se prendió la luz de la casa de enfrente?`, `${TIA}: Buenas noches`),
  ];
}

/** De todo: dos al día y ninguno se repite. Varios prometen o cuentan de más, para aprender a no creerse todo. */
export const DE_TODO: readonly ((x: Mundo) => Video)[] = [
  () => v(RUBEN, "¿Ya está grabando?", "No sé dónde se ve uno.", DON, "tiembla", `${BETO}: Sí, jefe. Desde hace seis minutos`, "mama.de.ruben: Qué guapo, hijo"),
  () => v(RUBEN, "Buenos días, equipo", "Lo grabé en el coche. Estacionado, claro.", DON, "gira", `${TONO}: Está de cabeza, jefe`, "mama.de.ruben: Se ve muy bien de cabeza"),
  () => v(RUBEN, "Tres consejos para ser buen jefe", "El segundo se me olvidó.", DON, "zoom", `${LUPE}: ¿Y el primero?`, `${RUBEN}: Apuntar las cosas`),
  () => v(RUBEN, "Reto: una hora sin ver el celular", "Lo vi a los seis minutos. Era mi mamá.", DON, "tiembla", "mama.de.ruben: Contéstame", "sueno.ligero: Seis minutos está muy bien"),
  () => v(RUBEN, "¿Qué se pone en estos videos?", "#gato #gato #gato #yanosequeponer", DON, "salta", `${GATO}: Aquí estoy`, `${BETO}: Va aprendiendo, jefe`),
  () => v(GATO, "Me dieron una caja vacía", "Hace seis años. Sigo adentro.", "gato", "salta", "caja.numero.dos: Yo también quiero un gato", `${LUPE}: Esa caja se usaba`),
  () => v(GATO, "Mi escritorio. Mi silla. Mi teclado.", "Ellos vienen a trabajar aquí. Yo los dejo.", "gato", "zoom", "perro.que.trabaja: Qué paciencia", `${CLIENTE}: ¿A qué hora atiende?`),
  () => v(GATO, "Tiré la taza", "La volvería a tirar.", "gato", "tiembla", "la.taza: Lo sabía", "perro.que.trabaja: Yo no fui"),
  () => v(GATO, "Reseña de la caja nueva: cinco estrellas", "No quepo. Es perfecta.", "gato", "gira", `${LUPA}: Reseña verdadera. Por fin`, "caja.numero.dos: Bienvenido"),
  () => v("perro.que.trabaja", "Hoy cuidé una puerta", "Nadie se la llevó.", "perro", "salta", `${CLIENTE}: Contratado`, "perro.que.trabaja: ¿Pagan con croquetas?"),
  () => v("una.paloma.mas", "Eres una paloma y hay pan", "No se necesita más.", "paloma", "pasa", "pan.con.todo: Quiero esa vida", "otra.paloma: Ese pan era mío"),
  () => v("la.silla.del.fondo", "Nadie se sienta en mí desde octubre", "Estoy bien. Gracias por preguntar.", "silla", "zoom", "la.mesa.coja: Fuerza", "pie.izquierdo: Mañana me siento ahí"),
  () => v("calcetin.solo", "Busco a mi otro calcetín", "Última vez que lo vi: sábado, lavadora.", "calcetin", "tiembla", "otro.calcetin.solo: ¿Eres de rayas?", "lavadora.vieja: Yo no sé nada"),
  () => v("pato.con.prisa", "Un pato cruza por donde se debe", "Esperó a que pararan los coches. Mi tío no lo hace.", "pato", "pasa", "el.tio.de.alguien: Ya vi el video", "una.paloma.mas: Presumido"),
  () => v("bertha.la.maquina", "Buenos días. No me toquen.", "Esta cuenta la lleva alguien del taller. O no.", "maquina", "tiembla", `${TONO}: Yo no soy`, `${LUPE}: Yo tampoco`),
  () => v("tarea.para.manana", "Se me olvidó la maqueta", "Son las once de la noche. Tengo una caja y mucha fe.", "foco", "tiembla", "mama.de.alguien: ¿CÓMO?", "misma.noche: Es el sistema solar, ¿verdad? Siempre es el sistema solar"),
  () => v("coro.de.la.cuadra", "Cantamos mal, pero somos catorce", "Ensayamos en la banqueta. Vengan.", "bocina", "salta", "el.quince: ¿Puedo ir si no sé cantar?", "coro.de.la.cuadra: Es requisito"),
  // Para no creerse todo.
  () => v("millones.desde.mi.cama", "Gana millones sin levantarte", "Solo tienes que comprarme el curso.", "cama", "zoom", `${CLARAS}: Quien gana los millones es él, con el curso`, "sueno.ligero: Yo ya estaba acostado y sigo sin dinero"),
  () => v("noticias.increibles.hoy", "¡Un pulpo maneja un autobús!", "Es real. Compartan antes de que lo borren.", "camioneta", "pasa", "ojo.de.aguila: Tiene nueve brazos. Eso lo hizo una computadora", "abuela.rosa: Yo ya lo mandé a la familia. ¿Se puede desmandar?"),
  () => v("doctor.sonrisas", "Este té lo cura todo", "Los hospitales no quieren que lo sepas.", "taza", "zoom", "enfermera.de.noche: Trabajo en uno. Cura la sed", "te.de.manzana: Llevo ocho tazas y sigo con tos"),
  () => v("antes.y.despues", "Mi cuarto: antes y después", "El después lo saqué de internet.", "cama", "gira", `${LUPA}: Por lo menos lo dice`, "hermano.menor: Vivo con él. Sigue igual"),
  () => v("foto.noventa.y.siete", "Esta es la foto número 97", "Las otras 96 no las enseño.", "corazon", "zoom", "lloro.facil: Necesitaba saber que eran 97", "yo.tambien.salgo.mal: Me faltan 90"),
  () => v("comparte.o.pierdes", "Si no compartes esto, te quedas sin cuenta", "Me lo dijo el primo de un amigo.", "sobre", "tiembla", `${CLARAS}: Llevan nueve años diciendo lo mismo`, "por.si.acaso: Yo lo compartí por si acaso. Perdón"),
  () => v("solo.gente.exitosa", "Me levanto a las 3 de la mañana", "Corro, medito y leo dos libros antes de desayunar.", "reloj", "zoom", "su.roomie: Se levanta a las once", "tres.cafes: ¿Y a qué hora ves a tus amigos?"),
  // Para juntarse.
  () => v("mesa.para.seis", "Reto: comer con alguien sin sacar el celular", "Quien lo saque primero, lava los platos.", "taco", "salta", "platos.limpios: Lavé los platos", "mesa.para.seis: Nos quedamos platicando tres horas"),
  () => v("dos.minutos", "Le marqué en vez de escribirle", "Se arregló en dos minutos. Llevábamos tres días escribiéndonos.", "bocina", "zoom", "me.da.pena: ¿Y sonó? ¿Y contestó? Qué miedo", "abuela.rosa: Así se hacía todo"),
  () => v("si.lo.ves.ahora", "Si estás viendo esto en la oficina, voltea", "Te doy tres segundos.", "reloj", "zoom", "ya.voltee: No había nadie. Casi me da algo", `${RUBEN}: Muy buen consejo`),
  // De por aquí.
  (x) => v("antojo.nocturno", `${Mayus(x.comida)} a medianoche`, "No tengo hambre. Tengo curiosidad.", "fuego", "zoom", "sin.cenar: Ya me estaba durmiendo", "antojo.nocturno: Yo también"),
  () => v("rodilla.del.clima", "Me duele la rodilla: va a cambiar el clima", "Nunca se ha equivocado.", "nube", "pasa", "clima.sin.ciencia: Yo estudié cinco años para esto", "la.otra.rodilla: Confirmo"),
  (x) => v("turista.perdida", `Llevo tres horas ${x.en}`, "Buscaba un museo. Encontré un taller.", "cuaderno", "gira", "mapa.al.reves: Traes el mapa al revés", "ya.vivo.aqui: Así llegué yo, hace veinte años"),
];

type Textos = readonly [string, string, string, string];
/** Lo que se le puede poner a un video. Cada día sale uno de cada forma. */
export const PARA_SUBIR: Record<Que, (x: Mundo) => Record<Como, Textos>> = {
  hacer: (x) => ({
    claro: [`A las 8 era ${x.mat}. A las 9 ya era esto.`, "Bertha tiene 22 años. Esto hace antes del desayuno.", `A alguien le toca ${x.prueba}. Todos los días.`, "Son siete pasos. El sexto es el que nadie quiere hacer."],
    exagerado: [`${Mayus(x.las)} más perfect${x.o}s del planeta. Comprobado.`, `Nadie en el mundo ${x.art} hace así. NADIE.`, "El secreto que las fábricas no quieren que veas", `Hech${x.o}s por manos mágicas. No es broma.`],
    soso: [`Proceso de elaboración de ${x.cosas}`, "Aquí, trabajando.", "Video del taller. Parte 1.", "Buenas tardes. Así se hacen."],
  }),
  gente: () => ({
    claro: ["Toño llegó sin saber prender a Bertha. Hoy le enseñó a alguien.", "Beto se sabe el nombre de todos los perros de su ruta.", "Somos ocho en el taller y una cafetera. Manda la cafetera.", "Lupe lleva 22 años aquí. «¿Qué ha cambiado?». «La silla»."],
    exagerado: ["El mejor equipo del universo. Nunca nos peleamos.", "Aquí nadie se cansa. ¡Jamás!", "Todos aquí somos felices las 24 horas", "Somos una familia. Perfecta. Siempre."],
    soso: ["Nuestro equipo de trabajo.", "Foto grupal.", "Gente trabajando.", "Saludos de parte de todos."],
  }),
  chiste: (x) => ({
    claro: ["Le dijimos a Bertha que era lunes. No arrancó.", `Le preguntamos al gato qué opina de ${x.las}. Se acostó encima.`, "Don Rubén pidió un café rápido. Se lo llevamos corriendo. Ya no hay café.", "Alguien se llevó la pluma de la entrada. No la queremos. Queremos saber por qué."],
    exagerado: ["El video MÁS chistoso de la historia. Vas a llorar.", "Te reto a no reírte. IMPOSIBLE.", "Si no te ríes, te regresamos tu dinero", "Diez de cada diez se cayeron de la risa"],
    soso: ["Jajaja.", "Chiste del día: próximamente.", "¿Qué le dijo una cosa a otra? Nada.", "Un momento divertido en la oficina."],
  }),
  error: (x) => ({
    claro: [`${x.o === "a" ? "Esta" : "Este"} salió mal. Se ${x.o === "a" ? "la" : "lo"} quedó el gato.`, "Se nos cayó una caja completa. Así sonó.", "Pegamos las etiquetas al revés. Todas. Ya las despegamos. Todas.", "Hoy se nos hizo tarde, y fue culpa nuestra. Ya vamos en camino."],
    exagerado: ["¡EXPLOTÓ TODO! (mira hasta el final)", "El peor error en la historia de la humanidad", "Casi perdemos la empresa en diez segundos", "No vas a creer lo que salió de la máquina"],
    soso: ["Detalles técnicos.", "Hubo un pequeño inconveniente.", "Cosas que pasan.", "Disculpe las molestias."],
  }),
  oferta: (x) => ({
    claro: [`Dos por uno en ${x.las} de la caja de la entrada. Se acaban y ya.`, `Si traes a alguien que nunca ha venido, ${x.uno} va por nuestra cuenta.`, `Cuestan ${x.$(x.precio)}. Aquí te enseñamos en qué se va cada moneda.`, "Envolvimos diez para regalo. Cuestan lo mismo que sin moño."],
    exagerado: ["GRATIS* (*lee las letras chiquitas)", `¡${x.o === "a" ? "Últimas" : "Últimos"} ${x.cosas} de la historia!`, "90% DE DESCUENTO* (*casi)", "Compra hoy o te arrepientes toda la vida"],
    soso: ["Consulte precios.", "Tenemos promociones.", `Se venden ${x.cosas}.`, "Abierto de 9 a 6."],
  }),
};

const DEL_TIPO: Record<Que, readonly string[]> = {
  hacer: ["tres.cafes: Nunca me había preguntado cómo se hacen. Ahora no puedo pensar en otra cosa", "sueno.ligero: ¿La máquina siempre suena así? Me encanta", "mi.hermana.dice: Se ven las manos de alguien que sabe"],
  gente: ["lloro.facil: Ya le compro a alguien con nombre", "pie.izquierdo: ¿Están contratando?", `${CLIENTE}: Salúdenme a Lupe`],
  chiste: ["pan.con.todo: Me reí en el camión y todos voltearon", "tres.cafes: Quien escribe esto merece un aumento", "vecina.del.quinto: Se lo mandé a mi papá. Contestó con un pulgar"],
  error: [`${LUPA}: Nadie cuenta esto. Por eso les compro`, "lloro.facil: A mí también me salió algo así. Ya no me siento tan mal", `${MAGO}: ¿Y ya lo arreglaron?`],
  oferta: ["cartera.flaca: ¿Hasta qué hora?", `${LUPA}: Por fin una oferta que se entiende`, "mi.hermana.dice: Voy saliendo"],
};
const DE_MAS = [`${LUPA}: Fui y no era cierto`, "tres.cafes: Si suena así de bueno, algo falta", "pie.izquierdo: Mi cuñado fue. Dice que no es para tanto", `${CLARAS}: ¿Comprobado por quién?`, "vecina.del.quinto: Todos dicen lo mismo", "cartera.flaca: ¿Dónde regresan la emoción?"];
const SIN_CHISTE = ["quien.sabe: Ok", "sueno.ligero: Me dormí", "paciencia.cero: ¿Era todo?", `${CLIENTE}: Buenas tardes a ustedes también`];
const ENTRE_DOS = ["mi.hermana.dice: Se nota que se caen bien", "pan.con.todo: ¿Cuántas veces lo grabaron?", "lloro.facil: Alguien ahí se estaba aguantando la risa", `${VECINA}: Los oí ensayar desde mi ventana`];

/** Se hacen de verdad, de frente y sin grabar nada. */
export const RETOS = [
  "Expliquen qué venden sin decir su nombre. Diez segundos cada quien.",
  "Una persona habla y la otra hace los gestos, por atrás. Sin reírse.",
  "Choquen las manos en cámara lenta, como si hubieran ganado algo enorme.",
  "Imiten a Don Rubén cuando descubre que su café ya está frío.",
  "Digan «está buenísimo» de cinco formas distintas. La última, llorando.",
  "Anuncien lo que venden como si fuera el estado del tiempo.",
  "Véanse a los ojos y diga cada quien algo que la otra persona hace bien.",
  "Hagan el ruido de Bertha a dos voces.",
  "Véndanse una pluma. Pierde quien se ría primero.",
  "Caminen como en una película hasta la puerta. Y de regreso, también.",
] as const;
const CACHADOS = ["Te vi el celular. ¿Qué estás viendo?", "¿Se oyó un gato? Aquí no hay… bueno, sí hay. Pero no sonó así.", "Se oye una musiquita. ¿Eres tú?", "Llevas un rato sonriendo. ¿Qué es tan chistoso?", "¿Tiki Taka? ¿A estas horas?"] as const;

export function redDe(x: Mundo, semilla: number): Red {
  const sucesos = sucesosDe(x), todos = revuelve(dado(semilla, "tiki"), DE_TODO.map((f) => f(x)));
  // Tres vueltas a los cinco tipos, sin que uno salga dos días seguidos.
  const modas: Que[] = []; for (let k = 0; k < 3; k++) { const az = dado(semilla, `moda ${k}`); let r = revuelve(az, LISTA_QUES); if (r[0] === modas.at(-1)) r = [...r.slice(1), r[0]]; modas.push(...r); }
  const moda = (dia: number) => modas[(dia - 1) % modas.length];
  return {
    cuenta: cuentaDe(x.nombre), moda,
    videos: (dia, banderas) => {
      const m = moda(dia), de = (lugar: 0 | 1) => sucesos.find((s) => s.dia === dia && s.lugar === lugar && (!s.si || banderas.includes(s.si)))!.video, k = (dia - 1) * 2;
      return [MODAS[m][modas.slice(0, dia - 1).filter((q) => q === m).length], de(0), todos[k], de(1), todos[k + 1]];
    },
    textos: (p, dia) => {
      const k = (dia + LISTA_PUESTOS.indexOf(p)) % 4;
      return Object.fromEntries(LISTA_QUES.map((q) => { const t = PARA_SUBIR[q](x); return [q, revuelve(dado(semilla, `subir ${q}${dia}${p}`), (["claro", "exagerado", "soso"] as const).map((como) => ({ como, texto: t[como][k] })))]; })) as unknown as ReturnType<Red["textos"]>;
    },
    pinta: (y) => {
      const az = dado(semilla, `coment ${y.id}`), quien = ["Toño", "Beto", "Lupe"].find((q) => y.dice.includes(q)) ?? "Mari", [dibujo, mueve] = ({ hacer: [x.dibujo, "salta"], gente: [`cara:${quien}`, "zoom"], chiste: ["gato", "gira"], error: [x.dibujo, "tiembla"], oferta: ["bocina", "zoom"] } as const)[y.que];
      const uno = elige(az, y.como === "exagerado" ? DE_MAS : y.como === "soso" ? SIN_CHISTE : DEL_TIPO[y.que]), otros = y.con ? ENTRE_DOS : y.como === "claro" ? DEL_TIPO[y.que] : y.como === "soso" ? SIN_CHISTE : DE_MAS;
      return { dibujo, mueve, coments: [uno, elige(az, otros.filter((c) => c.split(":")[0] !== uno.split(":")[0]))] };
    },
    reto: (p, dia) => elige(dado(semilla, `reto ${dia}${p}`), RETOS), cachado: (p, dia) => elige(dado(semilla, `cachado ${dia}${p}`), CACHADOS),
  };
}
