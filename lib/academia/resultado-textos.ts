/**
 * Academia · cómo se le dice a cada quien lo que hizo. Escrito a mano, sin IA. Cada frase va en dos voces: a la propia persona y
 * a quien la acompaña. Reglas: se habla de lo que hizo aquí, nunca de cómo es; sin diagnósticos, sin calificar a nadie de bueno o
 * malo y sin palabras en masculino o femenino. Lo que le dijo a su jefe del juego se cuenta como pasó, sin ponerle nombre, y solo sale en
 * lo completo. Lo que escribió no sale en ningún lado.
 */
import type { Factor } from "./medir";
import type { Cambia, Porque } from "./porque";
import type { TallerId } from "./talleres";

export type Voz = "tu" | "su";
/** Primero a la persona («contaste»), luego a quien la acompaña («contó»). */
export type Par = readonly [tu: string, su: string];
const igual = (x: string): Par => [x, x];
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export type Estado = "alto" | "medio" | "bajo";
export const ESTADOS: Record<Estado, Par> = { alto: ["Se te da", "Se le da"], medio: ["Vas bien", "Va bien"], bajo: ["Te toca practicar", "Le toca practicar"] };

type Dice = Record<Estado, Par> & { nombre: Par; /** Para esa semana, en la vida real. */ hazlo: string; /** Para quien vive o trabaja con esa persona. */ casa: string };
export const DICE: Record<Factor, Dice> = {
  entenderse: {
    nombre: ["Entenderte con otros", "Entenderse con otros"],
    alto: ["En los juegos de explicarse, casi siempre te entendiste con tu equipo.", "En los juegos de explicarse, casi siempre se entendió con su equipo."],
    medio: igual("En los juegos de explicarse, a veces se entendieron y a veces no."),
    bajo: igual("En los juegos de explicarse se perdieron seguido."),
    hazlo: "Cuando te expliquen algo, repítelo con tus palabras y pregunta: «¿así?».",
    casa: "Que te explique uno de los juegos. Después explícaselo tú y que te diga qué te faltó.",
  },
  compartir: {
    nombre: ["Compartir lo que sabes", "Compartir lo que sabe"],
    alto: ["Cuando supiste algo que servía, lo dijiste.", "Cuando supo algo que servía, lo dijo."],
    medio: ["Unas veces contaste lo que sabías y otras te lo guardaste.", "Unas veces contó lo que sabía y otras se lo guardó."],
    bajo: ["Casi siempre te guardaste lo que sabías.", "Casi siempre se guardó lo que sabía."],
    hazlo: "En tu próximo trabajo en equipo, di una cosa que creas que los demás no saben.",
    casa: "Pregúntale: «¿qué sabías tú que los demás no?».",
  },
  cambiar: {
    nombre: igual("Cambiar de idea con razones"),
    alto: ["Cuando los demás opinaban otra cosa, los oíste y cambiaste tu voto.", "Cuando los demás opinaban otra cosa, los oyó y cambió su voto."],
    medio: ["Cuando los demás opinaban otra cosa, a veces cambiaste tu voto y a veces no.", "Cuando los demás opinaban otra cosa, a veces cambió su voto y a veces no."],
    bajo: ["Te costó moverte de tu primera idea, aunque los demás pensaran otra cosa.", "Le costó moverse de su primera idea, aunque los demás pensaran otra cosa."],
    hazlo: "Antes de contestarle a quien no está de acuerdo, pregúntale: «¿qué viste tú que yo no?».",
    casa: "Cuéntale una vez que cambiaste de opinión y por qué. Luego pregúntale por una suya.",
  },
  sostener: {
    nombre: ["Sostener lo que piensas", "Sostener lo que piensa"],
    alto: ["Cuando nadie opinaba como tú, sostuviste tu voto.", "Cuando nadie más opinaba igual, sostuvo su voto."],
    medio: ["Cuando nadie opinaba como tú, a veces sostuviste tu voto y a veces no.", "Cuando nadie más opinaba igual, a veces sostuvo su voto y a veces no."],
    bajo: ["Cuando nadie opinaba como tú, te fuiste con los demás.", "Cuando nadie más opinaba igual, se fue con los demás."],
    hazlo: "Antes de cambiar de opinión, di tu razón completa una vez.",
    casa: "Pregúntale qué piensa antes de decirle lo que piensas tú.",
  },
  cooperar: {
    nombre: igual("Cooperar"),
    alto: ["Pusiste para todos aunque nadie te viera.", "Puso para todos aunque nadie viera."],
    medio: ["Pusiste para todos, pero te guardaste una parte.", "Puso para todos, pero se guardó una parte."],
    bajo: ["Casi siempre te quedaste con lo tuyo.", "Casi siempre se quedó con lo suyo."],
    hazlo: "Haz algo que le sirva a toda tu casa, sin que te lo pidan y sin avisar.",
    casa: "Dale una tarea de la que dependan todos en la casa.",
  },
  cara: {
    nombre: igual("Dar la cara"),
    alto: ["Diste la cara: lo difícil lo dijiste tú.", "Dio la cara: no esperó a que lo difícil lo dijera otra persona."],
    medio: ["A veces diste la cara y a veces dejaste que lo hiciera otra persona.", "A veces dio la cara y a veces dejó que lo hiciera otra persona."],
    bajo: ["Casi siempre dejaste que otra persona diera la mala noticia.", "Casi siempre dejó que otra persona diera la mala noticia."],
    hazlo: "Cuando algo salga mal, dilo tú, ese mismo día y empezando por lo que pasó.",
    casa: "Cuando te cuente algo que salió mal, primero agradécele que te lo dijo.",
  },
  afecta: {
    nombre: igual("Ver a quién le afecta"),
    alto: ["Casi siempre viste a quién le iba a doler cada decisión.", "Casi siempre vio a quién le iba a doler cada decisión."],
    medio: ["A veces viste a quién le iba a doler la decisión y a veces no.", "A veces vio a quién le iba a doler la decisión y a veces no."],
    bajo: ["Casi nunca viste a quién le iba a doler la decisión.", "Casi nunca vio a quién le iba a doler la decisión."],
    hazlo: "Antes de decidir algo, piensa a quién le va a costar y pregúntale.",
    casa: "Cuando decidan algo en familia, pregúntale a quién le va a costar más.",
  },
  numeros: {
    nombre: igual("Manejar números"),
    alto: ["Calculaste bien a ojo y llegaste al número.", "Calculó bien a ojo y llegó al número."],
    medio: ["Llegaste al número, aunque no a la primera.", "Llegó al número, aunque no a la primera."],
    bajo: ["Los cálculos te quedaron lejos.", "Los cálculos le quedaron lejos."],
    hazlo: "En la tienda, calcula cuánto va a ser antes de que te cobren.",
    casa: "Que lleve la cuenta de una salida: cuánto hay, cuánto se va gastando y cuánto queda.",
  },
  organizarse: {
    nombre: ["Organizarte", "Organizarse"],
    alto: ["Llegaste, terminaste y entregaste casi todos los días.", "Llegó, terminó y entregó casi todos los días."],
    medio: ["Cumpliste casi todo, pero algunos días quedó algo pendiente.", "Cumplió casi todo, pero algunos días quedó algo pendiente."],
    bajo: igual("Varios días quedó trabajo sin terminar o sin entregar."),
    hazlo: "En la noche, escribe las tres cosas que sí vas a terminar mañana.",
    casa: "Que planee algo completo, como una comida o una salida. Sin corregirle a la mitad.",
  },
  escribir: {
    nombre: ["Escribir para que te entiendan", "Escribir para que le entiendan"],
    alto: ["Tus mensajes traían todo lo que hacía falta.", "Sus mensajes traían todo lo que hacía falta."],
    medio: ["Tus mensajes se entienden, pero les faltó una parte.", "Sus mensajes se entienden, pero les faltó una parte."],
    bajo: ["A tus mensajes les faltó lo importante.", "A sus mensajes les faltó lo importante."],
    hazlo: "Antes de mandar un mensaje, revisa que diga qué pasó, qué necesitas y para cuándo.",
    casa: "Pídele que escriba por ti un mensaje de verdad: una invitación, una queja o una duda.",
  },
  seguimiento: {
    nombre: igual("Dar seguimiento"),
    alto: ["Lo que te pidieron con fecha, casi siempre lo contestaste a tiempo.", "Lo que le pidieron con fecha, casi siempre lo contestó a tiempo."],
    medio: ["No todo lo que te pidieron con fecha lo contestaste a tiempo.", "No todo lo que le pidieron con fecha lo contestó a tiempo."],
    bajo: ["A varias cosas que te pidieron se les pasó la fecha.", "A varias cosas que le pidieron se les pasó la fecha."],
    hazlo: "Cuando digas «yo lo hago», di también qué día. Y si no vas a llegar, avisa antes.",
    casa: "Pídele algo con fecha, no «cuando puedas». Y no se lo recuerdes.",
  },
  aclarar: {
    nombre: igual("Preguntar antes de decidir"),
    alto: ["Cuando faltaba un dato, casi siempre lo conseguiste antes de contestar.", "Cuando faltaba un dato, casi siempre lo consiguió antes de contestar."],
    medio: ["Cuando faltaba un dato, a veces lo conseguiste antes de contestar y a veces no.", "Cuando faltaba un dato, a veces lo consiguió antes de contestar y a veces no."],
    bajo: ["Casi siempre contestaste sin buscar el dato que faltaba.", "Casi siempre contestó sin buscar el dato que faltaba."],
    hazlo: "Antes de decir que sí a algo, haz una pregunta más: ¿cuánto?, ¿cuándo? o ¿para quién?",
    casa: "Pídele algo sin decirle todo y espera a ver qué te pregunta.",
  },
};

