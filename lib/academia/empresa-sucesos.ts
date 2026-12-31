/**
 * Lo que rodea a la empresa: el periódico de cada día, lo que pregunta Don Rubén y las listas y cuentas de los juegos de la junta.
 * De los titulares sale el primero que aplique; el último de cada día siempre aplica.
 */
import { Mayus, type Mundo } from "./empresa-mundo";
import type { Escena } from "./fotos";
import type { Ping, Titular } from "./guion";
import type { Az } from "./juegos";
import type { Lista, Problema } from "./juegos-textos";

export function titularesDe(x: Mundo): Titular[] {
  const { cosas } = x, g = x.o, Clienta = Mayus(x.clienta);
  const primero = {
    deuda: "En el banco también preguntaron por ella. No quisieron decir para qué.", desconocida: "Les preguntamos a diez vecinos qué venden ahí. Cuatro dijeron que es una bodega.",
    "mala-fama": "Sí, es el taller del video: el de la boda que acabó en desastre. Lo han visto dos millones de personas.", rival: "Justo enfrente acaba de abrir otro taller, con luces de colores y música.", equipo: "Adentro, tres personas ya andan buscando otro trabajo.",
  }[x.problema];
  const t = (dia: number, si: string, foto: Escena, titular: string, nota: string): Titular => ({ dia, si, titular, nota, foto });
  return [
    t(1, "", "maleta", "La tía Chayo se va de crucero", `Después de 22 años le deja el taller a su sobrino Rubén. «No sabe nada de ${cosas}», dijo ella. «Por eso va a preguntar». ${primero}`),
    t(2, "viejosDonados", "cajas", `Regalan ${x.piezas(30)} ${cosas} y nadie sabe por qué`, `«Estaban guardad${g}s y servían», explicó Don Rubén. Se oía más sorprendido que nadie.`),
    t(2, "viejosBaratos", "fila", "Un letrero dice la verdad y se forma una fila", "Hubo quien le tomó foto al letrero y se fue sin comprar."),
    t(2, "viejosNuevos", "cajas", "¿De cuándo es lo que compré?", "Una vecina encontró dos fechas en su caja. Una estaba tachada."),
    t(2, "", "taller-noche", "Hay caras nuevas en el taller", "Anoche la luz se apagó a las nueve. Hacía meses que no pasaba."),
    t(3, "promesa3", "paquete", "«En tu casa en tres días»", `En El Diario pedimos ${x.uno}. Empezamos a contar hoy.`),
    t(3, "promesa7", "paquete", "Prometen siete días y a muchos les parece raro", "«Preferimos llegar antes que pedir perdón», dicen."),
    t(3, "", "plaza", `Ya empezaron los preparativos de ${x.fiesta}`, `${Clienta} colgó las primeras luces. «Lo demás ya no depende de mí», dijo.`),
    t(4, "avisaron", "puerta", "Tocaron la puerta para decir «nos equivocamos»", "En esa calle todavía lo platican."),
    t(4, "callaron", "vecinas", "Tres vecinas comparan lo que compraron", "Fue en la fila del pan. Las tres tenían el mismo problema."),
    t(4, "", "fila", "El de enfrente pone todo a la mitad", "«Solo hoy», dice el letrero. Es el mismo letrero de la semana pasada."),
    t(5, "lupeJefa", "manos", "Un nombre nuevo en la puerta", "«Lupe, jefa del taller». Ella pasó tres veces frente a la puerta sin que hiciera falta."),
    t(5, "lupeDolida", "taller-noche", "Ya no se oye cantar en el taller", "Los vecinos preguntan si pasó algo. Nadie les ha contestado."),
    t(5, "", "sobres", "Hoy es día de pago", "En la banqueta de enfrente ya están apostando."),
    t(6, "nominaTaller", "sobres", "El taller cobró. La oficina, no", "Lo contó una trabajadora. Pidió que pusiéramos eso y nada más."),
    t(6, "nominaMitad", "sobres", "La mitad para todos, también para los jefes", "«Por lo menos nos lo dijeron a la cara», contó un repartidor."),
    t(6, "nominaBanco", "sobres", "Pagaron completo", "El gerente del banco salió sonriendo. Eso casi nunca es buena noticia."),
    t(6, "nominaNadie", "taller-noche", "Esperaron sus sobres hasta las seis", "Nadie salió a explicar. La luz de la oficina seguía prendida."),
    t(6, "", "plaza", "Faltan dos semanas para la fiesta", `${Clienta} ya contó los días en voz alta. Dos veces.`),
    t(7, "regaloTodo", "celulares", "Tito Ondas baila con algo en la mano", "Dos millones de personas lo vieron. Ninguna supo de dónde era."),
    t(7, "regaloPoco", "celulares", "«ANUNCIO», con letras enormes", "Tito Ondas avisó que era pagado. Fue su video con más aplausos."),
    t(7, "", "inspeccion", "Esta semana revisan los talleres", `La inspectora ${x.inspectora} estrena libreta.`),
    t(8, "inspectoraVerdad", "inspeccion", "Un taller le mandó sus fallas a la inspectora", "Son nueve y vienen numeradas. «La 4 es grave», escribieron."),
    t(8, "sobre", "sobres", "Un sobre con $5,000 regresa a su dueño", `La inspectora ${x.inspectora} no dio nombres. En la banqueta sí los dieron.`),
    t(8, "", "inspeccion", "Hoy llega la inspectora", "«Nada más vengo a ver», dijo. Nadie le creyó."),
    t(9, "", "vecinas", `¿Cierra ${x.nombre}?`, "Empezó como un murmullo en la fila del pan. A mediodía ya tenía fecha."),
    t(10, "puertas", "fila", "Abrieron el taller y entró todo el mundo", "Una señora preguntó si podía volver mañana, pero a trabajar."),
    t(10, "demanda", "puerta", "Amenazan con demandar a sus vecinos", "El señor de la tienda ya no quiso opinar. Tampoco dar su nombre."),
    t(10, "negaron", "celulares", "«Es mentira», dicen", "Los que no habían oído el rumor ya lo oyeron."),
    t(10, "", "vecinas", "Sigue el rumor", "«A mí me dijo mi cuñado». Es la fuente más citada de la semana."),
    t(11, "retiroTodo", "cajas", "Pusieron una mesa en la banqueta y pidieron que les regresaran todo", "La primera en llegar fue la mamá del niño. Traía café para todos."),
    t(11, "retiroDia", "cajas", "Piden que les regresen lo de un solo día", "¿Y lo de los otros días? «Estamos casi seguros», dijeron."),
    t(11, "sinAdmitir", "puerta", "«Estamos investigando»", "Es todo lo que contestó la empresa. La mamá guardó el mensaje."),
    t(11, "", "plaza", "Es la última semana", `En la plaza ya no se puede pasar: están armando ${x.fiesta}.`),
    t(12, "rutaSegura", "cajas", "Las primeras cajas llegaron intactas", `${Clienta} las contó con una linterna, a las seis de la mañana.`),
    t(12, "esperaron", "tormenta", "Un aviso a tiempo", `«Hoy no, mañana sí». ${Clienta} dice que durmió como hacía meses.`),
    t(12, "", "tormenta", "Ya pasó lo peor", "La plaza amaneció entera. Falta todo lo demás."),
    t(13, "dibujoPermiso", "crayones", "La caja la dibujó una niña de 8 años", `${x.nina} firmó con crayón. Ya dio tres autógrafos.`),
    t(13, "dibujoRobado", "crayones", "Qué bonita caja", "Un papá dice que ese sol le parece conocido."),
    t(13, "", "humo", "Se quemó la máquina del taller de enfrente", `Nadie se lastimó. ${x.rival} sacó sus cajas a la banqueta, una por una.`),
    t(14, "prestaron", "manos", "Dos talleres, una sola máquina", "Anoche, Bertha trabajó para el de enfrente. Tuvimos que ir a verlo para creerlo."),
    t(14, "rivalNo", "barrer", "El de enfrente no pudo entregar", "Su cliente se fue con otro. Él se quedó barriendo."),
    t(14, "", "plaza", "Mañana es la fiesta", "Ya no hay lugar en los hoteles. Ni en las azoteas."),
    t(15, "discursoLupe", "microfono", "Hoy habla Lupe", "Nunca ha dicho un discurso. «Bertha tampoco», contestó."),
    t(15, "giganteNo", "fiesta", `¡Hoy es ${x.fiesta}!`, "Se esperan cinco mil personas. En medio de la plaza quedó un hueco."),
    t(15, "", "fiesta", `¡Hoy es ${x.fiesta}!`, "Se esperan cinco mil personas y algo enorme, tapado con una sábana."),
  ];
}

