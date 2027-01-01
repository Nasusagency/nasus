/**
 * Lo demás que se escribe a mano de la distribuidora: el pizarrón de la entrada, los mensajes de Don Rubén y lo que usan los juegos de la
 * junta (listas y cuentas). Trae respuestas y lo que va a pasar: solo lo usa el servidor.
 */
import { Mayus } from "./empresa-mundo";
import type { MundoD } from "./distribuidora-mundo";
import type { Ping, Titular } from "./guion";
import type { Az } from "./juegos";
import type { Lista, Problema } from "./juegos-textos";

/** El pizarrón: cada mañana amanece con algo escrito y nadie sabe de quién es la letra. Sale el primero que aplique de cada día. */
export function pizarronDe(x: MundoD): Titular[] {
  const primero = {
    desorden: "La pantalla dice que hay de todo. No le crean a la pantalla.", enojados: "El teléfono va a sonar mucho. Casi siempre tienen razón.", cartera: "Medio mundo nos debe. A la fábrica le debemos nosotros.",
    clientes: "El año pasado eran 240 clientes. Nadie sabe a dónde se fueron los demás.", cansados: "Si ven a alguien dormido en una tarima, no hagan ruido.",
  }[x.problema];
  const t = (dia: number, si: string, titular: string, nota: string): Titular => ({ dia, si, titular, nota });
  return [
    t(1, "", "Hoy llegan cinco personas nuevas", `Aquí somos catorce, con cuatro camiones y 120 clientes. El café está al fondo. ${primero}`),
    t(2, "contaron", "2,311", "Es el número de cajas que hay. En 18 años no lo habíamos sabido."),
    t(2, "donaron", "Se vació el pasillo 9", "Vinieron por las cajas y dieron las gracias tres veces. Las conté."),
    t(2, "remate", "Un letrero dijo la verdad y funcionó", "Quedó una caja. La compró Meche, por lástima."),
    t(2, "mezclaron", "Hoy todos los pedidos pesan tantito más", "Nadie ha preguntado por qué."),
    t(2, "", "¿Quién movió el café?", "Las personas nuevas preguntan todo. Eso está bien."),
    t(3, "promesa24", "24 horas", "Lo escribo en grande para que no se nos olvide. Empiezo a contar hoy."),
    t(3, "promesaReal", "Dos días. Y si no, avisamos", "Una señora llamó para felicitarnos. Todavía no pide nada."),
    t(3, "sinFactura", "Llegaron cajas sin nombre", "Huelen a otra bodega."),
    t(3, "", "Faltan doce días para el tráiler", "Lo pongo aquí para que luego nadie diga que no sabía."),
    t(4, "avisaron", "Llamamos para decir «fuimos nosotros»", "Un cliente pidió que se lo repitieran. No está acostumbrado."),
    t(4, "callaron", "Once clientes tienen las cajas de otro", "No saben que ya nos dimos cuenta. Todavía."),
    t(4, "", "Ayer salieron a las once", "Lo anoto para que quede en algún lado."),
    t(5, "saleAlasSeis", "6:05", "A esa hora se apagó la luz ayer. Ya se nos había olvidado que a esa hora todavía hay sol."),
    t(5, "pagaExtra", "Alguien contó las horas", "Eran 40 a la semana. Se siente raro que alguien las cuente."),
    t(5, "sinExtra", "Once y cuarto", "A esa hora se apagó la luz ayer. La pregunta de los choferes sigue sin respuesta."),
    t(5, "", "Hoy es viernes", "Todos lo saben. Nadie lo dice en voz alta."),
    t(6, "fabricaEspera", "Hubo sobre. Camión, no", "Dicen que llega el miércoles."),
    t(6, "nominaMitad", "La mitad. Para todos", "Nos lo dijeron de frente. Eso también cuenta."),
    t(6, "nominaBanco", "Hubo sobre completo", "El del banco se fue silbando. Nunca lo había oído silbar."),
    t(6, "nominaNadie", "Esperamos hasta las seis", "La luz de la oficina seguía prendida."),
    t(6, "", "Empieza la segunda semana", "El café mejoró. Alguien lavó la cafetera."),
    t(7, "unSoloLugar", "Una sola lista", "La pegaron en la puerta. Hay quien ya le tomó foto."),
    t(7, "dosSemanas", "Meche canta mientras copia", "Ya nos sabemos la canción. Es de amor."),
    t(7, "compraronDoble", "En el patio hay cajas que no caben", "Dicen que «mientras». Así empezó el pasillo 9."),
    t(7, "", "Mañana hay visita", "Que nadie traiga el suéter al revés. Va por Mateo."),
    t(8, "visitaVerdad", "Nueve cosas mal, por escrito", "Nunca las había visto juntas. Juntas se ven más chicas."),
    t(8, "escondieron", "¿Y esa cortina?", "Ayer no estaba."),
    t(8, "soloEntrada", "Huele a pintura", "Nada más en la entrada."),
    t(8, "", "Hoy viene la licenciada", "Dicen que cuenta todo dos veces. Le va a caer bien Chela."),
    t(9, "tonoFuera", "(Hoy no hay nada escrito)", "Es la primera vez en dos años que el pizarrón amanece en blanco."),
    t(9, "candado", "Sonrían", "Hay una cámara nueva. Apunta a los camiones."),
    t(9, "tonoRevisan", "Viernes y lunes", "Pegaron una hoja con dos columnas. No trae nombres. Se agradece."),
    t(9, "", "¿Cerramos?", "Me lo preguntaron en la tortillería. Dije que no. ¿Dije bien?"),
    t(10, "llamaron", "120 llamadas", "Meche se quedó sin voz. Dice que valió la pena. Lo dijo por señas."),
    t(10, "negaron", "«Es mentira»", "Alguien escribió abajo, con otra letra: «¿Qué cosa?»."),
    t(10, "remataron", "Todo más barato", "En la fila del banco dicen que es porque nos vamos."),
    t(10, "", "Sigue el rumor", "Ya me ofrecieron otro trabajo. Contesté que hoy hay mucho que cargar."),
    t(11, "chicosPrimero", "Doña Elvira abrió el sábado", "Mandó pan. Queda una pieza. Quedaba."),
    t(11, "cadenaPrimero", "Doce clientes no tuvieron qué vender", "Las cajas salieron por la puerta de atrás. Yo ayudé a cargarlas."),
    t(11, "repartieron", "Veinte y veinte", "Don Rubén dice que así no gana nadie. Doña Elvira dice que así no pierde nadie."),
    t(11, "", "Última semana", "Faltan cinco días. Los conté dos veces, como Chela."),
    t(12, "reparten", "La vieja se quedó a dormir", "Se ve chiquita sin cajas."),
    t(12, "rentan", "Hoy toca manejar una que huele a nueva", "Perdón, vieja."),
    t(12, "arriesgaron", "«Con cuidado»", "Eso me dijeron."),
    t(12, "", "Ya pasó lo peor", "El patio amaneció limpio. Falta todo lo demás."),
    t(13, "cuadernoChela", "«Escrito por Chela»", "Así dice la portada. Ella pasó tres veces a leerla. Yo, cuatro."),
    t(13, "cuadernoRobado", "El dibujo de la página 4", "Yo sé quién lo hizo. Ustedes también."),
    t(13, "", "Se inundaron los del Valle", "Nadie se lastimó. Las cajas flotan."),
    t(14, "ayudaronValle", "Dos camiones en el mismo patio", "Uno era de los del Valle. Su chofer dejó el vaso del café lavado."),
    t(14, "dobleValle", "Pagaron el doble", "Su chofer contó los billetes muy despacio. No dijo nada."),
    t(14, "valleNo", "Dejaron de llamar", "La última vez se oía agua."),
    t(14, "", "Mañana a las ocho", "Hoy no escribo más. Hay mucho que cargar."),
    t(15, "chemaEquipo", "Fue él. Y ya lo contó", "Se quitó la gorra. Nosotros también."),
    t(15, "pidenManos", "Dieciséis personas", "Vinieron anoche sin que les tocara. A la señora de los jugos le deben catorce jugos."),
    t(15, "", "Hoy", "18 años. Un tráiler. Catorce personas. Vamos."),
  ];
}

