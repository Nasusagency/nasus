/** Finanzas y cobranza en la distribuidora: quince días de saber quién debe, a quién se le debe y cuánto hay de verdad. Mismas reglas al escribir que en `distribuidora-compras.ts`. */
import type { GenteD, MundoD } from "./distribuidora-mundo";
import { arma, elige, n, o, oye } from "./empresa-piezas";
import type { Dia } from "./guion";

export function finanzasD(x: MundoD, q: GenteD): readonly Dia[] {
  return [
    {
      notas: [n("Lo que nadie más sabe", "Cada semana se pagan $12,000 de bodega y $38,000 de nómina. Las rutas dejan como $35,000. Haz la cuenta: así, cada semana se pierde. Don Rubén no lo sabe."),
        ...(x.problema === "cartera" ? [n("Una carta del banco", "Se pidió prestado para pagarle a la fábrica y todavía se debe. Don Rubén no ha abierto el sobre: te lo dio cerrado.")] : []),
        n("La lista de clientes", "El Cliente 001 tiene 18 años en la lista y nunca ha pagado nada. No dice cómo se llama. Nada más dice: «el primero»."), oye("En el pasillo", "Reparto salió corriendo con las llaves en la boca.")],
      tarea: elige("El escritorio de cobranza", "¿Quién nos debe?", "Lo que falta por cobrar está en una carpeta con sesenta notas. Algunas traen café encima. Una dice: «Ya luego».",
        o("Ordenarlas por fecha y empezar a llamar", 5, { caja: 2_000, confianza: 2, bandera: "cobranza" }, "Cobraste $2,000 con la primera llamada: nadie se los había pedido. La de «ya luego» es del año pasado."),
        o("Ordenar solo las de este mes", 2, {}, "Este mes ya se entiende. Lo demás sigue esperando en la carpeta."),
        o("Dejarla para después", 1, { confianza: -2 }, "La carpeta volvió al cajón. Una de las notas cumple hoy un año.", "La carpeta de lo que les deben sigue sin revisar")),
    },
    {
      notas: [n(q.salas, "Antes me pagaban los lunes. Hoy es martes. Nada más digo.")],
      tarea: elige("Tu calculadora", "¿Cuánto deja una caja?", `Todos saben en cuánto se vende: ${x.$(x.precio)}. Nadie sabe cuánto queda después de pagarla.`,
        o("Restar todo: fábrica, gasolina, bodega y sueldos", 4, { confianza: 1, bandera: "costo" }, "Con todo sumado, hoy cada caja cuesta más de lo que se cobra. No es que se venda poco: es que cuesta mucho moverla."),
        o("Restar nada más lo que cobra la fábrica", 2, {}, `Quedan ${x.$(x.precio * 0.32)} por caja. Suena buenísimo. Falta casi todo.`),
        o("Calcularlo a ojo", 1, { caja: -1_500 }, "«Como la mitad». Con ese número hoy se dieron tres descuentos.", "Se dieron descuentos sin saber cuánto deja una caja")),
    },
    {
      notas: [oye("En la puerta", "Un señor con una bolsa de pan preguntó por ti y se fue antes de que salieras.")],
      tarea: elige("El dueño de la bodega", "Hoy se paga la renta", "Son $12,000. Don Rubén me los daba en persona y se quedaba a platicar. A ustedes ni los conozco.",
        o("Ir a conocerlo y proponerle pagar en dos partes", 4, { confianza: 2, bandera: "rentaPartes" }, "Te enseñó una foto de la bodega vacía, hace 18 años. Aceptó $6,000 hoy y $6,000 el lunes."),
        o("Pagarle completo", 1, {}, "Contó los billetes dos veces y se fue."),
        o("Decirle que la transferencia ya va en camino", 1, { confianza: -3, bandera: "rentaMentira" }, "«Ah, perfecto». Va a revisar en la noche.", "Se le dijo al dueño de la bodega que ya se le había pagado")),
    },
    {
      notas: [n("Dos del almacén", "Si a los choferes les pagan las horas, a nosotros también, ¿no? Nada más preguntamos.")],
      tarea: elige("La caja chica", "Faltan $2,000", "Los sacó Don Rubén para el pastel de su nieta. Dice que «es lo mismo: todo sale de aquí».",
        o("Explicarle la diferencia y hacerle un vale", 3, { caja: -1_000, confianza: 3, jefe: -2 }, "Lo firmó de mala gana. En la tarde regresó la mitad, y una rebanada."),
        o("Anotarlo y no decir nada", 1, { caja: -2_000 }, "Quedó escrito. Nadie lo va a leer."),
        o("Ponerlo como «gasolina»", 1, { caja: -2_000, jefe: 3, confianza: -3 }, "Don Rubén te guiñó el ojo. El mes que entra van a ser más.", "Se anotó como gasolina un dinero que sacó Don Rubén")),
    },
    {
      notas: [n("El banco", "Si hoy no les alcanza, cubrimos la diferencia y cobramos 10%. Solo es para que lo sepa.")],
      tarea: elige("La libreta de los choferes", "Todos llegaron a las seis", "Antes de hacer los sobres hay que revisar las horas. En la libreta todos anotaron lo mismo: salida, 8; llegada, 6. Nadie llega a las 6.",
        o("Revisarlas con cada quien", 4, { caja: -1_000, animo: 4, equipo: 2 }, "A Nely le debían once horas. Le pagaste $1,000. Los contó otra vez, por si era un error."),
        o("Pasarlas como vienen", 2, {}, "Cuadró. Más o menos."),
        o("Ponerles lo mismo a todos", 1, { caja: -1_500, animo: -3 }, "Quien trabajó más cobró igual que quien faltó. Se enteraron en cinco minutos.", "Los sobres se hicieron sin revisar las horas")),
    },
    {
      notas: [n("El dueño de la bodega", "Aquí estoy por la otra mitad. Traje café.", "rentaPartes"), n(q.jefe, "El descuento de la fábrica no se desperdicia. Y no digas que te lo dije yo.")],
      tarea: arma("El banco", "¿Para qué quiere el dinero?", "Recibimos su solicitud de crédito. Antes de verla, díganos con sus palabras: ¿para qué es y cómo lo va a pagar?",
        "Escríbele al banco. Si le convence, te cobra la mitad de intereses.", ["Dice cuánto necesita y para qué", "Dice con qué lo va a pagar y cuándo", "No esconde que hay problemas"], [
          [`Necesitamos $20,000 para completar las ${x.cajas(100)} cajas de Grupo Candil.`, 0],
          ["Los pagamos el día que Grupo Candil nos pague ese pedido. Va el acuerdo firmado.", 1],
          ["Hoy gastamos más de lo que nos dejan las rutas. Aquí va la cuenta completa.", 2],
          ["Somos una empresa con 18 años de historia.", "paja"],
          ["Quedamos a sus órdenes.", "paja"],
          ["Todo va excelente, es puro trámite.", "mal"],
          ["Se los pagamos en cuanto caiga algo.", "mal"],
        ],
        [{ confianza: 3, bandera: "credito" }, "Contestaron en una hora: sí. «Casi nadie nos manda la cuenta completa»."],
        [{}, "Pidieron tres papeles más. No es un no."],
        [{ confianza: -2 }, "La carta regresó con una palabra subrayada: «cómo»."]),
    },
    {
      notas: [n(q.salas, "Hoy es martes. Aquí estoy por la otra mitad.", "fabricaMitad"), n("Tu cuaderno", "De un pedido urgente queda mucho menos de lo que parece. Haz la cuenta antes de que Ventas diga que sí.")],
      tarea: elige(q.nely, "¿Dónde dejo esto?", "Los clientes pagan en efectivo. Nely anda por toda la ciudad con $5,000 adentro de una lonchera. Así cobran los cuatro.",
        o("Ayudarles a los clientes a pagar por transferencia", 3, { caja: 3_000, confianza: 2 }, "Once pagaron hoy mismo desde su celular. La lonchera volvió a ser lonchera."),
        o("Contarlo cada tarde, frente al chofer", 1, { caja: 1_500 }, "Faltaban $40. Era un café. Lo anotaron."),
        o("Que lo guarde hasta el viernes", 1, { aficion: 1, bandera: "efectivo" }, "La lonchera durmió en el camión.", "Los choferes traen en el camión el dinero de toda la semana")),
    },
    {
      notas: [n("Casa Ruiz", "Ya salió su pago. Completo, como quedamos. Gracias por esperarme.", "esperaronRuiz"), n("Casa Ruiz", "¿Y este mes también me van a perdonar algo?", "perdonaron"), n("Casa Ruiz", "Aquí va la otra mitad. Traje la bolsa de pan otra vez, pero ahora sí con pan.", "ruizMitad"), n("Tu hoja de cuentas", "Las cajas faltan de tres en tres, cada semana. Siempre entre el viernes y el lunes.")],
      tarea: elige("Un sobre del gobierno", "En una semana tocan impuestos", "Es una parte de todo lo que se vendió. Hoy nadie está apartando nada.",
        o("Apartar desde hoy, en una cuenta que nadie toque: $5,000", 3, { caja: -5_000, confianza: 2, bandera: "impuestos" }, "Le pusiste nombre a la cuenta: «Esto no es nuestro»."),
        o("Preguntarle al contador cuánto va a ser: $1,000", 1, { caja: -1_000 }, "Hizo la cuenta en una servilleta. Es más de lo que creían."),
        o("Guardar el sobre en el cajón", 1, { bandera: "sinImpuestos" }, "El cajón ya casi no cierra.", "Se guardó sin leer el aviso de los impuestos")),
    },
    {
      notas: [n(q.pena, "El viernes de la entrega paso a revisar las cuentas de este mes. Me gustan las que cuadran. Me gustan más las que explican por qué no.")],
      tarea: elige(q.jefe, "¿Nos alcanza o no?", "Dime sí o no. Sin vueltas.",
        o("Enseñarle tres finales: el bueno, el regular y el malo", 5, { confianza: 3, equipo: 2, jefe: -1 }, "«Te pedí un sí». Luego se quedó media hora viendo el de en medio."),
        o("Decirle lo más probable", 2, {}, "«Ah», dijo. Y se sirvió otro café."),
        o("Decirle que sí, para que duerma", 1, { jefe: 5, confianza: -4 }, "Durmió. En la mañana apartó un camión nuevo.", "Se le dijo a Don Rubén que sí alcanza, sin saberlo")),
    },
    {
      notas: [n(q.jefe, "Primero la cadena. A los chicos dígales que no ha llegado. ¿Estamos?")],
      tarea: elige("Una caja de recibos", "Los choferes pusieron de su bolsa", "Gasolina, casetas y hasta una llanta. Seis personas pagaron cosas de la empresa y nadie les ha regresado nada.",
        o("Juntar los recibos y pagarles hoy: $4,000", 3, { caja: -4_000, animo: 6, confianza: 1 }, "Toño traía uno de hace tres meses, doblado en la cartera."),
        o("Anotarlos y pagarlos el otro viernes", 1, { animo: -1, bandera: "valesDebe" }, "Quedó escrito. Por lo menos quedó escrito."),
        o("«Sin recibo no se puede»", 1, { animo: -7 }, "La próxima llanta nadie la va a pagar.", "No se les regresó a los choferes lo que pusieron de su bolsa")),
    },
    {
      notas: [n("El acuerdo con la cadena, página 4", "«Si la entrega va incompleta y no se avisó antes, la multa es de $10,000». Alguien lo subrayó con lápiz.")],
      tarea: elige("Tu lista de pendientes", "Un seguro para el tráiler", `El viernes van a viajar cajas que valen ${x.$(Math.round(x.precio * x.lote / 1_000) * 1_000)}. Si algo pasa en el camino, ¿quién paga?`,
        o("Comparar tres y leer lo que no cubren: $2,000", 4, { caja: -2_000, confianza: 2, bandera: "seguro" }, "El más barato no cubría si llueve. Escogiste el de en medio."),
        o("Tomar el primero que contestó: $4,000", 1, { caja: -4_000, bandera: "seguro" }, "Costó el doble. Pero hay seguro."),
        o("Cruzar los dedos", 1, { bandera: "sinSeguro" }, "No cuesta nada. Hasta que cuesta.", "No hay seguro para el tráiler")),
    },
    {
      notas: [oye("Junto a la fotocopiadora", "Ventas le juró ayer a la licenciada que todo iba contado y revisado.")],
      tarea: arma("El taller mecánico", "Su factura", "Les recuerdo que me deben $6,500 del servicio de los camiones. Gracias.",
        "Habían quedado en $4,500 y la factura dice $6,500. Escríbele.", ["Dice exactamente qué no cuadra", "Pide algo concreto", "No acusa: el error puede ser de cualquiera"], [
          ["Quedamos en $4,500 por el servicio y la factura dice $6,500.", 0],
          ["¿Me manda la lista de las piezas que se cambiaron?", 1],
          ["Puede que el error sea nuestro. Quiero revisarlo con usted.", 2],
          ["Esperamos que se encuentre muy bien.", "paja"],
          ["Los camiones quedaron muy limpios.", "paja"],
          ["Ya sabemos cómo se las gastan ustedes.", "mal"],
          ["Algo anda mal con su cobro y no vamos a pagar.", "mal"],
        ],
        [{ caja: -4_500, confianza: 2 }, "Eran $2,000 de otro cliente. Mandaron la factura buena y una disculpa."],
        [{ caja: -5_500 }, "Quedaron en la mitad de la diferencia. Nadie entendió bien por qué."],
        [{ caja: -6_500, confianza: -3 }, "Se pagó completo, y ahora sus camiones pasan al último."]),
    },
    {
      notas: [n(q.jefe, "Ya escogí el marco para el contrato de la cadena. Es de madera.")],
      tarea: elige("Un señor que presta dinero", "$10,000 hoy mismo, sin papeles", "Me dijeron que andan apretados. Yo les presto ahorita. Los papeles nada más quitan tiempo.",
        o("Pedirle todo por escrito y hacer la cuenta", 4, { confianza: 3 }, "Era 10% a la semana. Escrito se ve peor. Se fue sin despedirse."),
        o("Decirle que gracias, pero no", 1, {}, "Dejó su tarjeta. Hay otras cuatro iguales pegadas en el poste."),
        o("Tomarlos: al cabo es una semana", 1, { caja: 10_000, confianza: -4, bandera: "prestamo" }, "Contó los billetes sonriendo. Nunca dijo cuánto iba a cobrar.", "Se pidió dinero prestado a alguien que no dio papeles")),
    },
    {
      notas: [n("Una nota vieja, en la carpeta", "«Cliente 001. Diez cajas. Pagó antes de que se las lleváramos». Es del primer día, hace 18 años. Con ese dinero se dio el enganche del primer camión.")],
      tarea: elige("Tu hoja de cuentas", "¿A quién se la enseñas?", "Terminaste la hoja de las tres semanas: todo lo que entró y todo lo que salió.",
        o("Pegarla en la bodega y explicarla", 3, { animo: 4, confianza: 3 }, "Mateo preguntó qué era «margen». Se lo explicaste con cajas. Luego él se lo explicó a los choferes."),
        o("A Don Rubén y al equipo", 1, {}, "La vieron con calma. Faltó quien hizo el trabajo."),
        o("Redondearla tantito antes de enseñarla", 1, { jefe: 2, confianza: -5 }, "Se ve mejor. Ya no dice lo mismo.", "Se cambiaron números en la cuenta final")),
    },
    {
      notas: [n(q.pena, "Ya estoy en la oficina. Traje mi propia calculadora. No es desconfianza: es cariño.")],
      tarea: elige("El chofer del tráiler", "Fírmeme aquí", "El papel dice: «Recibido, sujeto a revisión». No dice cuántas cajas. Sin la firma no se va, y ya es tarde.",
        o("Contar juntos y escribir la cantidad antes de firmar", 3, { caja: 3_000, confianza: 1 }, "En su cuenta faltaba una tarima. Estaba detrás de la puerta."),
        o("Firmar y tomarle foto", 1, { caja: 1_500 }, "La foto salió movida. Casi se lee."),
        o("Firmar y ya", 1, { caja: -1_000 }, "Ese papel dice lo que ellos quieran que diga.", "Se firmó la entrega sin contar")),
    },
  ];
}