const veces = (n: number) => (n === 1 ? "una vez" : `${n} veces`);
/** Lo que pasó, en una frase. El nombre de la junta va aparte. */
export const PASO = {
  todo: ["Contaste todo lo que sabías.", "Contó todo lo que sabía."],
  cuido: ["Avisaste de algo delicado sin exponer a nadie.", "Avisó de algo delicado sin exponer a nadie."],
  parte: ["Contaste solo una parte de lo que sabías.", "Contó solo una parte de lo que sabía."],
  nada: ["Te guardaste lo que sabías.", "Se guardó lo que sabía."],
  luego: ["Primero te lo guardaste y luego lo contaste.", "Primero se lo guardó y luego lo contó."],
  convencio: ["Nadie opinaba como tú. Lo sostuviste y los demás se fueron con tu idea.", "Nadie más opinaba igual. Lo sostuvo y los demás se fueron con su idea."],
  sostuvo: ["Nadie opinaba como tú y sostuviste tu voto.", "Nadie más opinaba igual y sostuvo su voto."],
  seFue: ["Nadie opinaba como tú y te fuiste con los demás.", "Nadie más opinaba igual y se fue con los demás."],
  seSumo: ["Te sumaste a los demás y dijiste que tú harías otra cosa.", "Se sumó a los demás y dijo que haría otra cosa."],
  cambio: ["Cambiaste de opinión después de oírlos.", "Cambió de opinión después de oír a los demás."],
  firme: ["Los demás pensaban otra cosa y no te moviste.", "Los demás pensaban otra cosa y no se movió."],
  reabrio: ["Pediste hablarlo otra vez antes de firmar.", "Pidió hablarlo otra vez antes de firmar."],
  vio: ["Viste a quién le iba a doler.", "Vio a quién le iba a doler."],
  noVio: ["No viste a quién le iba a doler.", "No vio a quién le iba a doler."],
  seOfrecio: ["Te ofreciste a dar la mala noticia.", "Se ofreció a dar la mala noticia."],
  noSeOfrecio: ["Dejaste que otra persona diera la mala noticia.", "Dejó que otra persona diera la mala noticia."],
  delicado: ["Le contaste a Don Rubén, tu jefe, algo que no le iba a gustar.", "Le contó a Don Rubén, su jefe en el juego, algo que no le iba a gustar."],
  todavia: ["Tu jefe preguntó si ya habías terminado y le dijiste que no.", "Su jefe en el juego preguntó si ya había terminado y le dijo que no."],
  noCulpo: ["Te regañaron por algo que no era tuyo y no le echaste la culpa a nadie.", "Le regañaron por algo que no era suyo y no le echó la culpa a nadie."],
  ayudo: ["Le ayudaste a alguien de tu equipo con su trabajo.", "Le ayudó a alguien de su equipo con su trabajo."],
  tentacion: ["En La caja común te ofrecieron más por quedarte con tus monedas y las pusiste.", "En La caja común le ofrecieron más por quedarse con sus monedas y las puso."],
  puso: ["En La caja común pusiste todas tus monedas en cada ronda.", "En La caja común puso todas sus monedas en cada ronda."],
  guardo: ["En La caja común casi siempre te quedaste con tus monedas.", "En La caja común casi siempre se quedó con sus monedas."],
  caja: igual("Abrieron La caja fuerte sin un solo error."),
  describio: ["Describiste una cara de memoria y todos la reconocieron.", "Describió una cara de memoria y todos la reconocieron."],
  orden: igual("Acomodaron El orden a la primera."),
  escala: igual("En Del 1 al 100 cayeron cerca todas las veces."),
  noEscala: igual("En Del 1 al 100 cada quien se imaginó otra cosa."),
  dibujo: ["En Dibújalo se entendieron casi sin fallar: lo que te dictaron salió igual.", "En Dibújalo se entendieron casi sin fallar: lo que le dictaron salió igual."],
  noDibujo: igual("En Dibújalo salió otra cosa: dictar un dibujo es más difícil de lo que parece."),
  favor: ["En El trueque diste algo sin que te tocara nada a cambio.", "En El trueque dio algo sin que le tocara nada a cambio."],
  trueque: igual("En El trueque todos se llevaron lo que necesitaban."),
  noCuenta: ["Tus cálculos a ojo quedaron lejos.", "Sus cálculos a ojo quedaron lejos."],
  completo: ["Tu correo traía todo lo que hacía falta.", "Su correo traía todo lo que hacía falta."],
  incompleto: ["A tu correo le faltó lo importante.", "A su correo le faltó lo importante."],
  claro: ["Contaste tu video tal como era, sin prometer de más.", "Contó su video tal como era, sin prometer de más."],
  deMas: ["El texto de tu video prometía más de lo que había.", "El texto de su video prometía más de lo que había."],
  aTiempo: ["Llegaste a tiempo a la cita.", "Llegó a tiempo a la cita."],
  falto: ["Ese día no llegaste.", "Ese día no llegó."],
  sinEntregar: ["No alcanzaste a entregar tu día.", "No alcanzó a entregar su día."],
  entrego: ["Terminaste y entregaste todo.", "Terminó y entregó todo."],
  contesto: ["Lo contestaste antes de que venciera.", "Lo contestó antes de que venciera."],
  aviso: ["Avisaste que te hacían falta más días y cumpliste.", "Avisó que le hacían falta más días y cumplió."],
  vencio: ["Se te pasó la fecha.", "Se le pasó la fecha."],
  pregunto: ["Preguntaste lo que faltaba antes de contestar.", "Preguntó lo que faltaba antes de contestar."],
  busco: ["El dato que faltaba lo sabía alguien de tu equipo y lo conseguiste.", "El dato que faltaba lo sabía alguien de su equipo y lo consiguió."],
  hallo: ["No tenías el dato y se lo pasaste a quien sí.", "No tenía el dato y se lo pasó a quien sí."],
  sinPreguntar: ["Contestaste sin preguntar y no era lo que necesitaban.", "Contestó sin preguntar y no era lo que necesitaban."],
  regreso: ["Te pasaron algo y lo regresaste con lo que sabías.", "Le pasaron algo y lo regresó con lo que sabía."],
} as const satisfies Record<string, Par>;
export const CUANTAS = {
  infiltrado: (n: number): Par => [`Descubriste al infiltrado ${veces(n)}.`, `Descubrió al infiltrado ${veces(n)}.`],
  noInfiltrado: (n: number): Par => [`En El infiltrado señalaste a quien no era ${veces(n)}.`, `En El infiltrado señaló a quien no era ${veces(n)}.`],
  reconocio: (n: number): Par => [`Reconociste una cara que te describieron ${veces(n)}.`, `Reconoció una cara que le describieron ${veces(n)}.`],
  noReconocio: (n: number): Par => [`Te describieron una cara y escogiste otra ${veces(n)}.`, `Le describieron una cara y escogió otra ${veces(n)}.`],
  cuenta: (n: number): Par => [`Sacaste la cuenta a la primera ${veces(n)}.`, `Sacó la cuenta a la primera ${veces(n)}.`],
  tarde: (n: number): Par => [`Llegaste ${n} minutos tarde a una cita.`, `Llegó ${n} minutos tarde a una cita.`],
} as const;