export function pingsDeD(x: MundoD): Ping[] {
  const p = (texto: string, casa?: string): Ping => ({ texto, ...(casa ? { casa } : {}) }), injusto = (texto: string): Ping => ({ texto, injusto: true });
  return [
    p("¿Ya terminaste? Yo a esta hora ya había cargado dos camiones.", "¿Hay alguien ahí? Me dijeron que hoy trabajas desde tu casa. ¿Ya terminaste?"),
    p("Voy pasando por la bodega, nada más. ¿Cómo va lo de hoy?", "Fui a buscarte a la bodega y no estabas. ¿Cómo va lo de hoy?"),
    injusto("Me dijeron que ayer te fuiste a las tres."),
    p("¿Ya quedó? Le dije al contador que sí.", "Se oye una licuadora. ¿Estás trabajando? ¿Ya quedó?"),
    p("Es viernes. Dime que lo tuyo ya está, para poder pensar en lo demás.", "Es viernes y no te veo. Dime que lo tuyo ya está."),
    p("Empezamos semana. ¿Ya casi?", "Tu nombre sale en verde, pero no sé si estás. ¿Ya casi?"),
    p("Mañana viene la licenciada. ¿Lo tuyo ya está?", "Mañana viene la licenciada y hoy no te veo por aquí. ¿Lo tuyo ya está?"),
    injusto("Me contaron que la licenciada se fue molesta por algo que dijiste."),
    p("En la peluquería me preguntaron si cerramos. Dime que lo tuyo ya está."),
    p("¿Ya? Perdón. Es que no dormí.", "¿Ya? Aquí se siente raro sin ti. ¿Ya terminaste?"),
    p(`Dicen que viene ${x.tormenta}. ¿Te falta mucho?`),
    injusto("Me dijeron que tú ya sabías lo de las cajas a medias y no avisaste."),
    p("Faltan dos días. ¿Vas a tiempo?", "Faltan dos días y te veo lejísimos. ¿Vas a tiempo?"),
    p("¿Te falta mucho? A mí me falta decir algo. Luego. ¿Cómo vas?"),
    p("Ya se oye el tráiler. ¿Ya está lo tuyo?"),
  ];
}

