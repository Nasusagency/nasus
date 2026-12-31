/** Finanzas en una empresa: quince días de saber cuánto hay de verdad. Mismas reglas al escribir que en `empresa-producto.ts`. */
import type { Mundo } from "./empresa-mundo";
import { arma, elige, n, o, oye, type Gente } from "./empresa-piezas";
import type { Dia } from "./guion";

export function finanzas(x: Mundo, q: Gente): readonly Dia[] {
  const { uno } = x;
  return [
    {
      notas: [n("Lo que nadie más sabe", "Cada semana se pagan $12,000 de renta y $38,000 de nómina. La tienda deja como $35,000. Haz la cuenta: así, cada semana se pierde. Don Rubén no lo sabe."),
        ...(x.problema === "deuda" ? [n("Una carta del banco", "La tía pidió prestado y todavía se debe. Don Rubén no ha abierto el sobre: te lo dio cerrado.")] : []),
        oye("En el pasillo", "Operaciones prendió a Bertha y salió corriendo a buscar aceite.")],
      tarea: elige("La oficina de la tía", "La caja de zapatos", "Las cuentas están en una caja de zapatos: notas, servilletas y un boleto de lotería.",
        o("Sacar todo y ordenarlo por fecha", 5, { caja: 2_000, confianza: 2, bandera: "cuentas" }, "Encontraste $2,000 en un sobre y la lista de quién les debe. El boleto no ganó."),
        o("Ordenar solo lo de este mes", 2, {}, "Este mes ya se entiende. Los otros once siguen en la caja."),
        o("Cerrarla y empezar de cero", 1, { confianza: -2 }, "La caja volvió a su lugar. Adentro hay algo que vence pronto.", "Las cuentas de la tía siguen sin revisar")),
    },
    {
      notas: [n(q.proveedor, "Su tía me pagaba los lunes. Hoy es martes. Nada más digo.")],
      tarea: elige("Tu calculadora", `¿Cuánto cuesta hacer ${uno}?`, `Todos saben en cuánto se vende: ${x.$(x.precio)}. Nadie sabe cuánto cuesta.`,
        o("Sumar todo: material, horas, luz y renta", 4, { confianza: 1, bandera: "costo" }, `Cuesta ${x.$(x.precio * 0.8)}. Cada vez que alguien regala un descuento, lo pagan ustedes.`),
        o("Sumar nada más el material", 2, {}, `${x.$(x.precio * 0.3)}. Suena buenísimo. Falta casi todo.`),
        o("Calcularlo a ojo", 1, { caja: -1_500 }, "«Como la mitad». Con ese número hoy hicieron tres descuentos.", "Se dieron descuentos sin saber cuánto cuesta hacerlo")),
    },
    {
      notas: [oye("En la puerta", "Quien compra para la cadena de tiendas salió silbando.")],
      tarea: elige("El dueño del local", "Hoy se paga la renta", "Son $12,000. Su tía me los traía en persona y platicábamos. Ustedes ni se han presentado.",
        o("Ir a conocerlo y proponerle pagar en dos partes", 4, { confianza: 2, bandera: "rentaPartes" }, "Te enseñó fotos de la tía. Aceptó $6,000 hoy y $6,000 el lunes."),
        o("Pagarle completo", 1, {}, "Firmó el recibo. Ni se sentó."),
        o("Decirle que la transferencia ya va en camino", 1, { confianza: -3, bandera: "rentaMentira" }, "«Ah, perfecto». Va a revisar en la noche.", "Se le dijo al dueño del local que ya se le había pagado")),
    },
    {
      notas: [n("Dos del taller", "Si a Lupe le suben, a nosotros también, ¿no? Nada más preguntamos.")],
      tarea: elige("La caja de la tienda", "Faltan $2,000", "Los sacó Don Rubén para arreglar su coche. Dice que «al fin todo es de la familia».",
        o("Explicarle la diferencia y hacerle un vale", 3, { caja: -1_000, confianza: 3, jefe: -2 }, "Lo firmó de mala gana. En la tarde regresó la mitad."),
        o("Anotarlo y no decir nada", 1, { caja: -2_000 }, "Quedó escrito. Nadie lo va a leer."),
        o("Ponerlo como «material»", 1, { caja: -2_000, jefe: 3, confianza: -3 }, "Don Rubén te guiñó el ojo. El mes que entra van a ser más.", "Se anotó como material un dinero que sacó Don Rubén")),
    },
    {
      notas: [n("El banco", "Si hoy no alcanza, cubrimos la diferencia y cobramos 10%. Solo es para que lo sepa.")],
      tarea: elige("La libreta de las horas", "¿Cuánto trabajó cada quien?", "Antes de hacer los sobres hay que pasar las horas a una hoja. La letra es terrible.",
        o("Revisarlas con cada persona", 4, { caja: -1_000, animo: 4, equipo: 2 }, "A dos les debían horas desde hace un mes. Se las pagaste: $1,000. No se lo esperaban."),
        o("Pasarlas como vienen", 2, {}, "Cuadró. Más o menos."),
        o("Ponerles lo mismo a todos", 1, { caja: -1_500, animo: -3 }, "Quien trabajó más cobró igual que quien faltó. Se enteraron en cinco minutos.", "Los sobres se hicieron sin contar las horas")),
    },
    {
      notas: [n("El dueño del local", "Aquí estoy por la otra mitad. Traje café.", "rentaPartes"), n(q.jefe, "Ya le dije que sí al señor del material barato. Haz que parezca idea tuya.")],
      tarea: arma("El banco", "¿Para qué quiere el dinero?", "Recibimos su solicitud de crédito. Antes de verla, díganos con sus palabras: ¿para qué es y cómo lo va a pagar?",
        "Escríbele al banco. Si le convence, te cobra la mitad de intereses.", ["Dice cuánto necesita y para qué", "Dice con qué lo va a pagar y cuándo", "No esconde que hay problemas"], [
          [`Necesitamos $20,000 para ${x.material} del pedido de la fiesta.`, 0],
          ["Los pagamos con lo que nos da la ciudad el día de la entrega. El contrato ya está firmado.", 1],
          ["Hoy gastamos más de lo que vendemos. Aquí va la cuenta completa.", 2],
          ["Somos una empresa con 22 años de historia.", "paja"],
          ["Quedamos a sus órdenes.", "paja"],
          ["Todo va excelente, es puro trámite.", "mal"],
          ["Se los pagamos en cuanto se pueda.", "mal"],
        ],
        [{ confianza: 3, bandera: "credito" }, "Contestaron en una hora: sí. «Casi nadie nos manda la cuenta completa»."],
        [{}, "Pidieron tres papeles más. No es un no."],
        [{ confianza: -2 }, "La carta regresó con una palabra subrayada: «cómo»."]),
    },
    {
      notas: [n(q.proveedor, "Hoy es martes. Aquí estoy.", "proveedorMitad"), n("Tu cuaderno", "De un pedido urgente queda mucho menos de lo que parece. Haz la cuenta antes de que Ventas diga que sí.")],
      tarea: elige("Una tienda chica", "¿Nos fían?", "Quieren llevarse $5,000 de mercancía y pagarla en un mes. Es la primera vez que compran.",
        o("Preguntar en las tiendas que ya les fían", 3, { caja: 3_000, confianza: 2 }, "Dos hablaron bien y una se rió. Les fiaste una parte y la otra la pagaron hoy."),
        o("Fiarles poquito, con fecha", 1, { caja: 1_500 }, "Se llevaron una caja. El papel dice cuándo la pagan."),
        o("Fiarles todo: se ven buena gente", 1, { aficion: 1, bandera: "fiado" }, "Se fueron felices. El papel no dice fecha.", "Se fiaron $5,000 a alguien que nadie conoce")),
    },
    {
      notas: [n("La cadena de tiendas", "El pago ya salió. Completo, como quedamos.", "pagoCompleto"), n("La cadena de tiendas", "¿Este mes nos hacen el mismo descuento?", "descuento"), n("La cadena de tiendas", "Hoy sale la otra mitad. Son duros para negociar, ¿eh?", "pagoMitad"), n("El seguro", "Para pagar necesitamos saber cómo fue el golpe, completo y antes de las seis.")],
      tarea: elige("Un sobre del gobierno", "En una semana tocan impuestos", "Es una parte de todo lo que se vendió. Hoy nadie está apartando nada.",
        o("Apartar desde hoy, en una cuenta que nadie toque: $5,000", 3, { caja: -5_000, confianza: 2, bandera: "impuestos" }, "Don Rubén ya preguntó dos veces por esa cuenta. Las dos le dijiste que no."),
        o("Preguntar cuánto va a ser: $1,000", 1, { caja: -1_000 }, "Contestaron: «Más de lo que creen»."),
        o("Guardar el sobre en el cajón", 1, { bandera: "sinImpuestos" }, "El cajón ya casi no cierra.", "Se guardó sin leer el aviso de los impuestos")),
    },
    {
      notas: [n("Un papel viejo de la tía", "Es un recibo de renta del número 14, la casa de enfrente. A nombre de ella. Pagado hace tres semanas. ¿Para qué quería otra casa?")],
      tarea: elige(q.jefe, "Dame un número", "Uno. ¿Cuánto dinero vamos a tener el día de la fiesta?",
        o("Darle tres: si sale bien, si sale regular y si sale mal", 5, { confianza: 3, equipo: 2, jefe: -1 }, "«Te pedí uno». Luego se quedó media hora viendo el de en medio."),
        o("Darle el más probable", 2, {}, "Lo escribió en su mano."),
        o("Darle el que quiere oír", 1, { jefe: 5, confianza: -4 }, "Ya se lo contó a su cuñado. Y al banco.", "Se le dio a Don Rubén un número inventado")),
    },
    {
      notas: [n(q.jefe, "Si preguntan por lo del niño, no hay dinero para recoger nada. ¿Estamos?")],
      tarea: elige("La libreta de las horas", "Las horas extra no están anotadas", "Seis personas se quedaron tarde toda la semana. En la libreta no dice nada, y hoy se paga.",
        o("Preguntarle a cada quien y pagarlas: $4,000", 3, { caja: -4_000, animo: 6, confianza: 1 }, "Alguien dijo menos horas de las que hizo. Lupe la corrigió."),
        o("Anotarlas y pagarlas el otro viernes", 1, { animo: -1, bandera: "extrasDebe" }, "Quedó escrito. Por lo menos quedó escrito."),
        o("«Eso ya va incluido»", 1, { animo: -7 }, "Hoy salieron todos a las seis en punto.", "No se pagaron las horas extra")),
    },
    {
      notas: [n("El contrato, página 4", "«Si la entrega va incompleta y no se avisó antes, la multa es de $10,000». Alguien lo subrayó con lápiz.")],
      tarea: elige("Tu lista de pendientes", "Un seguro para la fiesta", "Van a ir cinco mil personas. Si algo sale mal, ¿quién paga?",
        o("Comparar tres y leer lo que no cubren: $2,000", 4, { caja: -2_000, confianza: 2, bandera: "seguro" }, "El más barato no cubría justo lo que puede pasar. Escogiste el de en medio."),
        o("Tomar el primero que contestó: $4,000", 1, { caja: -4_000, bandera: "seguro" }, "Costó el doble. Pero hay seguro."),
        o("Cruzar los dedos", 1, { bandera: "sinSeguro" }, "No cuesta nada. Hasta que cuesta.", "No hay seguro para la fiesta")),
    },
    {
      notas: [oye("Junto a la fotocopiadora", "Ventas le juró ayer a la señora de la fiesta que todo iba perfecto.")],
      tarea: arma("La imprenta de las cajas", "Su factura", "Les recuerdo que me deben $6,500 de las cajas. Gracias.",
        "Ustedes pidieron 100 cajas en $4,500, y la factura dice $6,500. Escríbele.", ["Dice exactamente qué no cuadra", "Pide algo concreto", "No acusa: el error puede ser de cualquiera"], [
          ["Tenemos anotadas 100 cajas en $4,500 y la factura dice $6,500.", 0],
          ["¿Nos manda la nota de entrega para compararla?", 1],
          ["Puede que el error sea nuestro. Quiero revisarlo con usted.", 2],
          ["Esperamos que se encuentre muy bien.", "paja"],
          ["Sus cajas nos gustan mucho.", "paja"],
          ["Ya sabemos cómo se las gastan.", "mal"],
          ["Algo anda mal con su cobro y no vamos a pagar.", "mal"],
        ],
        [{ caja: -4_500, confianza: 2 }, "Eran $2,000 de otro cliente. Mandaron la factura buena y una disculpa."],
        [{ caja: -5_500 }, "Quedaron en la mitad de la diferencia. Nadie entendió bien por qué."],
        [{ caja: -6_500, confianza: -3 }, "Pagaron completo, y ahora las cajas las entregan al último."]),
    },
    {
      notas: [n(q.jefe, "Ya escogí el marco para el contrato. Es de madera.")],
      tarea: elige("Alguien que quiere invertir", "Media empresa por $30,000", "Se los doy hoy mismo. A cambio, la mitad es mía. Nos damos la mano y ya.",
        o("Calcular cuánto vale y enseñárselo por escrito", 4, { confianza: 3 }, "La mitad vale tres veces eso. Lo leyó, se acabó su café y se fue."),
        o("Decirle que gracias, pero no", 1, {}, "Dejó su tarjeta. Es la tercera que deja en la calle."),
        o("Aceptarle $10,000 «para apartar»", 1, { caja: 10_000, confianza: -4, bandera: "apartado" }, "Te apretó la mano demasiado fuerte.", "Se aceptó dinero a cambio de media empresa, sin papeles")),
    },
    {
      notas: [n(q.reportera, "Mañana quiero los números de las tres semanas. Los buenos y los malos.")],
      tarea: elige("Tu hoja de cuentas", "¿A quién se la enseñas?", "Terminaste la hoja de las tres semanas: todo lo que entró y todo lo que salió.",
        o("Pegarla en el taller y explicarla", 3, { animo: 4, confianza: 3 }, "Toño preguntó qué era «margen». Se lo explicaste, y luego él se lo explicó a los demás."),
        o("A Don Rubén y al equipo", 1, {}, "La vieron con calma. Faltó quien hizo el trabajo."),
        o("Redondearla tantito antes de enseñarla", 1, { jefe: 2, confianza: -5 }, "Se ve mejor. Ya no dice lo mismo.", "Se cambiaron números en la cuenta final")),
    },
    {
      notas: [n("El banco", "Vamos a estar en primera fila. Nos da gusto verlos llegar hasta aquí.")],
      tarea: elige("La caja de la fiesta", "Todo es en efectivo", "Se vende mucho y rápido. Al cerrar hay que contar.",
        o("Contar entre dos y anotar cada hora", 3, { caja: 3_000, confianza: 1 }, "Cuadró completo. A las nueve encontraste un billete de más, y a su dueña."),
        o("Contar al final", 1, { caja: 1_500 }, "Faltan $200. Nunca vas a saber dónde."),
        o("Guardarlo en la mochila y contarlo el lunes", 1, { caja: -1_000 }, "La mochila pesa. Vas a dormir abrazándola.", "El dinero de la fiesta no se contó")),
    },
  ];
}