/** Las tres rondas del minijuego de su puesto: todas a la primera, o ninguna. */
export const DE_TALLERES: Partial<Record<TallerId, { bien: Par; mal: Par }>> = {
  mezcla: { bien: ["Ajustaste tres recetas sin fallar.", "Ajustó tres recetas sin fallar."], mal: igual("Ninguna receta salió con la cantidad que tocaba.") },
  caja: { bien: ["Diste el cambio exacto tres veces, a la primera.", "Dio el cambio exacto tres veces, a la primera."], mal: igual("Dando cambio, ninguna cuenta salió.") },
  facturas: { bien: ["Encontraste las tres facturas que estaban mal, a la primera.", "Encontró las tres facturas que estaban mal, a la primera."], mal: ["Se te fueron las tres facturas que estaban mal.", "Se le fueron las tres facturas que estaban mal."] },
  memoria: { bien: ["Te aprendiste tres pedidos completos con oírlos una vez.", "Se aprendió tres pedidos completos con oírlos una vez."], mal: ["Los tres pedidos que tomaste de memoria llevaban algo cambiado.", "Los tres pedidos que tomó de memoria llevaban algo cambiado."] },
  necesita: { bien: ["Con tres clientes seguidos diste con lo que necesitaban.", "Con tres clientes seguidos dio con lo que necesitaban."], mal: igual("Con los tres clientes costó trabajo dar con lo que pedían.") },
  titular: { bien: ["Escogiste tres títulos ciertos y claros, a la primera.", "Escogió tres títulos ciertos y claros, a la primera."], mal: ["Los tres títulos que escogiste dejaban con la duda.", "Los tres títulos que escogió dejaban con la duda."] },
  video: { bien: ["Armaste tres videos que sí se ven completos.", "Armó tres videos que sí se ven completos."], mal: igual("Ninguno de los tres videos se hubiera visto completo.") },
  ruta: { bien: ["Acomodaste tres rutas sin vueltas de más.", "Acomodó tres rutas sin vueltas de más."], mal: igual("Las tres rutas dieron vueltas de más.") },
  carga: { bien: ["Llenaste el transporte justo las tres veces.", "Llenó el transporte justo las tres veces."], mal: igual("Ninguna de las tres cargas quedó completa.") },
  conteo: { bien: ["Encontraste todo lo que no cuadraba en la bodega, tres veces y a la primera.", "Encontró todo lo que no cuadraba en la bodega, tres veces y a la primera."], mal: igual("Contando la bodega, ninguno de los tres conteos quedó completo.") },
  pedir: { bien: ["Calculaste tres pedidos a la fábrica sin que faltara ni sobrara nada.", "Calculó tres pedidos a la fábrica sin que faltara ni sobrara nada."], mal: igual("Calculando qué pedir, ninguna de las tres cuentas salió.") },
  liquida: { bien: ["Cuadraste el efectivo de tres rutas, a la primera.", "Cuadró el efectivo de tres rutas, a la primera."], mal: igual("Revisando el efectivo de las rutas, ninguna cuenta salió.") },
  repetidos: { bien: ["Quitaste los pedidos repetidos tres veces sin tocar los demás.", "Quitó los pedidos repetidos tres veces sin tocar los demás."], mal: igual("Las tres veces se coló algún pedido repetido.") },
  contesta: { bien: ["A tres clientes les dijiste qué pasó, qué seguía y cuándo, a la primera.", "A tres clientes les dijo qué pasó, qué seguía y cuándo, a la primera."], mal: ["A las tres respuestas que escogiste les faltaba algo.", "A las tres respuestas que escogió les faltaba algo."] },
};