export function listasDeD(x: MundoD): Lista[] {
  return [
    { titulo: "La agenda de Don Rubén", de: ["Ver al contador", "Buscar sus lentes", "Firmar cheques", "Echarle agua a la vieja", "Hablar con Chela", "Comer", "Llamarle a su hermana"] },
    { titulo: "Los ganchos de las fajas", de: ["Chela", "Mateo", "Toño", "Nely", "Meche", "Iván", "Don Rubén"] },
    { titulo: "La ruta de Nely", de: ["El tianguis", "Doña Elvira", "El hospital", "La glorieta", "Casa Ruiz", "El mercado", "La gasolinera"] },
    { titulo: "Lo que hay en la bodega", de: [...x.p.map(Mayus), "Tarimas", "El montacargas", "Lo que nadie sabe"] },
    { titulo: "Lo que Chela hace al llegar", de: ["Barrer", "Abrir el portón", "Contar un pasillo", "Hacer café", "Saludar al gato", "Prender el radio", "Revisar su cuaderno"] },
    { titulo: "Las llamadas de Meche", de: ["Un pedido", "Un reclamo", "Número equivocado", "La fábrica", "Su mamá", "Un cliente que canta", "Una encuesta"] },
    { titulo: "Lo que hay en la guantera", de: ["Un mapa", "Monedas", "Lentes rotos", "Un recibo", "Chicles", "Una linterna", "Una pluma sin tinta"] },
    { titulo: "Las llaves del tablero", de: ["La bodega", "El portón", "La vieja", "El baño", "La oficina", "El candado del patio", "La que nadie sabe"] },
    { titulo: "Los letreros de la bodega", de: ["Lo pesado va abajo", "No correr", "Cierra el portón", "Aquí no va nada", "Cuidado con el montacargas", "Se cuenta dos veces", "Hoy no se fía"] },
    { titulo: "Lo que trajo cada quien para comer", de: ["Tortas", "Arroz", "Ensalada", "Sopa", "Fruta", "Quesadillas", "Lo de ayer"] },
    { titulo: "Los mensajes sin contestar", de: ["La fábrica", "El seguro", "El mecánico", "Un cliente nuevo", "El banco", "La señora de los jugos", "Un número raro"] },
    { titulo: "Las fotos de la pared", de: ["El primer camión", "El primer cliente", "La posada", "El equipo", "El gato", "La bodega vacía", "Chela recién llegada"] },
    { titulo: "Lo que se oye en la bodega", de: ["El radio", "El montacargas", "El portón", "El gato", "El teléfono", "La lluvia", "Mateo cantando"] },
    { titulo: "Lo que trae el camión 2", de: ["Un diablito", "Cobijas", "Cuerdas", "Un garrafón", "La hielera", "Un paraguas", "Una silla plegable"] },
    { titulo: "A quién le toca hacer café", de: ["Toño", "Meche", "Chela", "Nely", "Iván", "Mateo", "El contador"] },
    { titulo: "Lo que Iván quiere arreglar", de: ["La impresora", "Los precios", "El internet", "Las contraseñas", "El reloj", "La pantalla de la puerta", "El teléfono"] },
    { titulo: "Los puestos de la calle", de: ["Jugos", "Tamales", "Flores", "Periódicos", "Zapatero", "Cerrajero", "Tortas"] },
    { titulo: "La noche antes del tráiler", de: ["Etiquetar", "Barrer el patio", "Medir la calle", "Cenar", "Contar otra vez", "Apagar las luces", "Dormir un rato"] },
    { titulo: "Quién llegó a despedir el tráiler", de: ["Doña Elvira", "La señora de los jugos", "El contador", "Los hijos de Nely", "El señor Ruiz", "Los vecinos", "El gato"] },
    { titulo: "El cajón de Don Rubén", de: ["Recibos", "Una foto", "Ligas", "Pilas", "Un boleto viejo", "Dulces", "Una llave sin puerta"] },
  ];
}