/** Uno por día. Cada semana hay un día en que reclama algo que no es cierto. */
export function pingsDe(): Ping[] {
  const p = (texto: string, casa?: string): Ping => ({ texto, ...(casa ? { casa } : {}) }), injusto = (texto: string): Ping => ({ texto, injusto: true });
  return [
    p("¿Ya terminaste? Es el primer día. No me hagas quedar mal con mi tía.", "¿Hay alguien ahí? Me dijeron que hoy trabajas desde tu casa. ¿Ya terminaste?"),
    p("Voy pasando por el pasillo, nada más. ¿Cómo va lo de hoy?", "Fui a buscarte al pasillo y no estabas. ¿Cómo va lo de hoy?"),
    injusto("Me dijeron que ayer te fuiste temprano y dejaste todo tirado."),
    p("¿Ya quedó? Le dije a mi cuñado que sí.", "Se oye un perro. ¿Estás trabajando? ¿Ya quedó?"),
    p("Es viernes y no he visto nada terminado. ¿Cómo vas?", "Te mandé tres mensajes. Bueno, dos. ¿Cómo vas?"),
    p("Empezamos semana. ¿Ya casi?", "Tu lámpara sale prendida, pero no sé si estás tú. ¿Ya casi?"),
    p("El de enfrente ya acabó lo de hoy. ¿Y tú?", "¿Sigues en pijama? No contestes eso. ¿Ya acabaste?"),
    injusto("Alguien me contó que lo del golpe se pudo evitar, y que fue por ti."),
    p("Todo el mundo me pregunta si cerramos. Dime que lo tuyo ya está."),
    p("¿Ya? ¿Ya? Perdón. Es que no dormí.", "¿Ya? Aquí se siente raro sin ti. ¿Ya terminaste?"),
    p("Se está poniendo feo allá afuera. ¿Te falta mucho?"),
    injusto("Vi la lista de lo que salió mal. Tu nombre está hasta arriba."),
    p("Faltan dos días. ¿Vas a tiempo?", "Faltan dos días y te veo lejísimos. ¿Vas a tiempo?"),
    p("¿Te falta mucho? A mí también. No sé ni de qué."),
    p("Ya está llegando la gente. ¿Ya está lo tuyo?"),
  ];
}