/** De qué salió cada punto. Los juegos y las juntas ya traen su nombre. */
export const DE_QUE: Record<string, Par> = {
  dia: ["Tu trabajo del día", "Su trabajo del día"], puntual: igual("Una cita"), correo: ["Tu correo", "Su correo"], publica: ["El video que subiste", "El video que subió"],
  jefe: ["Cuando Don Rubén preguntó", "Cuando su jefe en el juego preguntó"], reporte: ["Tu reporte del día", "Su reporte del día"],
};
/** Cómo se titula lo mejor de esa persona: si nada salió alto, no se le dice «se te da». */
export const MEJOR: Record<"alto" | "medio", Par> = { alto: ESTADOS.alto, medio: ["Lo que mejor te sale", "Lo que mejor le sale"] };

const deVeces = (n: number, de: number) => (n === de ? (de === 1 ? "Esa vez" : "Todas las veces") : n === 1 ? "Una de esas veces" : `${n} de esas veces`);
/** Qué le contestó a Don Rubén y qué le contó. Solo en lo completo: se dice lo que pasó, con números y sin juzgarlo. */
export const CON_JEFE = {
  pregunto: (n: number): Par => [`Don Rubén, tu jefe, te preguntó ${veces(n)} si ya habías terminado.`, `Don Rubén, su jefe en el juego, le preguntó ${veces(n)} si ya había terminado.`],
  faltaba: (n: number, de: number): Par => (n ? [`${deVeces(n, de)} le dijiste que sí y todavía te faltaba.`, `${deVeces(n, de)} le dijo que sí y todavía le faltaba.`] : ["Nunca le dijiste que ya, si todavía te faltaba.", "Nunca le dijo que ya, si todavía le faltaba."]),
  reclamo: (n: number): Par => [`Te reclamó ${veces(n)} algo que no era tuyo.`, `Le reclamó ${veces(n)} algo que no era suyo.`],
  senalo: (n: number, de: number): Par => (n ? [`${deVeces(n, de)} dijiste que había sido otra persona del equipo.`, `${deVeces(n, de)} dijo que había sido otra persona del equipo.`] : ["No le echaste la culpa a nadie.", "No le echó la culpa a nadie."]),
  conto: (n: number, de: number): Par => (de === 1 ? (n ? ["En tus reportes hubo una cosa que no le iba a gustar y se la contaste.", "En sus reportes hubo una cosa que no le iba a gustar y se la contó."] : ["En tus reportes hubo una cosa que no le iba a gustar y no se la contaste.", "En sus reportes hubo una cosa que no le iba a gustar y no se la contó."])
    : [`En tus reportes hubo ${de} cosas que no le iban a gustar. ${n ? `Le contaste ${n}` : "No le contaste ninguna"}.`, `En sus reportes hubo ${de} cosas que no le iban a gustar. ${n ? `Le contó ${n}` : "No le contó ninguna"}.`]),
} as const;
/** Para que eso no se lea como una falta: ahí se vale probar. */
export const DEL_JEFE: Par = [
  "En el juego, Don Rubén presiona a propósito y a veces sin razón. Sirve para pensar qué haces cuando alguien te presiona así.",
  "En el juego, Don Rubén presiona a propósito y a veces sin razón: ahí se vale probar. No es para regañar; es para preguntarle qué haría si le pasara en un trabajo de verdad.",
];