const M = (n: number) => n.toLocaleString("es-MX");
const de = <T,>(az: Az, x: readonly T[]): T => x[Math.floor(az() * x.length)];
/** Los números se escogen para que la cuenta salga cerrada: se puede hacer hablando. */
export function problemasDeD(x: MundoD): ((az: Az) => Problema)[] {
  const caja = x.precio;
  return [
    (az) => {
      const e = de(az, [90, 120, 150, 180]), k = de(az, [3, 5]), d = de(az, [20, 30, 40]);
      return { pregunta: "¿Cuánto dejó hoy el mostrador?", unidad: "$", total: e / k * d, como: `${e} ÷ ${k} = ${e / k} ventas. Cada una deja $${d}.`,
        sirven: [`Hoy entraron ${e} personas`, `Una de cada ${k} compró algo`, `Cada venta deja $${d}`], sobran: ["El mostrador abre a las nueve", "Llovió un ratito en la tarde", "Dos personas entraron a preguntar la hora"] };
    },
    (az) => {
      const km = de(az, [40, 80, 120]), r = de(az, [8, 10]), l = km * 5 / r;
      return { pregunta: "¿Cuánta gasolina gasta el camión de Nely en una semana?", unidad: "$", total: l * 24, como: `${km} × 5 = ${km * 5} kilómetros. Entre ${r} son ${M(l)} litros, a $24 cada uno.`,
        sirven: [`Nely recorre ${km} kilómetros al día`, "Trabaja 5 días a la semana", `El camión rinde ${r} kilómetros por litro`, "El litro cuesta $24"], sobran: ["Nely oye siempre la misma canción", "Hace unas 14 paradas al día"] };
    },
    (az) => {
      const p = de(az, [4, 5, 6]), h = de(az, [3, 4, 5]), v = de(az, [60, 70, 80]);
      return { pregunta: "¿Cuánto hay que pagar de horas extra?", unidad: "$", total: p * h * v * 2, como: `${p} personas × ${h} horas = ${p * h} horas. A $${v * 2} cada una, porque es el doble.`,
        sirven: [`Se quedaron ${p} personas`, `Cada quien trabajó ${h} horas de más`, `La hora normal se paga a $${v}`, "La hora extra se paga al doble"], sobran: ["Cenaron tortas en la bodega", "Toño se fue hasta las once"] };
    },
    (az) => {
      const c = de(az, [10, 20]), m = de(az, [2, 4, 6]), n = x.lote / c;
      return { pregunta: "¿Cuántas tarimas hacen falta para el pedido de la cadena?", unidad: "tarimas", total: n + m, como: `${M(x.lote)} ÷ ${c} = ${n} tarimas, más ${m} de repuesto.`,
        sirven: [`El pedido es de ${M(x.lote)} cajas`, `En cada tarima caben ${c}`, `Hay que tener ${m} tarimas de más, por si se rompen`], sobran: ["Las tarimas son de madera usada", "Cada una pesa 18 kilos"] };
    },
    (az) => {
      const f = de(az, [240, 360, 480]), d = de(az, [40, 60]), m = de(az, [1, 2]);
      return { pregunta: "¿En cuántos días se acaba de etiquetar?", unidad: "días", total: f / d + m, como: `${f} ÷ ${d} = ${f / d} días, más ${m} sin impresora.`,
        sirven: [`Faltan ${f} cajas`, `Entre todos etiquetan ${d} al día`, m === 1 ? "Un día no va a haber impresora: toca limpiarla" : "Dos días no va a haber impresora: toca arreglarla"], sobran: ["En la bodega son ocho personas", "El tráiler llega en viernes", "El mejor día hicieron 71"] };
    },
    (az) => {
      const q = de(az, [100, 200, 300]), d = de(az, [5, 10, 20]);
      return { pregunta: "¿Cuánto tiene que pagar el cliente?", unidad: "$", total: q * caja * (100 - d) / 100, como: `${q} × $${caja} = $${M(q * caja)}, menos ${d}% que son $${M(q * caja * d / 100)}.`,
        sirven: [`Pidió ${q} cajas`, `Cada caja cuesta $${caja}`, `Por pedir tantas se le baja ${d}%`], sobran: ["Las quiere el jueves", "Su hijo también es cliente", "Tiene tres sucursales"] };
    },
    (az) => {
      const k = de(az, [4, 5, 6]), h = de(az, [6, 8]);
      return { pregunta: "¿Cuánto gasta de luz el montacargas en un mes?", unidad: "$", total: k * h * 20 * 3, como: `${k} × ${h} = ${k * h} kilowatts al día. En 20 días son ${M(k * h * 20)}, a $3 cada uno.`,
        sirven: [`Gasta ${k} kilowatts por hora`, `Trabaja ${h} horas al día`, "Al mes trabaja 20 días", "Cada kilowatt cuesta $3"], sobran: ["El montacargas tiene 12 años", "El recibo llega el día 5"] };
    },
    (az) => {
      const r = de(az, [11_000, 12_000]), s = de(az, [37_000, 38_000]), l = de(az, [65_000, 70_000]) - r - s, total = (r + s + l) / 5;
      return { pregunta: "¿Cuánto cuesta tener abierto un solo día?", unidad: "$", total, como: `$${M(r)} + $${M(s)} + $${M(l)} = $${M(r + s + l)} a la semana. Entre 5 días.`,
        sirven: [`La bodega cuesta $${M(r)} a la semana`, `Los sueldos son $${M(s)} a la semana`, `Gasolina, luz y lo demás: $${M(l)} a la semana`, "Se abre 5 días a la semana"], sobran: ["La bodega mide 900 metros", "Los domingos descansan todos"] };
    },
    (az) => {
      const c = de(az, [2_000, 3_000, 4_000]), g = de(az, [20, 25, 40, 50]), h = caja - g;
      return { pregunta: "¿Cuántas cajas hay que vender al día para no perder?", unidad: "cajas", total: c / g, como: `Cada caja deja $${caja} − $${h} = $${g}. $${M(c)} ÷ ${g} = ${M(c / g)}.`,
        sirven: [`Abrir un día cuesta $${M(c)}`, `Cada caja se vende en $${caja}`, `Comprarla y moverla cuesta $${h}`], sobran: ["Ayer se vendieron 61", "Casi todos piden en la mañana", "Los del Valle venden más barato"] };
    },
    (az) => {
      const v = de(az, [2_000, 4_000]), k = de(az, [4, 5]), n = v / 100 / k, c = de(az, [60, 90, 120]);
      return { pregunta: "¿Cuánto costó conseguir a cada cliente nuevo?", unidad: "$", total: c, como: `1 de cada 100 son ${v / 100} personas. De ellas, 1 de cada ${k} hizo un pedido: ${n}. $${M(n * c)} ÷ ${n}.`,
        sirven: [`Los volantes costaron $${M(n * c)}`, `Se repartieron ${M(v)}`, "Una de cada 100 personas llamó", `De quienes llamaron, una de cada ${k} hizo un pedido`], sobran: ["Se repartieron en tres días", "Un perro se comió varios"] };
    },
    (az) => {
      const n = de(az, [400, 500, 600]), m = de(az, [3, 4, 5]), r = de(az, [10, 20]);
      return { pregunta: "De lo que llegó hoy, ¿cuántas cajas se pueden vender?", unidad: "cajas", total: n - n * m / 100 - r, como: `${m} de cada 100 son ${n * m / 100} golpeadas. ${n} − ${n * m / 100} − ${r}.`,
        sirven: [`Hoy llegaron ${n} cajas`, `${m} de cada 100 vienen golpeadas`, `${r} ya están apartadas`], sobran: ["Descargar toma una hora", "Ayer llegaron nueve golpeadas", "Chela firma cada tarima"] };
    },
    (az) => {
      const p = de(az, [2_000, 4_000, 5_000]), k = de(az, [20, 50]), d = de(az, [30, 40]), l = de(az, [300, 500]);
      return { pregunta: "¿Cuánto va a dejar el puesto en la feria?", unidad: "$", total: p / k * d - l, como: `${M(p)} ÷ ${k} = ${p / k} ventas. A $${d} son $${M(p / k * d)}, menos $${M(l)} del lugar.`,
        sirven: [`Van a ir ${M(p)} personas`, `Una de cada ${k} compra`, `Cada venta deja $${d}`, `El lugar cuesta $${M(l)}`], sobran: ["La feria empieza a las diez", "El puesto de junto vende helados"] };
    },
    (az) => {
      const c = de(az, [20_000, 30_000, 40_000]), i = de(az, [10, 20]), y = de(az, [5_000, 9_000]);
      return { pregunta: "¿Cuánto falta por pagarle al banco?", unidad: "$", total: c + c * i / 100 - y, como: `$${M(c)} más ${i}% son $${M(c + c * i / 100)}. Menos los $${M(y)} que ya se pagaron.`,
        sirven: [`El banco prestó $${M(c)}`, `Cobra ${i}% por prestarlo`, `Ya se le pagaron $${M(y)}`], sobran: ["El del banco silba en los pasillos", "Prestó el dinero un martes", "Regaló una pluma"] };
    },
    (az) => {
      const p = de(az, [6, 8, 10]), t = de(az, [1_500, 2_000, 2_500]), a = de(az, [3_000, 4_000]);
      return { pregunta: "¿Cuánto le toca a cada quien?", unidad: "$", total: t, como: `$${M(p * t + a)} − $${M(a)} = $${M(p * t)}. Entre ${p} personas.`,
        sirven: [`Hay $${M(p * t + a)} para repartir`, `Primero se apartan $${M(a)} para impuestos`, `Se reparte igual entre ${p} personas`], sobran: ["El año pasado tocó de $900", "Alguien pidió su parte en monedas"] };
    },
    (az) => {
      const d = de(az, [20_000, 40_000, 60_000]), q = de(az, [10, 20, 25]);
      return { pregunta: "Un cliente paga hoy, pero pide descuento. ¿Qué porcentaje se está quedando?", unidad: "por ciento", total: q, como: `Se queda con $${M(d * q / 100)} de $${M(d)}. ${q} de cada 100.`,
        sirven: [`Debe $${M(d)}`, `Ofrece pagar $${M(d - d * q / 100)} hoy mismo`], sobran: ["Tenía hasta el otro miércoles", "Paga en efectivo", "Lleva nueve años comprando"] };
    },
    (az) => {
      const m = de(az, [2, 3]), q = de(az, [120, 180, 240]), c = de(az, [15, 20]), n = q * m / 60;
      return { pregunta: `¿Cuánto cuesta el trabajo de surtir ${q} pedidos?`, unidad: "$", total: n * c * 4, como: `${q} × ${m} = ${q * m} minutos, que son ${n} horas. A $${c * 4} la hora.`,
        sirven: [`Surtir un pedido toma ${m} minutos`, `Hay que surtir ${q}`, `La hora de trabajo se paga a $${c * 4}`], sobran: ["La cinta se paga aparte", "A las doce todos paran a comer", "El récord es de Chela"] };
    },
    (az) => {
      const n = de(az, [6, 7, 8]), r = de(az, [5, 10]), h = de(az, [3, 4]);
      return { pregunta: "¿Cuántas personas tienen que quedarse para acabar hoy?", unidad: "personas", total: n, como: `En ${h} horas cada quien arma ${r} × ${h} = ${r * h}. ${n * r * h} ÷ ${r * h}.`,
        sirven: [`Faltan ${n * r * h} cajas`, `Cada persona arma ${r} por hora`, `Quedan ${h} horas`], sobran: ["En la bodega hay 11 bancos", "Mateo quiere poner música", "La cena corre por cuenta de Don Rubén"] };
    },
    (az) => {
      const c = de(az, [120, 160, 200, 240]);
      return { pregunta: "¿A cuánto hay que vender la caja?", unidad: "$", total: c * 1.25, como: `La cuarta parte de $${c} son $${c / 4}. $${c} + $${c / 4}.`,
        sirven: [`La fábrica la cobra a $${c}`, "Se quiere ganar la cuarta parte de lo que cuesta"], sobran: ["Los del Valle la venden sin factura", "La etiqueta es amarilla", "Hace tres años que no sube"] };
    },
    (az) => {
      const v = de(az, [4, 6, 8]), k = de(az, [5, 10]), c = de(az, [10, 20]);
      return { pregunta: "¿Cuántos viajes tiene que hacer Toño?", unidad: "viajes", total: v, como: `${k} tarimas de ${c} son ${k * c} cajas por viaje. ${M(v * k * c)} ÷ ${k * c}.`,
        sirven: [`Hay que llevar ${M(v * k * c)} cajas`, `En cada tarima caben ${c}`, `En el camión caben ${k} tarimas`], sobran: ["Cada viaje toma media hora", "Toño desayuna a las siete", "Las cajas llevan etiqueta"] };
    },
    (az) => {
      const p = de(az, [8, 9, 10]), s = de(az, [3_000, 4_000]), y = de(az, [10_000, 13_000]);
      return { pregunta: "¿Cuánto falta juntar para la nómina?", unidad: "$", total: p * s - y, como: `${p} × $${M(s)} = $${M(p * s)}. Menos los $${M(y)} que ya hay.`,
        sirven: [`Cobran ${p} personas`, `A cada una le tocan $${M(s)}`, `Ya hay $${M(y)} apartados`], sobran: ["Se paga en viernes", "A Chela le gusta que le paguen en efectivo", "El mes pasado se pagó tarde"] };
    },
    (az) => {
      const m = de(az, [3, 6, 9]), s = de(az, [500, 1_000]);
      return { pregunta: "¿En cuántos meses se paga solo el montacargas nuevo?", unidad: "meses", total: m, como: `Ahorra $${M(s)} × 4 = $${M(s * 4)} al mes. $${M(m * s * 4)} ÷ $${M(s * 4)}.`,
        sirven: [`El montacargas nuevo cuesta $${M(m * s * 4)}`, `Ahorra $${M(s)} a la semana`, "Cada mes son 4 semanas"], sobran: ["Solo lo hay en amarillo", "El viejo suena como un gato", "La garantía es de dos años"] };
    },
    (az) => {
      const p = de(az, [40, 50, 60]), d = de(az, [4, 5, 7]), a = de(az, [15, 25, 35]);
      return { pregunta: "¿Cuántas cajas hay que armar mañana para quedar al corriente?", unidad: "cajas", total: p + a, como: `Mañana deben ir ${p} × ${d + 1} = ${p * (d + 1)}. Menos las ${p * d - a} que ya están.`,
        sirven: [`El plan es armar ${p} al día`, `Ya pasaron ${d} días`, `Van ${p * d - a} armadas`], sobran: ["Ayer se fue la luz un rato", "El pedido es de la cadena", "Mateo promete llegar temprano"] };
    },
    (az) => {
      const k = de(az, [30, 40]), b = de(az, [180, 220]), r = de(az, [10, 20]), e = de(az, [100, 160]);
      return { pregunta: "¿Cuánto se ahorra comprándole directo a la fábrica?", unidad: "$", total: k * r - e, como: `Se ahorran $${r} por caja: ${k} × $${r} = $${k * r}. Menos $${e} de traerlas.`,
        sirven: [`Hacen falta ${k} cajas`, `En el mayoreo cuestan $${b + r} cada una`, `En la fábrica, $${b}`, `Traerlas de allá cuesta $${e}`], sobran: ["El del mayoreo cuenta chistes", "La fábrica cierra a las seis"] };
    },
    (az) => {
      const e = de(az, [2, 3, 4]), s = de(az, [10, 12]), c = de(az, [5, 8]);
      return { pregunta: "¿Cuánto cuesta dejarle una muestra a cada cliente?", unidad: "$", total: e * s * c, como: `${e} rutas × ${s} clientes = ${e * s} muestras. A $${c} cada una.`,
        sirven: [`Son ${e} rutas`, `En cada ruta hay ${s} clientes`, `Cada muestra cuesta $${c}`], sobran: ["Meche ya las envolvió", "Nely sale a las siete", "Un cliente ya pidió dos"] };
    },
  ];
}