export function listasDe(x: Mundo): Lista[] {
  return [
    { titulo: "La agenda de Don Rubén", de: ["Ver al banco", "Buscar sus lentes", "Firmar cheques", "Regar las plantas", "Hablar con Lupe", "Comer", "Llamarle a su mamá"] },
    { titulo: "Los ganchos de los mandiles", de: ["Lupe", "Toño", "Mari", "Beto", "Chela", "Rafa", "Don Rubén"] },
    { titulo: "Las entregas de Beto", de: ["La biblioteca", "La panadería", "La señora Elvira", "La escuela", "La plaza", "El vecino del 8", "El hospital"] },
    { titulo: `El desfile de ${x.fiesta}`, de: ["La banda", "Los zancos", "Las abuelas", "La pieza gigante", "Los niños", "Las bicicletas", "Los perros"] },
    { titulo: "Las cajas de la bodega", de: ["Luces", "Listones", "Frascos", "Disfraces", "Papel", "Herramienta", "Retazos"] },
    { titulo: "Los puestos de la plaza", de: ["Juegos", "Comida", "Música", "Libros", "Flores", "Fotos", "Helados"] },
    { titulo: "Lo que Lupe hace al llegar", de: ["Barrer", "Prender a Bertha", "Ponerle aceite", "Contar cajas", "Hacer café", "Abrir ventanas", "Cantar"] },
    { titulo: "Los cajones de la tía Chayo", de: ["Recetas", "Postales", "Botones", "Recibos", "Fotos", "Llaves", "Dulces"] },
    { titulo: "Las canciones de la fiesta", de: ["La lenta", "La rápida", "La de la abuela", "La que nadie se sabe", "La del final", "La triste", "La del baile raro"] },
    { titulo: "Las fotos de la pared", de: ["El primer día", "Bertha nueva", "El primer pedido", "La inundación", "La boda de Mari", "El equipo", "El gato"] },
    { titulo: "La maleta de la tía Chayo", de: ["El sombrero", "Las sandalias", "El mapa", "El suéter", "La cámara", "Los lentes de sol", "La libreta"] },
    { titulo: "La comida del viernes", de: ["Sopa", "Arroz", "Agua de limón", "Ensalada", "Postre", "Café", "Pan"] },
    { titulo: "Los mensajes sin contestar", de: ["El banco", "La imprenta", "Una clienta", "El electricista", "La escuela", "El seguro", "Un número equivocado"] },
    { titulo: "El llavero del taller", de: ["La bodega", "La tienda", "El baño", "La oficina", "El candado", "El buzón", "La que nadie sabe"] },
    { titulo: "A quién le toca hacer café", de: ["Toño", "Mari", "Lupe", "Beto", "Don Rubén", "Chela", "Rafa"] },
    { titulo: "Lo que hay en el mostrador", de: ["La caja", "El timbre", "Los dulces", "La libreta", "El florero", "La lupa", "La pluma amarrada"] },
    { titulo: "Los letreros del taller", de: ["Cuidado con Bertha", "No correr", "Lávate las manos", "Hoy no se fía", "Apaga la luz", "Cierra la puerta", "Sonríe"] },
    { titulo: "La noche antes de la fiesta", de: ["Montar luces", "Probar el sonido", "Colgar listones", "Cenar", "Barrer la plaza", "Cargar cajas", "Dormir un rato"] },
    { titulo: "La primera fila", de: ["El banco", "La mamá de Don Rubén", "La señora Elvira", "La reportera", "Los del taller", "La bibliotecaria", "El de enfrente"] },
    { titulo: "Las mesas del taller", de: ["Cortar", "Pegar", "Revisar", "Pintar", "Secar", "Empacar", "Etiquetar"] },
  ];
}