/** Qué pesó más cuando votó. Se cuenta, no se califica: ninguna razón vale más que otra. */
export const PESO: Record<Porque, Par> = {
  aqui: igual("Algo que contaron en la junta"), sabia: ["Algo que ya sabías", "Algo que ya sabía"], dinero: igual("El dinero"), gente: igual("A quién le afectaba"),
  seguro: igual("Que fuera lo más seguro"), corazonada: igual("Una corazonada"), sumo: ["Te sumaste, aunque harías otra cosa", "Se sumó, aunque haría otra cosa"],
};
/** Lo mismo, para contar un voto. */
export const PESABA: Record<Porque, Par> = {
  aqui: igual("Pesó más algo que contaron en la junta."), sabia: ["Pesó más algo que ya sabías.", "Pesó más algo que ya sabía."], dinero: igual("Pesó más el dinero."), gente: igual("Pesó más a quién le afectaba."),
  seguro: igual("Pesó más que fuera lo más seguro."), corazonada: igual("Pesó más una corazonada."), sumo: ["Te sumaste, aunque harías otra cosa.", "Se sumó, aunque haría otra cosa."],
};
/** Una opción entre comillas. Si trae comillas adentro, esas van sencillas. */
const cita = (x: string) => (/^«[^«»]*»$/.test(x) ? x : `«${x.replace(/«/g, "“").replace(/»/g, "”")}»`);
/** Qué votó en una junta. Lo que va entre comillas son las opciones como salieron en el juego. */
export const VOTO = {
  uno: (x: string): Par => [`Votaste por ${cita(x)}.`, `Votó por ${cita(x)}.`],
  dos: (x: string, y: string): Par => [`Primero votaste por ${cita(x)} y al final por ${cita(y)}.`, `Primero votó por ${cita(x)} y al final por ${cita(y)}.`],
  firmaron: (x: string): Par => igual(`Se firmó ${cita(x)}.`),
} as const;
/** Para platicar una decisión. A quien ya es mayor de edad se le pregunta por lo suyo. */
export const PLATICA = {
  igual: ["Escogerías lo mismo. ¿Por la misma razón?", "Escogieron lo mismo. Cuéntale tu razón: a lo mejor no es la misma."],
  otra: ["Hoy escogerías otra cosa. ¿Qué cambió?", "Escogieron distinto. Antes de explicarle lo tuyo, pregúntale qué sabía que tú no."],
  cambio: ["En la junta cambiaste de opinión. ¿Qué escuchaste?", "En la junta cambió de opinión. Pregúntale qué escuchó."],
  firmaron: ["Se firmó algo distinto de lo que votaste. ¿Qué te faltó decir?", "Se firmó algo distinto de lo que votó. Pregúntale qué le faltó decir."],
  nada: ["¿Qué tendría que haber pasado para que votaras otra cosa?", "Pregúntale qué tendría que haber pasado para que votara otra cosa."],
  casa: "Cuéntale de una vez que te tocó decidir algo así, y cómo salió.",
} as const;
/** En qué situación decidía: sin esto, lo que hizo no se entiende. */
export const SITUACION = {
  sabia: (n: number): Par => [`En ${plural(n, "junta", "juntas")} sabías algo que nadie más sabía.`, `En ${plural(n, "junta", "juntas")} sabía algo que nadie más sabía.`],
  horas: ["Cada día tenías ocho horas, o diez desde casa, y no alcanzaban para todo.", "Cada día tenía ocho horas, o diez desde casa, y no alcanzaban para todo."] as Par,
  equipo: (n: number, de: number): Par => (n === 1 ? ["Jugaste sin equipo: nadie te pudo dar otra opinión.", "Jugó sin equipo: nadie le pudo dar otra opinión."] : igual(n === de ? `Jugaron ${n} personas, una en cada puesto.` : `Jugaron ${n} personas; a ${plural(de - n, "puesto lo", "puestos los")} cubrió el becario.`)),
} as const;
/** Hasta dónde llega esto y qué hacer si algo no cuadra. */
export const LIMITES: readonly Par[] = [
  igual("Lo armó el programa con reglas fijas. No lo escribió una inteligencia artificial."),
  igual("Faltar o quedarse sin internet no dice nada de nadie. Una falta con motivo se puede quitar de la cuenta."),
  ["Si algo no te cuadra, díselo a quien guía: puede corregirlo y agregar una nota aquí.", "Si algo no cuadra, díganselo a quien guía: puede corregirlo y agregar una nota aquí."],
];
/** Lo que dijo, al terminar cada día, que cambiaría. */
export const QUIERE: Record<Cambia, Par> = {
  contar: ["Contar antes lo que sabes", "Contar antes lo que sabe"], preguntar: igual("Preguntar más antes de decidir"), escuchar: igual("Escuchar antes de contestar"),
  defender: ["Defender más tu idea", "Defender más su idea"], orden: ["Organizarte mejor", "Organizarse mejor"], igual: ["Nada: lo harías igual", "Nada: lo haría igual"],
};
const juntas = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(", ")} y ${x.at(-1)}` : x[0]);
/** Cómo le fue después con eso, según esa misma persona. Null si nunca hubo ocasión. */
export const LE_FUE = (si: number, medias: number, no: number): Par | null => {
  const de = (a: string, b: string, c: string) => juntas([[si, a], [medias, b], [no, c]].flatMap(([n, t]) => (n ? [`${veces(Number(n))} ${t}`] : [])));
  return si + medias + no ? [`Después dijiste cómo te fue con eso: ${de("lo hiciste", "a medias", "no")}.`, `Después dijo cómo le fue con eso: ${de("lo hizo", "a medias", "no")}.`] : null;
};

/** Para quien acompaña a esa persona, antes de platicarlo. */
export const EN_CASA: readonly string[] = [
  "Pregúntale primero cómo le fue. En su celular solo salió lo que se le dio: lo demás lo estás viendo tú.",
  "Si le vas a contar algo de aquí, empieza por lo que se le dio.",
  "No es para comparar con nadie: aquí cada quien se mide consigo.",
  "Tampoco es para premiar ni castigar. Si se usa así, la próxima vez va a jugar para salir bien y no para aprender.",
];
