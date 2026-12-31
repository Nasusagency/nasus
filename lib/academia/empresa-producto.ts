/**
 * Producto en una empresa: quince días de cuidar lo que se hace y a quien lo hace. Trae lo que solo sabe ese puesto. En cada tarea la
 * opción 0 es la que cuesta, la 1 la que haría el becario y la 2 la fácil que se paga después (la pantalla las revuelve).
 */
import type { Mundo } from "./empresa-mundo";
import { arma, elige, n, o, oye, type Gente } from "./empresa-piezas";
import type { Dia } from "./guion";

const TONO = "Toño, del taller";

export function producto(x: Mundo, q: Gente): readonly Dia[] {
  const { cosas, uno, las } = x, g = x.o;
  return [
    {
      notas: [n(q.lupe, "Qué bueno que llegaste. Todos dicen «la empresa», pero somos ocho personas y Bertha. Hoy te enseño."), oye("Junto a la cafetera", "Ventas anda feliz con el contrato de la fiesta. Nadie lo ha leído completo.")],
      tarea: elige(q.lupe, `Primero haz ${uno}`, `Lupe lleva 22 años haciendo ${cosas}. Te puso un mandil enfrente: «Quien decide cómo se hacen, primero hace ${uno}».`,
        o(`Hacerl${g} complet${g}, de principio a fin`, 5, { fuerza: 1, animo: 3, equipo: 1 }, `Te quedó chuec${g}. Lupe l${g} puso en una repisa: «Así empezamos todos».`),
        o("Pedirle que te explique y tomar notas", 2, { fuerza: 1 }, "Llenaste tres hojas. Una se manchó de grasa: es la que más vas a usar."),
        o("Decirle que lo tuyo es decidir, no hacer", 1, { animo: -3 }, "«Ah», dijo Lupe. Y colgó el mandil.", "Le dijiste a Lupe que lo tuyo no era aprender a hacerlo")),
    },
    {
      notas: [n(q.lupe, "¿Buscas la receta? No hay papel. Está en mi cabeza y en la de Chayo. Nunca nos sentamos a escribirla.")],
      tarea: elige("El taller", "La receta no está escrita", "Si Lupe se enferma un día, nadie sabe cuánto lleva de cada cosa. Tú tampoco.",
        o("Escribirla con ella, paso por paso", 4, { fuerza: 3, bandera: "receta" }, "Salieron 31 pasos. El 14 dice: «Cuando suene bien»."),
        o("Grabarla mientras trabaja", 2, { fuerza: 1 }, "Son dos horas de video. En casi todo se le ve la espalda."),
        o("Dejarlo para cuando haya tiempo", 1, { fuerza: -2 }, "No va a haber tiempo.", "La receta sigue sin escribirse")),
    },
    {
      notas: [n("Un papel en la pared", `«Antes de que salga: ${x.prueba}». Es la letra de la tía Chayo. Hace meses que nadie lo hace.`), oye("En el taller", "Alguien dijo que ayer se fueron varias cajas sin que nadie las viera.")],
      tarea: elige("La pared del taller", "¿Quién revisa antes de que salga?", `La tía tenía una regla: ${x.prueba}. Quita tiempo, y por eso la dejaron.`,
        o("Regresar a su regla", 5, { confianza: 3, bandera: "revision" }, "De cada cien salieron cuatro que no servían. Son cuatro casas que ya no van a reclamar."),
        o("Revisar una caja de cada diez", 2, { confianza: 1 }, "Encontraste dos que no servían. Quién sabe cuántas se te fueron."),
        o("Confiar en que salen bien", 1, { confianza: -2 }, "Salieron rápido. Cómo salieron es otra cosa.", "Las cajas siguen saliendo sin que nadie las revise")),
    },
    {
      notas: [n(q.beto, "Los del taller me preguntan a mí si mañana sí hay sobre. ¿Yo qué les digo?")],
      tarea: elige("El taller", "Toño llega tarde todos los días", "Llega cuarenta minutos después. Los demás ya se molestaron. Nadie le ha preguntado por qué.",
        o("Preguntarle a solas qué pasa", 3, { animo: 4, equipo: 2, bandera: "tono" }, "Cruza toda la ciudad para dejar a su hija en la escuela. Le cambiaste el horario una hora. No ha vuelto a fallar."),
        o("Recordarles a todos la hora de entrada", 1, {}, "Pegaste un letrero. Toño lo leyó, a las 9:40."),
        o("Regañarlo frente a los demás", 1, { animo: -5 }, "Al otro día llegó temprano. No le habló a nadie.", "Se regañó a Toño frente a todo el taller")),
    },
    {
      notas: [n(q.lupe, "Hoy hay caras largas. Si no va a haber para todos, díganlo temprano. Esperar es lo peor.")],
      tarea: arma("Dos personas nuevas", "¿Qué vamos a hacer el lunes?", "Buenas. Nos dijeron que el lunes empezamos en empaque. Nunca hemos trabajado en un taller. ¿Nos puede escribir qué hay que hacer?",
        "Escríbeles para que el lunes puedan empezar sin ti.", ["Dice los pasos en orden", "Avisa con qué hay que tener cuidado", "Dice a quién preguntarle"], [
          ["Primero se revisa, luego se limpia y al final va a la caja, con la etiqueta hacia afuera.", 0],
          ["Nunca metan la mano cuando Bertha esté prendida, ni para sacar algo chiquito.", 1],
          ["Si algo no queda claro, Lupe está en la mesa del fondo. Pregunten las veces que haga falta.", 2],
          ["Bienvenidos. Aquí todos empezamos sin saber.", "paja"],
          ["Esta empresa tiene 22 años de historia.", "paja"],
          ["Es facilísimo, cualquiera lo hace.", "mal"],
          ["Fíjense en lo que hacen los demás y ahí van aprendiendo.", "mal"],
        ],
        [{ fuerza: 3, animo: 2 }, "Imprimieron tu mensaje. El lunes llegaron con la hoja doblada en la bolsa."],
        [{ fuerza: 1 }, "Contestaron con cuatro preguntas. Buenas preguntas."],
        [{ fuerza: -2, animo: -1 }, "«Ok, gracias». Se les nota el susto hasta por escrito."]),
    },
    {
      notas: [n(q.lupe, "Bertha amaneció calladita. Así da gusto.", "berthaBien"), n(q.lupe, "El parche ya se está despegando. Nada más te digo.", "berthaParche"), n(q.lupe, "¿Ya ves que sí era en serio lo del ruido?", "berthaIgual"),
        oye("En la entrada", "Vino un señor con bolsas sin etiqueta. Don Rubén lo saludó como si lo conociera.")],
      tarea: elige("El cajón de Lupe", "Algo nuevo para la tienda", `Llevan ocho años vendiendo ${las} de siempre. Lupe tiene un cajón lleno de ideas que nadie le ha pedido ver.`,
        o("Abrir el cajón y hacer tres pruebas con ella", 5, { aficion: 4, animo: 3, bandera: "nuevo" }, "Dos no funcionaron. La tercera la pidieron cuatro personas antes de cerrar."),
        o("Escoger una idea y hacerla", 3, { aficion: 2 }, "Quedó bien. Lupe preguntó por las otras."),
        o("Copiar una foto de internet", 1, { aficion: 1, confianza: -2 }, "Alguien comentó: «Esto ya lo vi en otro lado». Puso el enlace.", "Se copió un diseño de internet")),
    },
    {
      notas: [n(q.lupe, "Con tanto pedido no salimos. Hice la cuenta en una servilleta. No se la enseñes a todos, que se asustan.")],
      tarea: elige("Bertha", "Hoy le toca aceite", "Cada martes hay que pararla para limpiarla y ponerle aceite. Hoy es martes, y hay prisa.",
        o("Pararla y hacerlo bien", 3, { fuerza: 2, bandera: "aceite" }, "Lupe le habla mientras trabaja. Hoy tú también."),
        o("Hacerlo rápido, a la hora de la comida", 2, { fuerza: 1 }, "Quedó a medias. Pero quedó."),
        o("Dejarlo para el otro martes", 1, { bandera: "sinAceite" }, "Nadie lo notó. Bertha sí.", "No se le puso aceite a Bertha")),
    },
    {
      notas: [n(TONO, "Gracias por lo del horario. Mi hija le mandó esto: es Bertha, pero con ojos.", "tono"), oye("En el taller", "Dicen que Beto llegó pálido y que Operaciones lo metió a la oficina sin decir nada.")],
      tarea: elige("El taller", "Casi le da en el ojo", "En 22 años nadie ha usado lentes en el taller. Hoy a alguien le brincó un pedacito cerca del ojo. No pasó nada. Hoy.",
        o("Comprar lentes y ponértelos tú primero: $2,000", 3, { caja: -2_000, animo: 2, confianza: 2 }, "Se burlaron diez minutos. A las once ya todos los traían puestos."),
        o("Poner letreros", 1, {}, "Quedaron muy bonitos. Nadie los lee."),
        o("«Siempre se ha hecho así»", 1, { animo: -3 }, "Quien casi se lastima te oyó decirlo.", "En el taller siguen trabajando sin lentes")),
    },
    {
      notas: [n(q.lupe, "Dos de los míos se están durmiendo parados. No digas que yo te dije.")],
      tarea: elige("El taller", "Dos que no se hablan", "Toño y Mari trabajan en la misma mesa y llevan tres días sin hablarse. Se mandan recados contigo.",
        o("Sentarlos juntos y que cada quien cuente su versión", 3, { animo: 5, equipo: 2 }, "Era por una engrapadora. Y por tres años de otras cosas."),
        o("Cambiarlos de mesa", 1, { animo: 1 }, "Se acabaron los recados. El problema no."),
        o("Seguir pasando recados", 1, { animo: -3 }, "Ya van nueve hoy.", "Hay un pleito en el taller y nadie ha hecho nada")),
    },
    {
      notas: [n(q.lupe, "Cuando supe lo del niño me tuve que sentar. Dime qué necesitas y lo reviso contigo.")],
      tarea: elige("El taller", "¿Por qué pasó?", "Todos quieren saber quién tuvo la culpa. Tú necesitas saber qué falló. No es lo mismo.",
        o("Preguntar «¿por qué?» hasta llegar al fondo", 5, { confianza: 4, fuerza: 1, bandera: "causa" }, "Fueron cinco porqués. El último: «Porque nadie se atrevió a decir que íbamos demasiado rápido»."),
        o("Tirar esa caja y seguir", 2, { fuerza: -1 }, "Se fue la caja. Lo que la echó a perder sigue aquí."),
        o("Decir que fue quien la empacó", 1, { animo: -6 }, "Era su segunda semana.", "Se culpó a alguien nuevo sin revisar qué falló")),
    },
    {
      notas: [n(q.lupe, "¿Chayo en un crucero? Si se marea hasta en la bañera. Pero yo no dije nada.")],
      tarea: elige(q.lupe, "¿Hacemos una chiquita primero?", "Antes de hacer la pieza gigante, Lupe pregunta si hacen una maqueta para ver cómo se sostiene.",
        o("Hacerla y tratar de tirarla entre todos", 4, { animo: 3, bandera: "maqueta" }, "Se cayó dos veces. A la tercera se le colgó Toño, y aguantó."),
        o("Hacer los cálculos en papel", 2, {}, "Los números dicen que sí. Los números nunca la han visto."),
        o("Confiar en Lupe y ya", 1, { animo: -1 }, "«Confiar no es dejarme sola», dijo.", "Nadie probó cómo se sostiene la pieza gigante")),
    },
    {
      notas: [n(q.lupe, `Ese dibujo de ${x.nina} es mejor que todo lo mío, y llevo 22 años. Que quede dicho.`)],
      tarea: arma("Mari, del taller", "¿Cómo me quedó?", "Hice una caja nueva en mi casa, yo sola. Dime la verdad: ¿sí sirve?",
        "Contéstale. La caja es preciosa, pero se abre sola en cuanto la cargas.", ["Le dice qué hizo bien, con un detalle", "Le dice claro qué no funciona", "Le propone cómo seguir"], [
          ["Los colores se ven desde la puerta. Nadie había logrado eso.", 0],
          ["Se abre sola en cuanto la cargas, y así no la podemos mandar.", 1],
          ["¿La vemos mañana con Lupe? Creo que con otra pestaña cierra.", 2],
          ["Gracias por hacerla en tu tiempo libre.", "paja"],
          ["Todo se puede mejorar.", "paja"],
          ["Está perfecta, no le muevas nada.", "mal"],
          ["Mejor dedícate a lo tuyo.", "mal"],
        ],
        [{ animo: 5, fuerza: 1 }, "En la noche mandó una foto: ya cierra. A la pestaña le puso tu nombre."],
        [{ animo: 1 }, "«Va, gracias». Se quedó viendo la caja un rato."],
        [{ animo: -4 }, "La caja apareció en la basura, doblada con mucho cuidado."]),
    },
    {
      notas: [n(q.lupe, `${x.rival} tenía 17 años cuando llegó aquí a barrer. Yo le enseñé. No le digas que te conté.`)],
      tarea: elige("El taller", "Solo Lupe sabe el último paso", "Si el viernes amanece enferma, no hay fiesta.",
        o("Que hoy les enseñe a dos más", 4, { fuerza: 3, animo: 2 }, "Al principio les quitaba las cosas de las manos. A las seis ya nada más los veía."),
        o("Que lo deje escrito", 2, { fuerza: 1 }, "Es una hoja. Falta un truco: dijo que ese luego."),
        o("Confiar en que no se enferme", 1, { fuerza: -1 }, "Hoy tosió. Todo el taller volteó.", "El último paso sigue dependiendo de una sola persona")),
    },
    {
      notas: [n(q.lupe, "No es nada. Una venda y ya. Ni se te ocurra decirlo.")],
      tarea: elige("El calendario", "Mañana todo pasa una sola vez", "¿Lo ensayan hoy, aunque no haya tiempo?",
        o("Ensayar todo, con reloj", 5, { fuerza: 1, animo: 2, bandera: "ensayo" }, "La primera vez fallaron catorce cosas. La segunda, dos."),
        o("Repasarlo de palabra", 2, {}, "Todos dijeron que sí entendieron. Todos."),
        o("«Mañana lo resolvemos»", 1, { animo: -2 }, "Nadie preguntó nada. Mala señal.", "No se ensayó la entrega de la fiesta")),
    },
    {
      notas: [n(q.lupe, "Traje la foto de cuando abrimos: Chayo, yo y Bertha nueva. ¿Nos tomamos otra hoy?")],
      tarea: elige("Un niño de la escuela", "¿Puedo ayudar?", "Faltan veinte minutos y solo queda un detalle. Un niño pregunta si lo puede poner él.",
        o("Enseñarle cómo y dejar que lo ponga", 3, { animo: 4, aficion: 3 }, "Se tardó once minutos. La gente le aplaudió como si hubiera metido un gol."),
        o("Dejarlo ver de cerca", 1, { aficion: 1 }, "No parpadeó."),
        o("«Ahorita no, hay prisa»", 1, { aficion: -1 }, "Se fue a sentar. Sobraron quince minutos.")),
    },
  ];
}