const M = (n: number) => n.toLocaleString("es-MX");
const de = <T,>(az: Az, x: readonly T[]): T => x[Math.floor(az() * x.length)];
/** Los números se escogen para que la cuenta salga cerrada: se puede hacer hablando. */
export function problemasDe(x: Mundo): ((az: Az) => Problema)[] {
  const { cosas, uno, transporte } = x, g = x.o, cada = `Cada ${uno}`;
  return [
    (az) => {
      const e = de(az, [90, 120, 150, 180]), k = de(az, [3, 5]), d = de(az, [20, 30, 40]);
      return { pregunta: "¿Cuánto ganó hoy la tienda?", unidad: "$", total: e / k * d, como: `${e} ÷ ${k} = ${e / k} ventas. Cada una deja $${d}.`,
        sirven: [`Hoy entraron ${e} personas`, `Una de cada ${k} compró algo`, `Cada venta deja $${d} de ganancia`], sobran: ["La tienda abre a las diez", "Llovió un ratito en la tarde", "Dos personas entraron a preguntar la hora"] };
    },
    (az) => {
      const km = de(az, [40, 80, 120]), r = de(az, [8, 10]), l = km * 5 / r;
      return { pregunta: `¿Cuánto combustible gasta ${transporte} en una semana?`, unidad: "$", total: l * 24, como: `${km} × 5 = ${km * 5} kilómetros. Entre ${r} son ${M(l)} litros, a $24 cada uno.`,
        sirven: [`Beto recorre ${km} kilómetros al día`, "Trabaja 5 días a la semana", `Rinde ${r} kilómetros por litro`, "El litro cuesta $24"], sobran: ["Beto oye siempre la misma canción", "Hace unas 14 paradas al día"] };
    },
    (az) => {
      const p = de(az, [4, 5, 6]), h = de(az, [3, 4, 5]), v = de(az, [60, 70, 80]);
      return { pregunta: "¿Cuánto hay que pagar de horas extra?", unidad: "$", total: p * h * v * 2, como: `${p} personas × ${h} horas = ${p * h} horas. A $${v * 2} cada una, porque es el doble.`,
        sirven: [`Se quedaron ${p} personas`, `Cada quien trabajó ${h} horas de más`, `La hora normal se paga a $${v}`, "La hora extra se paga al doble"], sobran: ["Cenaron en el taller", "Toño se fue hasta las once"] };
    },
    (az) => {
      const c = de(az, [10, 20]), m = de(az, [2, 4, 6]), n = x.lote / c;
      return { pregunta: "¿Cuántas cajas hay que mandar a hacer para la fiesta?", unidad: "cajas", total: n + m, como: `${M(x.lote)} ÷ ${c} = ${n} cajas, más ${m} de repuesto.`,
        sirven: [`El pedido es de ${M(x.lote)} ${cosas}`, `En cada caja caben ${c}`, `Hay que tener ${m} cajas de más, por si se rompen`], sobran: ["Quien hace las cajas tarda cuatro días", "Las cajas pesan medio kilo"] };
    },
    (az) => {
      const f = de(az, [240, 360, 480]), d = de(az, [40, 60]), m = de(az, [1, 2]);
      return { pregunta: "¿En cuántos días se acaba el trabajo?", unidad: "días", total: f / d + m, como: `${f} ÷ ${d} = ${f / d} días, más ${m} que Bertha no trabaja.`,
        sirven: [`Faltan ${f} piezas`, `Entre todos hacen ${d} al día`, m === 1 ? "Un día hay que parar a Bertha para limpiarla" : "Dos días hay que parar a Bertha para arreglarla"], sobran: ["En el taller son ocho personas", "La fiesta es en viernes", "El mejor día hicieron 71"] };
    },
    (az) => {
      const q = de(az, [100, 200, 300]), v = de(az, [30, 40, 50]), d = de(az, [10, 20]);
      return { pregunta: "¿Cuánto tiene que pagar la escuela?", unidad: "$", total: q * v * (100 - d) / 100, como: `${q} × $${v} = $${M(q * v)}, menos ${d}% que son $${M(q * v * d / 100)}.`,
        sirven: [`La escuela quiere ${q} piezas de las chicas`, `Las chicas cuestan $${v}`, `Por comprar tantas se les baja ${d}%`], sobran: ["Las grandes cuestan el doble", "La directora pasa el jueves", "Son para 12 salones"] };
    },
    (az) => {
      const k = de(az, [4, 5, 6]), h = de(az, [6, 8]);
      return { pregunta: "¿Cuánto gasta Bertha de luz en un mes?", unidad: "$", total: k * h * 20 * 3, como: `${k} × ${h} = ${k * h} kilowatts al día. En 20 días son ${M(k * h * 20)}, a $3 cada uno.`,
        sirven: [`Gasta ${k} kilowatts por hora`, `Trabaja ${h} horas al día`, "Al mes trabaja 20 días", "Cada kilowatt cuesta $3"], sobran: ["Bertha tiene 22 años", "El recibo llega el día 5"] };
    },
    (az) => {
      const r = de(az, [8_000, 9_000]), s = de(az, [35_000, 36_000]), l = de(az, [50_000, 60_000]) - r - s, total = (r + s + l) / 5;
      return { pregunta: "¿Cuánto cuesta tener abierto un solo día?", unidad: "$", total, como: `$${M(r)} + $${M(s)} + $${M(l)} = $${M(r + s + l)} a la semana. Entre 5 días.`,
        sirven: [`La renta son $${M(r)} a la semana`, `Los sueldos son $${M(s)} a la semana`, `Luz, agua y lo demás: $${M(l)} a la semana`, "Se abre 5 días a la semana"], sobran: ["El local mide 90 metros", "Los domingos descansan todos"] };
    },
    (az) => {
      const c = de(az, [2_000, 3_000, 4_000]), v = de(az, [50, 60]), h = v - de(az, [20, 25]);
      return { pregunta: "¿Cuántas ventas hacen falta al día para no perder?", unidad: "ventas", total: c / (v - h), como: `Cada venta deja $${v} − $${h} = $${v - h}. $${M(c)} ÷ ${v - h} = ${M(c / (v - h))}.`,
        sirven: [`Abrir un día cuesta $${M(c)}`, `Cada pieza se vende en $${v}`, `Hacer cada pieza cuesta $${h}`], sobran: ["Ayer se vendieron 61", "La mayoría compra en la tarde", "El de enfrente vende a la mitad"] };
    },
    (az) => {
      const v = de(az, [20_000, 40_000]), k = de(az, [4, 5]), n = v / 100 / k, c = de(az, [60, 90, 120]);
      return { pregunta: "¿Cuánto costó conseguir a cada cliente nuevo?", unidad: "$", total: c, como: `1 de cada 100 son ${M(v / 100)} personas. De ellas, 1 de cada ${k} compró: ${n}. $${M(n * c)} ÷ ${n}.`,
        sirven: [`El anuncio costó $${M(n * c)}`, `Lo vieron ${M(v)} personas`, "Una de cada 100 entró a la tienda", `De quienes entraron, una de cada ${k} compró`], sobran: ["El anuncio duró tres días", "Salió el gato de la bodega"] };
    },
    (az) => {
      const n = de(az, [400, 500, 600]), m = de(az, [3, 4, 5]), r = de(az, [10, 20]);
      return { pregunta: `De lo que se hizo hoy, ¿cuánt${g}s se pueden vender?`, unidad: cosas, total: n - n * m / 100 - r, como: `${m} de cada 100 son ${n * m / 100} que no sirven. ${n} − ${n * m / 100} − ${r}.`,
        sirven: [`Hoy se hicieron ${n}`, `${m} de cada 100 salen mal`, `${r} ya están apartad${g}s`], sobran: ["Revisar toma una hora", "Ayer salieron mal nueve", "Lupe firma cada caja"] };
    },
    (az) => {
      const p = de(az, [2_000, 4_000, 5_000]), k = de(az, [20, 50]), d = de(az, [30, 40]), l = de(az, [300, 500]);
      return { pregunta: "¿Cuánto va a dejar el puesto de la fiesta?", unidad: "$", total: p / k * d - l, como: `${M(p)} ÷ ${k} = ${p / k} ventas. A $${d} son $${M(p / k * d)}, menos $${M(l)} del lugar.`,
        sirven: [`Van a ir ${M(p)} personas`, `Una de cada ${k} compra`, `Cada venta deja $${d}`, `El lugar cuesta $${M(l)}`], sobran: ["La música empieza a las seis", "El puesto de junto vende helados"] };
    },
    (az) => {
      const c = de(az, [20_000, 30_000, 40_000]), i = de(az, [10, 20]), y = de(az, [5_000, 9_000]);
      return { pregunta: "¿Cuánto falta por pagarle al banco?", unidad: "$", total: c + c * i / 100 - y, como: `$${M(c)} más ${i}% son $${M(c + c * i / 100)}. Menos los $${M(y)} que ya se pagaron.`,
        sirven: [`El banco prestó $${M(c)}`, `Cobra ${i}% por prestarlo`, `Ya se le pagaron $${M(y)}`], sobran: ["El gerente usa corbata de patitos", "Prestó el dinero un martes", "Regaló una pluma"] };
    },
    (az) => {
      const p = de(az, [6, 8, 10]), t = de(az, [1_500, 2_000, 2_500]), a = de(az, [3_000, 4_000]);
      return { pregunta: "¿Cuánto le toca a cada quien?", unidad: "$", total: t, como: `$${M(p * t + a)} − $${M(a)} = $${M(p * t)}. Entre ${p} personas.`,
        sirven: [`Hay $${M(p * t + a)} para repartir`, `Primero se apartan $${M(a)} para impuestos`, `Se reparte igual entre ${p} personas`], sobran: ["El año pasado tocó de $900", "Alguien pidió su parte en monedas"] };
    },
    (az) => {
      const d = de(az, [20_000, 40_000, 60_000]), q = de(az, [10, 20, 25]);
      return { pregunta: "Un cliente paga hoy, pero pide descuento. ¿Qué porcentaje se está quedando?", unidad: "por ciento", total: q, como: `Se queda con $${M(d * q / 100)} de $${M(d)}. ${q} de cada 100.`,
        sirven: [`Debe $${M(d)}`, `Ofrece pagar $${M(d - d * q / 100)} hoy mismo`], sobran: ["Tenía hasta el otro miércoles", "Es una cadena de tiendas", "Lleva tres años comprando"] };
    },
    (az) => {
      const m = de(az, [2, 3]), q = de(az, [120, 180, 240]), c = de(az, [15, 20]), n = q * m / 60;
      return { pregunta: `¿Cuánto cuesta el trabajo de hacer ${q} ${cosas}?`, unidad: "$", total: n * c * 4, como: `${q} × ${m} = ${q * m} minutos, que son ${n} horas. A $${c * 4} la hora.`,
        sirven: [`${cada} toma ${m} minutos`, `Hay que hacer ${q}`, `La hora de trabajo se paga a $${c * 4}`], sobran: ["El material se paga aparte", "Bertha hace una pausa a las doce", "El récord es de Mari"] };
    },
    (az) => {
      const n = de(az, [6, 7, 8]), r = de(az, [5, 10]), h = de(az, [3, 4]);
      return { pregunta: "¿Cuántas personas tienen que quedarse para acabar hoy?", unidad: "personas", total: n, como: `En ${h} horas cada quien hace ${r} × ${h} = ${r * h}. ${n * r * h} ÷ ${r * h}.`,
        sirven: [`Faltan ${n * r * h} piezas`, `Cada persona hace ${r} por hora`, `Quedan ${h} horas`], sobran: ["En el taller hay 11 bancos", "Toño quiere poner música", "La cena corre por cuenta de Don Rubén"] };
    },
    (az) => {
      const c = de(az, [20, 30, 40, 60]);
      return { pregunta: "¿A cuánto hay que vender la pieza?", unidad: "$", total: c * 1.5, como: `La mitad de $${c} son $${c / 2}. $${c} + $${c / 2}.`,
        sirven: [`Hacerla cuesta $${c}`, "Se quiere ganar la mitad de lo que cuesta hacerla"], sobran: ["El de enfrente la vende sin factura", "La etiqueta es amarilla", "Hace tres años que no sube"] };
    },
    (az) => {
      const v = de(az, [4, 6, 8]), k = de(az, [5, 10]), c = de(az, [10, 20]);
      return { pregunta: "¿Cuántos viajes tiene que hacer Beto?", unidad: "viajes", total: v, como: `${k} cajas de ${c} son ${k * c} por viaje. ${M(v * k * c)} ÷ ${k * c}.`,
        sirven: [`Hay que llevar ${M(v * k * c)} ${cosas}`, `En cada caja caben ${c}`, `En ${transporte} caben ${k} cajas`], sobran: ["Cada viaje toma media hora", "Beto desayuna a las siete", "Las cajas llevan un listón"] };
    },
    (az) => {
      const p = de(az, [8, 9, 10]), s = de(az, [3_000, 4_000]), y = de(az, [10_000, 13_000]);
      return { pregunta: "¿Cuánto falta juntar para la nómina?", unidad: "$", total: p * s - y, como: `${p} × $${M(s)} = $${M(p * s)}. Menos los $${M(y)} que ya hay.`,
        sirven: [`Cobran ${p} personas`, `A cada una le tocan $${M(s)}`, `Ya hay $${M(y)} apartados`], sobran: ["Se paga en viernes", "A Chela le gusta que le paguen en efectivo", "El mes pasado se pagó tarde"] };
    },
    (az) => {
      const m = de(az, [3, 6, 9]), s = de(az, [500, 1_000]);
      return { pregunta: "¿En cuántos meses se paga sola la máquina nueva?", unidad: "meses", total: m, como: `Ahorra $${M(s)} × 4 = $${M(s * 4)} al mes. $${M(m * s * 4)} ÷ $${M(s * 4)}.`,
        sirven: [`La máquina nueva cuesta $${M(m * s * 4)}`, `Ahorra $${M(s)} a la semana`, "Cada mes son 4 semanas"], sobran: ["Solo la hay en verde", "Bertha se va a poner celosa", "La garantía es de dos años"] };
    },
    (az) => {
      const p = de(az, [40, 50, 60]), d = de(az, [4, 5, 7]), a = de(az, [15, 25, 35]);
      return { pregunta: "¿Cuántas piezas hay que hacer mañana para quedar al corriente?", unidad: "piezas", total: p + a, como: `Mañana deben ir ${p} × ${d + 1} = ${p * (d + 1)}. Menos las ${p * d - a} que ya están.`,
        sirven: [`El plan es hacer ${p} al día`, `Ya pasaron ${d} días`, `Van ${p * d - a} hechas`], sobran: ["Ayer se fue la luz un rato", "El pedido lleva moño", "Rafa promete llegar temprano"] };
    },
    (az) => {
      const k = de(az, [30, 40]), b = de(az, [35, 45]), r = de(az, [10, 20]), e = de(az, [100, 160]);
      return { pregunta: "¿Cuánto se ahorra comprando el material de mayoreo?", unidad: "$", total: k * r - e, como: `Se ahorran $${r} por caja: ${k} × $${r} = $${k * r}. Menos $${e} de traerlas.`,
        sirven: [`Hacen falta ${k} cajas de material`, `En la tienda cuestan $${b + r} cada una`, `De mayoreo, $${b}`, `Traerlas de allá cuesta $${e}`], sobran: ["El que vende de mayoreo cuenta chistes", "La tienda cierra a las ocho"] };
    },
    (az) => {
      const e = de(az, [2, 3, 4]), s = de(az, [10, 12]), c = de(az, [5, 8]);
      return { pregunta: "¿Cuánto cuesta regalar una muestra a cada salón?", unidad: "$", total: e * s * c, como: `${e} escuelas × ${s} salones = ${e * s} muestras. A $${c} cada una.`,
        sirven: [`Son ${e} escuelas`, `Cada escuela tiene ${s} salones`, `Hacer una muestra cuesta $${c}`], sobran: ["En cada salón hay 30 personas", "El recreo es a las once", "Una directora ya dijo que sí"] };
    },
  ];
}
