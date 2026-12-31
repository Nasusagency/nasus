/** Redes y prensa en una empresa: quince días de contar lo que pasa sin inventar. Mismas reglas al escribir que en `empresa-producto.ts`. */
import type { Mundo } from "./empresa-mundo";
import { arma, elige, n, o, oye, type Gente } from "./empresa-piezas";
import type { Dia } from "./guion";

export function redes(x: Mundo, q: Gente): readonly Dia[] {
  const { cosas, uno, las } = x, g = x.o;
  return [
    {
      notas: [n(q.reportera, "Supe que hay gente nueva. Les doy tres semanas. No es grosería, es una apuesta que hicimos en la redacción."), oye("En el pasillo", `Ventas le dijo a alguien por teléfono: «Sí, sí, recién hech${g}s». Traía cara de susto.`)],
      tarea: elige("La cuenta de la empresa", "La última publicación tiene dos años", "Es una foto borrosa de Bertha. Tiene cuatro corazones, y uno es de la tía. Te toca hacer la primera.",
        o("Contar quiénes son y qué van a intentar", 4, { aficion: 4, confianza: 2 }, "Salieron los ocho del taller, despeinados. Primer comentario: «Yo pensé que ya habían cerrado»."),
        o("Subir una foto bonita", 1, { aficion: 1 }, "Nueve corazones. Dos son de tu familia."),
        o("Comprar 5,000 seguidores: $500", 1, { caja: -500, aficion: 3, bandera: "seguidores" }, "Ya son 5,009. Los 5,000 nuevos se llaman casi igual y ninguno habla.", "Se compraron 5,000 seguidores que no existen")),
    },
    {
      notas: [n("Dos reseñas", "«Tardó seis días y nadie me avisó». «Nunca contestan». Las dos son de esta semana.")],
      tarea: elige(q.jefe, "Diez reseñas de cinco estrellas", "Que las escriban mis sobrinos. Son listos y tienen celular. ¿Quién se va a dar cuenta?",
        o("Pedirle su opinión a quien sí compró", 4, { confianza: 4, aficion: 1, jefe: -1 }, "Escribieron once: nueve buenas, una regular y una que solo dice «ok»."),
        o("Dejarlo para después", 1, {}, "Don Rubén preguntó dos veces. Siguen con tres estrellas."),
        o("Que las escriban los sobrinos", 1, { aficion: 3, jefe: 3, bandera: "resenas" }, "Las diez dicen «exelente servicio». Las diez, con la misma falta.")),
    },
    {
      notas: [oye("En el taller", "Alguien vio esas cajas antes de que salieran y no dijo nada. Voltearon a ver a Producto.")],
      tarea: elige("La imprenta", "Ya están pegados los 200 carteles", "Dicen «HOY EMPESAMOS». Con S. Nadie los revisó. Tú tampoco.",
        o("Reírse y premiar a quien encuentre uno", 3, { caja: -500, aficion: 6 }, "«Se busca a quien nos enseñe a escribir». Media ciudad anda buscando carteles."),
        o("Quitarlos y volver a imprimir: $1,500", 2, { caja: -1_500 }, "Quedaron perfectos. Nadie notó el cambio. Tampoco los carteles."),
        o("Esperar a que nadie se dé cuenta", 1, { confianza: -2, aficion: -1 }, "Alguien los corrigió con plumón. Los 200.", "Hay 200 carteles pegados con una falta de ortografía")),
    },
    {
      notas: [n("Una postal", "«Aquí puro sol y palmeras. Los quiere, Chayo». Trae un barco dibujado. Qué raro: el sello es de aquí.")],
      tarea: elige("Tu pantalla", "Una foto perfecta", "Le pediste una imagen a una inteligencia artificial: el taller con luz dorada y gente sonriendo. Es preciosa. Nadie de los que salen existe.",
        o("Tomarles foto a los de verdad", 4, { aficion: 2, confianza: 3, animo: 2 }, "Lupe se peinó. Toño salió con los ojos cerrados. Es la foto con más comentarios del año."),
        o("Usarla y escribir que es inventada", 1, { aficion: 1 }, "«Por lo menos lo dicen», puso alguien."),
        o("Usarla y no decir nada", 1, { aficion: 4, bandera: "fotoFalsa" }, "Quedó de revista. Una señora ya quiere venir a conocer ese ventanal.", "Se publicó una foto de un taller que no existe")),
    },
    {
      notas: [n("Un comentario con 90 corazones", "«Mi papá trabajó ahí. La tía Chayo pagaba los viernes, aunque ella se quedara sin nada».")],
      tarea: elige(q.jefe, "Quiero salir bailando", "Vi a un señor de mi edad con tres millones de vistas. Ya traigo los lentes oscuros puestos.",
        o(`Grabarlo mientras Lupe le enseña a hacer ${uno}`, 4, { aficion: 5, confianza: 1, jefe: 2 }, "Se le cayó todo dos veces. «Así no», se oye decir a Lupe. Eso fue lo que les encantó."),
        o("Grabarlo bailando", 2, { aficion: 3, jefe: 3 }, "Baila mal y con muchísima seguridad. Su mamá ya lo compartió."),
        o("Decirle que luego", 1, { jefe: -3 }, "Guardó los lentes en su estuche, despacio.")),
    },
    {
      notas: [n("Los comentarios", "«Ya fui a ver el taller y no hay ningún ventanal». Van 30 respuestas.", "fotoFalsa"), oye("En el taller", "Dicen que lo que pide Tito Ondas son tres días de trabajo. Y que saldrían de lo de la fiesta.")],
      tarea: elige("«Equipo de Seguridad»", "Su cuenta se cierra HOY", "Detectamos un problema grave. Escriba aquí su contraseña en las próximas dos horas o la perderá para siempre.",
        o("No contestar, cambiar la contraseña y avisarles a todos", 2, { confianza: 1, equipo: 3 }, "El correo decía «seguridda». Ayer, a la panadería de la esquina le quitaron la cuenta así."),
        o("No contestar", 1, {}, "No pasó nada. A Don Rubén le llegó el mismo. Ojalá no conteste."),
        o("Mandarla: qué miedo perder la cuenta", 1, { aficion: -7, confianza: -3 }, "En diez minutos, la cuenta de ustedes estaba vendiendo lentes de sol.", "Se robaron la cuenta por contestar un correo falso")),
    },
    {
      notas: [n("Un comentario viejo", "«Yo trabajé ahí y la salida de emergencia siempre estaba tapada». Lo escribieron hace un año. Nadie contestó.")],
      tarea: arma(q.reportera, "Una pregunta para mi nota", "¿Es cierto que el mes pasado casi cierran? Cierro mi página a las cinco.",
        "Contéstale. Lo que escribas puede salir publicado tal cual.", ["Contesta lo que preguntó", "Da un dato que se puede comprobar", "Dice qué no puede contar, sin esconderlo"], [
          ["Sí. El mes pasado no alcanzaba para todo, y todavía es difícil.", 0],
          ["Hoy trabajamos ocho personas en el taller. Puede venir a contarnos.", 1],
          ["Las cuentas completas no se las puedo dar: esas son de la empresa.", 2],
          ["Leemos El Diario todos los días.", "paja"],
          ["Gracias por su interés en nosotros.", "paja"],
          ["Sin comentarios.", "mal"],
          ["¿Y a usted quién le dijo eso?", "mal"],
        ],
        [{ aficion: 2, confianza: 4 }, "Publicó tus frases completas. El título fue: «Todavía es difícil»."],
        [{ confianza: 1 }, "Usó una sola frase. La más corta."],
        [{ confianza: -4 }, "Título de la nota: «La empresa no quiso contestar»."]),
    },
    {
      notas: [n("Un aviso de la red", "Hoy borramos cuentas falsas. Usted perdió 5,000 seguidores.", "seguidores"), oye("En la entrada", `Beto estaba sentado en ${x.transporte}, con la cabeza en el volante. Operaciones le hablaba bajito.`)],
      tarea: elige("Tu cámara", "La mejor foto que has tomado", `Tres niños muertos de risa con ${uno} en la mano. No conoces a sus papás.`,
        o("Buscar a sus papás y pedirles permiso", 3, { aficion: 3, confianza: 3 }, "Dos dijeron que sí. Al tercero le pusiste una estrella en la cara. Quedó más divertida."),
        o("Subir otra donde no salga nadie", 1, { aficion: 1 }, "Es una mesa. Es una muy buena mesa."),
        o("Subirla: se ven felices", 1, { aficion: 3, confianza: -4 }, "En la noche escribió una mamá: «Quítenla, por favor».", "Se publicó una foto de niños sin permiso de sus papás")),
    },
    {
      notas: [n(q.clienta, "¿Es verdad lo que andan diciendo? Dígame que no es verdad.")],
      tarea: elige("Los comentarios", "Se están burlando de Lupe", "En su video, alguien se rio de cómo habla. Ya van 60 risas. Ella todavía no lo ve.",
        o("Borrar las burlas y contarle antes de que lo lea", 3, { animo: 5, equipo: 1 }, "Se quedó callada. «Que vengan a hacerlo ellos», dijo. Esa frase ya está pintada en una pared del taller."),
        o("Borrar las burlas", 1, { animo: 1 }, "Las borraste. Su sobrina ya les había tomado captura."),
        o("Dejarlas: el video está subiendo mucho", 1, { aficion: 4, animo: -7 }, "Es el video más visto. Lupe pidió que ya no la graben.", "Se dejaron las burlas contra Lupe porque daban vistas")),
    },
    {
      notas: [n("Los comentarios", "Ya hay quien dice que fueron diez niños. Fue uno, y está bien. Cada hora que pasa son más.")],
      tarea: arma("La pantalla en blanco", "Hay que avisarles a todos", "Lo van a leer mamás y papás, con prisa y con susto. Tiene que entenderse a la primera.",
        "Arma el aviso.", ["Dice qué pasó, en una frase", "Dice qué tienen que hacer hoy", "Dice dónde preguntar"], [
          [`Un niño se llevó un susto con ${uno} de ${las} que vendimos. Él está bien.`, 0],
          [`Si compraron ${uno} esta semana, guárdenl${g} y no l${g} usen hasta que les avisemos.`, 1],
          ["Llamen a la tienda a cualquier hora. Contesta una persona, no una grabadora.", 2],
          ["La seguridad siempre ha sido nuestra prioridad.", "paja"],
          ["Agradecemos su comprensión.", "paja"],
          ["Es un caso aislado y sin importancia.", "mal"],
          ["Seguramente no se usó como se debe.", "mal"],
        ],
        [{ confianza: 6 }, "Se compartió 900 veces. Nadie tuvo que explicarlo."],
        [{ confianza: 2 }, "Se entendió casi todo. Hubo 40 llamadas con la misma pregunta."],
        [{ confianza: -6 }, "De todo el aviso, circuló una sola frase. La que no debía ir."]),
    },
    {
      notas: [n(q.reportera, "El viernes transmito en vivo desde la plaza. Tres horas, sin cortes. Nada más aviso.")],
      tarea: elige("La señora de la papelería", "¿Ustedes venden boletos?", `Hay una cuenta igualita a la de ustedes: mismo nombre y mismo dibujo. Vende boletos para ${x.fiesta}, que es gratis.`,
        o("Denunciarla y avisar por todos lados que es gratis", 3, { aficion: 2, confianza: 4 }, "La cerraron en la tarde. Catorce personas ya habían pagado. Les hablaste una por una."),
        o("Denunciarla", 1, {}, "«Estamos revisando su caso». Sigue abierta."),
        o("Ni quien la vea", 1, { confianza: -4 }, "El viernes va a llegar gente con un boleto que no sirve.", "Hay una cuenta falsa cobrando boletos con el nombre de la empresa")),
    },
    {
      notas: [oye("En el taller", "Producto le enseñó a la señora una caja con un dibujo precioso. Ella preguntó de quién era. Producto cambió de tema.")],
      tarea: elige("La entrada de la ciudad", "Un cartel y tres segundos", "La gente lo va a ver desde el coche. Cabe una frase.",
        o("Probar cinco frases con gente de la calle", 4, { aficion: 5, confianza: 1 }, "Ganó la que nadie del equipo quería: «Viernes. Plaza. Trae a tu abuela»."),
        o("Poner el nombre y la fecha", 1, { aficion: 1 }, "Se entiende. Se olvida."),
        o("Poner todo: historia, horarios, precios y valores", 1, { aficion: -1 }, "Son 94 palabras. Un señor se bajó del coche para terminar de leerlo.")),
    },
    {
      notas: [n("Una foto", `Es una repisa llena de ${cosas}. Abajo dice: «Mi tienda abre gracias a ustedes».`)],
      tarea: elige("El Diario", "¡Felicidades por el premio!", `La nota dice que ganaron el premio al mejor taller del año. No es cierto. Lo ganó ${x.rival}.`,
        o("Pedir que lo corrijan y felicitar al de enfrente", 3, { aficion: 1, confianza: 5, bandera: "premio" }, "Salió en la página 8, chiquito. Al de enfrente le llegó tu mensaje antes que el periódico."),
        o("No decir nada", 1, {}, "Te felicitaron tres personas. Dijiste «gracias»."),
        o("Compartir la nota con confeti", 1, { aficion: 4, confianza: -4, jefe: 2 }, `${x.rival} puso un comentario. Es una foto de su trofeo.`, "Se presumió un premio que ganó otro taller")),
    },
    {
      notas: [n("Otra postal", "«Anoche se oyó hasta acá el ensayo de la música. Los quiere, Chayo». ¿Hasta el Caribe?")],
      tarea: elige("Tu escritorio", "¿Y si algo sale mal en vivo?", "Mañana los van a ver 40,000 personas. Si algo se cae, no va a haber tiempo de pensar.",
        o("Escribir hoy qué decir si se cae, si se atrasa o si se apaga", 3, { confianza: 1, bandera: "sobres" }, "Son tres papeles en tres sobres. Ojalá no se abra ninguno."),
        o("Escribir solo la bienvenida", 2, { aficion: 1 }, "Quedó preciosa. Empieza con «¡Buenas noches!»."),
        o("Ya se nos ocurrirá algo", 1, { confianza: -1 }, "Hoy se te ocurrieron dos cosas. Las dos, malas.", "No hay nada preparado por si algo sale mal en vivo")),
    },
    {
      notas: [n(q.reportera, "En vivo en diez minutos. ¿Quién va a hablar? Que no sea Don Rubén. O sí.")],
      tarea: elige(q.reportera, "Estamos en vivo", "«¿Qué fue lo más difícil de estas tres semanas?». La luz roja está prendida. Te están viendo 40,000 personas.",
        o("Contar lo del niño, y qué cambiaron por él", 3, { confianza: 6 }, "Hubo dos segundos de silencio. Luego alguien empezó a aplaudir. Era su mamá."),
        o("Contar lo de Bertha", 1, { aficion: 2 }, "Bertha ya tiene club de admiradores."),
        o("«Nada, todo salió perfecto»", 1, { aficion: 1, confianza: -3 }, `${x.reportera} levantó una ceja. En cámara se nota más.`)),
    },
  ];
}
