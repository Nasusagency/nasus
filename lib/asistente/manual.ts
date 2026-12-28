/**
 * Manual de Nasus Assistant (puro: sin red ni base). Una sola fuente para la página pública
 * `/asistente/manual` y para la ayuda «Cómo funciona» de cada pantalla del tablero.
 *
 * Regla: solo lo que hoy hace el sistema (igual que `planes.ts`). Si algo cambia en el producto,
 * se cambia aquí. Sin precios: esos viven en `planes.ts` y se leen de ahí.
 */
import type { FuncionId, PlanId } from "./planes";
import type { SeccionId } from "./menu-tablero";

export type Bloque =
  | { tipo: "p"; texto: string }
  | { tipo: "lista"; items: string[] }
  | { tipo: "pasos"; items: string[] }
  | { tipo: "ejemplos"; items: string[] }
  | { tipo: "palabras"; items: Array<[string, string]> }
  | { tipo: "consejo"; texto: string };

export interface Apartado {
  id: string;
  grupo: "empezar" | "dia" | "crecer" | "cuentas" | "seguridad";
  titulo: string;
  icono: string;
  /** Una o dos líneas: qué es y para qué sirve. También es el inicio de la ayuda en el tablero. */
  resumen: string;
  /** Desde qué plan viene. Sin valor = todos los planes. */
  plan?: PlanId;
  /** Depende de una función externa: lleva la etiqueta «Llega pronto» hasta que se enciende (`disponibilidad.ts`). */
  depende?: FuncionId;
  /** Pantallas del tablero donde este apartado es la ayuda «Cómo funciona». */
  secciones?: SeccionId[];
  bloques: Bloque[];
}

export const GRUPOS: Array<{ id: Apartado["grupo"]; nombre: string }> = [
  { id: "empezar", nombre: "Para empezar" },
  { id: "dia", nombre: "El día a día" },
  { id: "crecer", nombre: "Para vender más" },
  { id: "cuentas", nombre: "Tus cuentas" },
  { id: "seguridad", nombre: "Tu equipo y tu seguridad" },
];

export const MANUAL: Apartado[] = [
  {
    id: "que-es", grupo: "empezar", titulo: "Qué es Nasus Assistant", icono: "⚡", secciones: ["inicio"],
    resumen: "Un asistente que lleva tu negocio por WhatsApp. Le escribes como hablas y él registra, te contesta y arma tu tablero.",
    bloques: [
      { tipo: "p", texto: "No hay que aprender un sistema. Escribes «vendí 3 cajas de refresco a Don Juan, me quedó a deber» y queda registrada la salida, el fiado y quién te debe. Todo lo que registras aparece al momento en tu tablero, donde puedes ver, filtrar y descargar en Excel o PDF." },
      { tipo: "lista", items: [
        "Por WhatsApp: escribe, manda una nota de voz o una foto del ticket o la nota.",
        "En el tablero: el botón de ayuda (abajo a la derecha) también tiene el chat con tu asistente.",
        "Lo que registras se ve igual en los dos lados.",
      ] },
      { tipo: "consejo", texto: "Empieza con lo que más te duele: si es lo que te deben, registra solo cobros la primera semana. Después agrega el inventario." },
    ],
  },
  {
    id: "empezar", grupo: "empezar", titulo: "Tus primeros 5 minutos", icono: "🚀",
    resumen: "La prueba dura 5 días y llega hasta 50 movimientos. Con tu pago registrado (tarjeta o Link, PayPal o Mercado Pago) no se cobra nada hoy y la prueba no tiene tope de movimientos.",
    bloques: [
      { tipo: "pasos", items: [
        "Toca «Probar gratis en WhatsApp» (o escribe «Hola, quiero probar Nasus Assistant 5 días gratis» al WhatsApp de Nasus). La prueba empieza en ese momento; el nombre de tu negocio se lo dices cuando quieras: «Mi negocio se llama …».",
        "Registra tu primer movimiento: «entraron 20 kg de azúcar» o «vendí 2 refrescos».",
        "Pregúntale: «¿qué me falta?», «¿quién me debe?» o «resumen de hoy».",
        "Escribe TABLERO para recibir tu enlace de acceso y ver todo en la compu o el celular.",
        "Agrega a quien te ayuda: «agrega a mi empleado al 33 1234 5678».",
      ] },
      { tipo: "consejo", texto: "Instala el tablero como app: en el tablero toca «📲 Instalar app». Queda con su ícono en tu celular." },
    ],
  },
  {
    id: "escribir", grupo: "empezar", titulo: "Cómo escribirle", icono: "💬",
    resumen: "Escríbele como le dirías a tu encargado. Entiende cantidades, unidades, nombres y montos.",
    bloques: [
      { tipo: "ejemplos", items: [
        "Entraron 3 cajas de jabón de Proveedora López, pagué 450",
        "Le vendí 5 kg de frijol a Doña Mary, me pagó la mitad",
        "Don Juan me abonó 200",
        "¿Cuánto me queda de aceite?",
        "Resumen de la semana",
      ] },
      { tipo: "lista", items: [
        "Nota de voz: la transcribe y registra igual. La respuesta empieza con 🎤 y lo que entendió.",
        "Foto de una nota, remisión o ticket: la lee y registra lo que trae. Empieza con 📷.",
        "Si le falta un dato, te lo pregunta antes de registrar.",
        "Si se equivocó, escribe DESHACER y anula lo último que registraste.",
        "Excel o CSV adjunto: carga tu lista de productos, clientes, compras, ventas o pagos de un jalón (ver «Trae tus datos de Excel»).",
      ] },
      { tipo: "palabras", items: [
        ["DESHACER", "Anula lo último que registraste."],
        ["TABLERO o ENTRAR", "Te manda un enlace para entrar al tablero (sirve 15 minutos, una sola vez)."],
      ] },
      { tipo: "consejo", texto: "Usa siempre el mismo nombre para cada cliente o producto («Don Juan», no a veces «Juan» y a veces «el de la esquina»): así sus cuentas se suman solas." },
    ],
  },
  {
    id: "importar", grupo: "empezar", titulo: "Trae tus datos de Excel", icono: "📊",
    resumen: "Si ya llevas tu inventario, tus clientes o tus ventas en Excel, súbelo y empiezas con todo cargado. No tienes que acomodarlo: reconoce las columnas por su nombre.",
    bloques: [
      { tipo: "pasos", items: [
        "En el tablero toca «📤 Subir Excel» (en Inventario, Cobros, Clientes o Ajustes) y elige tu archivo. O mándale el archivo a tu asistente por WhatsApp.",
        "Te dice cuántos productos, registros o contactos cargó y qué filas se saltó y por qué.",
        "Si algo salió mal, toca «Deshacer» o escríbele DESHACER IMPORTACIÓN: anula todo lo que cargó ese archivo.",
      ] },
      { tipo: "lista", items: [
        "Productos e inventario: nombre, unidad, existencia, mínimo, costo, precio y SKU. La existencia ajusta lo que hay hoy.",
        "Compras y ventas: fecha, producto, cantidad, con quién y monto. En ventas, «A deber: Sí» la manda a Cobros.",
        "Pagos y abonos: fecha, cliente y monto.",
        "Clientes y proveedores (plan Pro): nombre, teléfono, tipo y nota.",
        "Excel (.xlsx) o CSV, hasta 500 filas y 2 MB por archivo, hasta 10 archivos al día.",
      ] },
      { tipo: "palabras", items: [["DESHACER IMPORTACIÓN", "Anula lo último que cargaste de un Excel (últimos 7 días)."]] },
      { tipo: "consejo", texto: "Lo que cargas de Excel no cuenta para los 50 movimientos de la prueba. Si dudas del formato, descarga la plantilla desde el mismo botón: trae dos filas de ejemplo." },
    ],
  },
  {
    id: "caja", grupo: "dia", titulo: "Caja (punto de venta)", icono: "🧾", secciones: ["caja"],
    resumen: "Cobra desde el tablero tocando tus productos. No tienes que armar un catálogo: se llena solo con lo que vendes.",
    bloques: [
      { tipo: "lista", items: [
        "Tus productos más vendidos salen primero, con el último precio al que los vendiste (o el que le pusiste, en Pro).",
        "Escribe un producto nuevo en el buscador y agrégalo: queda en tu inventario.",
        "Cliente opcional: te sugiere los que ya te compraron y te avisa si ya te deben.",
        "Pagó, Fiado o Dejó abono, y con qué pagó (efectivo, transferencia o tarjeta). En efectivo te dice el cambio.",
        "Si el cliente debe, «Cobrar deuda» recibe su pago sin venderle nada.",
        "Descuento a toda la venta, en pesos o en porcentaje: el ticket muestra subtotal, descuento y total.",
        "Lector de código de barras: uno USB o Bluetooth escribe el código en el buscador; en Android también puedes usar la cámara (📷). Si el código es nuevo, el dueño o el encargado lo liga a un producto una vez.",
        "Al terminar te da el ticket con su folio para copiarlo o mandarlo por WhatsApp.",
        "Cobrar con Mercado Pago: conecta tu cuenta en «Tus cuentas» y elige «Enlace Mercado Pago». Te da un QR y un enlace; el dinero llega directo a tu cuenta y la venta se registra sola cuando pagan.",
        "📦 Apartar: guarda un pedido con anticipo y fecha. En «Pedidos» lo marcas listo, avisas al cliente y lo entregas; el inventario se descuenta al entregar.",
        "También por WhatsApp: «apártale a Doña Mary 3 pasteles para el sábado, dejó 200 de anticipo», «¿qué pedidos tengo?», «entregué el de Doña Mary».",
        "«Corte de hoy»: lo que entró por forma de pago, lo vendido y lo que quedó a deber. Puedes cancelar una venta del día.",
      ] },
      { tipo: "consejo", texto: "Lo que cobras en la caja es lo mismo que registrar por WhatsApp: baja el inventario y sale en tu Excel." },
    ],
  },
  {
    id: "simulador", grupo: "crecer", titulo: "Simulador de ideas", icono: "🔮", secciones: ["simulador"],
    resumen: "Prueba un producto, un precio o dos versiones con 200 personas simuladas antes de gastar.",
    bloques: [
      { tipo: "pasos", items: [
        "Elige uno de tus productos o escribe una idea nueva con su precio.",
        "Si quieres comparar, agrega la versión B: otro precio, otro texto u otro producto.",
        "Toca «Simular». Cada persona decide por separado y al final ves quién compraría, qué los frena y qué cambiar.",
        "Cuando lo pruebes de verdad, anota qué pasó: así sabes qué tanto le atina con tu negocio.",
      ] },
      { tipo: "lista", items: [
        "La edad, el ingreso, los estudios y el lugar de cada persona salen de la encuesta de hogares 2024 del INEGI. Su forma de decidir la simula la IA.",
        "Con dos versiones solo hay ganador si la diferencia es clara. Si no, te dice que es un empate.",
        "Cada plan trae un número de simulaciones al mes; las que te quedan se ven en la pantalla.",
      ] },
      { tipo: "consejo", texto: "Es una orientación para encontrar objeciones y comparar, no un pronóstico de ventas. Lo que diga la gente real siempre manda. El método completo está en nasus.mx/asistente/simulador." },
    ],
  },
  {
    id: "opinion", grupo: "crecer", titulo: "Opinión de clientes", icono: "💬", secciones: ["opinion"],
    resumen: "Qué sienten tus clientes, qué te piden y si conviene lanzar algo nuevo, leído de tus mensajes y llamadas.",
    bloques: [
      { tipo: "pasos", items: [
        "Sube tus chats: en WhatsApp, Exportar chat → Sin archivos. Puedes subir hasta 100 de una vez.",
        "Si una llamada ya está transcrita, pega el texto y ponle fecha.",
        "Con el WhatsApp de tu negocio conectado, lo nuevo se lee solo cada noche. También puedes tocar «Analizar ahora».",
        "Mira a quién hay que escribirle, qué molesta, qué gusta y por qué no compran.",
        "En «Lanzar algo nuevo» ves lo que te piden y no tienes. Toca «Estudiar», pon precio y costo, y en un par de minutos tienes la lectura: tus mensajes, el mercado con sus fuentes, cómo contestarían y cuánto te deja.",
        "Con 30 clientes leídos, escribe el mensaje de un producto nuevo y ve cómo te contestarían personas hechas a partir de los tuyos.",
      ] },
      { tipo: "ejemplos", items: ["¿Qué opinan mis clientes?", "¿De qué se quejan?", "¿Quién quedó molesto?"] },
      { tipo: "lista", items: [
        "Los nombres y teléfonos se quitan antes de que un chat salga de tu equipo, y el chat no se guarda: solo la lectura.",
        "Las citas son palabras textuales de tus clientes. Si la IA inventa una, se descarta.",
        "Para el mercado solo se busca en internet el producto y tu giro, nunca lo que escribieron tus clientes. Cada precio trae su fuente: ábrela antes de decidir.",
        "La simulación no le manda nada a nadie. Cuenta en el mismo número de simulaciones del mes.",
        "Lo ven el dueño y los encargados. Puedes borrar en cualquier momento lo que subiste.",
      ] },
      { tipo: "consejo", texto: "Sube solo chats de tu negocio. La IA puede equivocarse con el sarcasmo: antes de reclamarle a alguien, lee la plática. La simulación orienta, no pronostica ventas." },
    ],
  },
  {
    id: "facturas", grupo: "dia", titulo: "Facturas a tus clientes", icono: "🧾", depende: "factura", secciones: ["facturas"],
    resumen: "Conecta tu cuenta de Facturama una vez y tus ventas de la Caja se facturan casi solas.",
    bloques: [
      { tipo: "pasos", items: [
        "En «Tus cuentas» → «Facturas» elige: «Ya tengo Facturama» para conectarla, o «Hazlo por mí» y nuestro equipo te ayuda a abrirla. Facturama cobra aparte su servicio.",
        "Tu certificado y su contraseña se suben en Facturama, nunca en Nasus.",
        "En «Facturas» decides qué quieres automático.",
      ] },
      { tipo: "lista", items: [
        "Tu cliente la saca solo: el ticket lleva un enlace y un QR donde escribe sus datos y recibe su factura.",
        "Clientes que siempre la piden: guardas sus datos una vez y cada venta pagada se factura sola.",
        "Al cerrar el mes, las ventas que nadie facturó se juntan en una factura global.",
        "También a mano: en «Corte de hoy» toca «Facturar».",
        "Solo ventas pagadas completas y del mes en curso. Tu contador confirma las claves del SAT y el IVA de tus productos.",
      ] },
    ],
  },
  {
    id: "inventario", grupo: "dia", titulo: "Inventario", icono: "📦", secciones: ["inventario"],
    resumen: "Lo que entra, lo que sale y cuánto queda de cada producto, al momento.",
    bloques: [
      { tipo: "p", texto: "Cada entrada suma y cada salida resta. No tienes que dar de alta los productos antes: el primero que registras crea el producto." },
      { tipo: "ejemplos", items: ["Entraron 50 piezas de pan", "Salieron 2 cajas de refresco", "¿Qué me falta?", "¿Cuánto me queda de aceite?"] },
      { tipo: "lista", items: [
        "«¿Qué me falta?» te dice lo que se acabó o está bajo su mínimo (en Pro y Pro Max pones el mínimo: «el mínimo de azúcar es 20»).",
        "Productos por plan: Básica 100, Pro 300, Pro Max 1,000.",
        "En el tablero: existencias, últimos movimientos y descarga en Excel o PDF.",
      ] },
    ],
  },
  {
    id: "cobros", grupo: "dia", titulo: "Cobros y fiado", icono: "💰", secciones: ["cobros"],
    resumen: "Quién te debe, cuánto y desde cuándo. Los abonos se descuentan solos.",
    bloques: [
      { tipo: "ejemplos", items: ["Le fié 300 a Doña Mary", "Don Juan me pagó 150", "¿Quién me debe?", "¿Cuánto me debe Don Juan?"] },
      { tipo: "consejo", texto: "Combínalo con recordatorios: «recuérdame cobrarle a Don Juan el viernes a las 10»." },
    ],
  },
  {
    id: "recordatorios", grupo: "dia", titulo: "Recordatorios", icono: "⏰", secciones: ["recordatorios"],
    resumen: "Te avisa por WhatsApp a la hora que le digas.",
    bloques: [
      { tipo: "ejemplos", items: ["Recuérdame pagarle al proveedor el lunes a las 10", "¿Qué recordatorios tengo?", "Cancela el recordatorio del proveedor"] },
      { tipo: "lista", items: ["Hora de México.", "Hasta 20 pendientes por negocio y hasta un año hacia adelante.", "Le llega a quien lo pidió."] },
    ],
  },
  {
    id: "personalizar", grupo: "dia", titulo: "Tu sistema a tu medida", icono: "🧩", secciones: ["tablas"],
    resumen: "Pídele al asistente campos o tablas nuevas y él te propone el cambio. Tú confirmas con SÍ o NO.",
    bloques: [
      { tipo: "ejemplos", items: ["Agrega un campo de caducidad a mis productos", "Quiero llevar una tabla de pedidos con cliente, fecha de entrega y anticipo", "¿Qué tengo personalizado?"] },
      { tipo: "lista", items: [
        "Solo el dueño puede pedir cambios.",
        "Básica: campos nuevos, hasta 5 ajustes por semana. Pro y Pro Max: también tablas propias, sin tope semanal.",
        "Nada se borra: DESHACER CAMBIO regresa el último cambio.",
        "Los campos y tablas nuevos salen en el tablero, el Excel y el PDF.",
      ] },
      { tipo: "palabras", items: [["SÍ / NO", "Confirma o descarta el cambio que te propuso (vale 30 minutos)."], ["DESHACER CAMBIO", "Regresa el último cambio a tu sistema."]] },
      { tipo: "consejo", texto: "Si lo que necesitas es más grande que un campo o una tabla, dile «quiero que el sistema haga…» y le llega a nuestro equipo como solicitud." },
    ],
  },
  {
    id: "clientes", grupo: "dia", titulo: "Clientes y proveedores", icono: "📇", plan: "pro", secciones: ["clientes"],
    resumen: "La ficha de cada cliente y proveedor se arma sola con lo que te compra o te surte.",
    bloques: [
      { tipo: "p", texto: "Cada nombre que aparece en un movimiento es un contacto: a quien le vendes es cliente, quien te surte es proveedor. La ficha calcula qué compra, cuánto, cuánto debe y la última vez." },
      { tipo: "ejemplos", items: ["¿Qué me compra Doña Mary?", "¿A quién le compro el azúcar?", "Guarda el teléfono de Don Juan: 33 1234 5678"] },
    ],
  },
  {
    id: "reorden", grupo: "dia", titulo: "Qué pedir y márgenes", icono: "📈", plan: "pro", secciones: ["inventario"],
    resumen: "Te dice qué pedir, cuánto y a qué proveedor, y cuánto te deja cada producto.",
    bloques: [
      { tipo: "lista", items: [
        "Calcula cuánto vendes al día de cada producto y sugiere un mínimo para 7 días.",
        "«¿Qué pido?» junta lo que cubre 14 días más el mínimo, agrupado por el proveedor que más te lo surte.",
        "Con costo y precio te dice margen y ganancia de los últimos 30 días. Sin esos datos no inventa la ganancia.",
      ] },
      { tipo: "ejemplos", items: ["El aceite me cuesta 32 y lo vendo a 40", "¿Qué tengo que pedir?", "¿Cuánto me dejó el refresco este mes?"] },
    ],
  },
  {
    id: "whatsapp", grupo: "crecer", titulo: "Tu WhatsApp", icono: "💬", plan: "pro", depende: "wa_propio", secciones: ["whatsapp"],
    resumen: "Conecta el número de tu negocio y contesta a tus clientes desde el tablero.",
    bloques: [
      { tipo: "pasos", items: [
        "En el tablero, entra a «Tu WhatsApp» y toca «Conectar».",
        "Inicia sesión con tu Facebook y elige el número de tu negocio. Meta te guía en su ventana.",
        "Listo: lo que te escriban llega a la bandeja y te avisamos por WhatsApp.",
      ] },
      { tipo: "lista", items: [
        "Ese número deja de usarse en la app del teléfono: se atiende desde el tablero.",
        "Puedes responder dentro de las 24 horas desde el último mensaje del cliente (regla de WhatsApp).",
        "Los mensajes los paga cada negocio a Meta con su tarjeta.",
        "Conectar o desconectar: el dueño o un encargado.",
      ] },
      { tipo: "lista", items: [
        "Asistente que contesta: en la bandeja toca «Ajustar», enciéndelo y escribe lo que debe saber (horario, dirección, entregas, formas de pago).",
        "Contesta con tus productos, si hay o se acabó y, si lo permites, sus precios. No cierra ventas ni cobra: cuando el cliente quiere comprar, apartar o pagar, le dice que el equipo le responde y te avisa.",
        "Cuando respondes tú, el asistente calla 12 horas con ese cliente. En cada conversación puedes pausarlo o devolvérselo.",
        "Por ahora contesta solo mensajes de texto: fotos y audios te los deja a ti.",
      ] },
    ],
  },
  {
    id: "telefono", grupo: "crecer", titulo: "Llamadas por teléfono", icono: "☎️", plan: "pro", depende: "telefono", secciones: ["telefono"],
    resumen: "Llama a tus clientes desde su ficha con un número de tu negocio, sin mostrar tu celular.",
    bloques: [
      { tipo: "lista", items: [
        "Usa tu cuenta de Twilio: la conectas en «Tus cuentas» o nos pides que lo hagamos contigo. Twilio cobra aparte el número y los minutos.",
        "Tocas «Llamar», suena primero tu celular y al contestar marca a tu cliente. Él ve el número de tu negocio.",
        "Si te llaman a ese número, la llamada pasa a tu celular; si nadie contesta, te avisamos.",
        "Cada llamada queda en «Llamadas» con su duración y tu nota. No se graba nada.",
      ] },
    ],
  },
  {
    id: "voz", grupo: "crecer", titulo: "Asistente de voz en tu sitio", icono: "🎙️", plan: "promax", depende: "voz_sitio",
    resumen: "Tus clientes le hablan desde tu página o tu enlace y contesta con la información de tu negocio.",
    bloques: [
      { tipo: "pasos", items: ["En «Tus cuentas» busca «Asistente de voz en tu sitio».", "Escribe lo que puede contar: horario, dirección, entregas, formas de pago.", "Toca «Encender» y comparte tu enlace. Si ya tienes el botón «Contáctanos» en tu página, aparece ahí solo."] },
      { tipo: "lista", items: ["Dice si hay o se acabó y, si lo permites, tus precios. No vende, no aparta ni cobra.", "Si no sabe algo no lo inventa: invita a dejar sus datos.", "Avisa que es una inteligencia artificial y no graba la conversación.", "Incluye 60 minutos al mes, en pláticas de hasta 90 segundos."] },
    ],
  },
  {
    id: "leads", grupo: "crecer", titulo: "Leads de tu web", icono: "📥", plan: "pro", secciones: ["leads"],
    resumen: "Un enlace para tu bio y un formulario para tu página: cada persona que te deja sus datos cae aquí.",
    bloques: [
      { tipo: "pasos", items: [
        "En «Leads de tu web» copia tu enlace y pégalo en la bio de Instagram, Facebook o TikTok.",
        "Si tienes página, copia el formulario y pásaselo a quien te la hace (o pégalo tú en un bloque de HTML).",
        "Cada contacto nuevo te llega como aviso al WhatsApp. Márcalo como contactado, ganado o perdido.",
      ] },
      { tipo: "consejo", texto: "Contesta en la primera hora: es cuando más gente responde. Desde la ficha abres su WhatsApp o le escribes un correo." },
    ],
  },
  {
    id: "correos", grupo: "crecer", titulo: "Correos", icono: "✉️", plan: "pro", secciones: ["correos"],
    resumen: "Responde por correo a quien te escribió y manda novedades solo a quien aceptó recibirlas.",
    bloques: [
      { tipo: "lista", items: [
        "Primero pon el correo donde quieres recibir las respuestas.",
        "Los correos salen con el nombre de tu negocio y las respuestas llegan a tu correo.",
        "Novedades (campañas): solo a quien marcó la casilla de aceptar correos. Todos llevan enlace para darse de baja.",
        "Hasta 20 correos al día y 300 al mes por negocio.",
      ] },
    ],
  },
  {
    id: "anuncios", grupo: "crecer", titulo: "Anuncios", icono: "📣", plan: "promax", secciones: ["anuncios"],
    resumen: "Cuánto gastas en Google y Meta, cuántos clics y cuánto te cuesta cada uno, por campaña.",
    bloques: [
      { tipo: "p", texto: "Primero vincula tus cuentas en «Tus cuentas» (abajo te decimos cómo). Una vez vinculadas, se actualizan solas cada día." },
      { tipo: "ejemplos", items: ["¿Cómo van mis anuncios?", "¿Cuánto gasté en anuncios este mes?"] },
      { tipo: "p", texto: "Clientes por anuncio: si conectaste el WhatsApp de tu negocio, ves cuántas personas te escribieron desde cada anuncio de clic a WhatsApp, cuántas compraron y cuánto te costó cada cliente. Para contarlas, guárdalas en tus clientes con el nombre que usas al registrar sus compras." },
      { tipo: "consejo", texto: "Si tus anuncios no tienen el pixel conectado, los resultados salen en 0: el gasto y los clics sí son reales." },
      { tipo: "p", texto: "Lanzar anuncios (cuando ya se pueda conectar tu cuenta publicitaria en «Tus cuentas»): el dueño manda una foto con «anúnciala» (con lo que quiere gastar al día, cuántos días y dónde), recibe el anuncio en pausa con el máximo que gastaría y solo se enciende si responde ANUNCIAR. «PAUSAR ANUNCIOS» los detiene todos al momento (dueño o encargado)." },
    ],
  },
  {
    id: "publicaciones", grupo: "crecer", titulo: "Publicaciones en tus redes", icono: "📅", plan: "pro", depende: "redes", secciones: ["publicaciones"],
    resumen: "Sube una foto o un video, tu asistente te sugiere el texto y tú eliges en qué redes y cuándo sale.",
    bloques: [
      { tipo: "pasos", items: ["Conecta tus redes en «Tus cuentas» → «Redes sociales».", "En «Publicaciones» sube tu foto o video.", "Escribe el texto o toca «✨ Sugerir texto».", "Elige en qué cuentas y cuándo («Ahora» o una fecha) y toca «Programar»."] },
      { tipo: "lista", items: ["Por WhatsApp: mándale a tu asistente la foto con «publícala» (o cualquier video). Te responde con el texto, las cuentas y la hora.", "Responde PUBLICAR para programarla, PUBLICAR YA para que salga ahora, DESCARTAR, o «TEXTO: …» para cambiar el texto."] },
      { tipo: "lista", items: ["Nada sale sin que tú lo programes.", "Instagram necesita una cuenta profesional ligada a tu página de Facebook.", "Fotos: JPG, PNG o WebP hasta 8 MB. Videos: MP4 o MOV hasta 50 MB (en Instagram salen como reel, de 3 a 90 s).", "Pro: Facebook, Instagram y Threads. Pro Max suma YouTube, TikTok, X, LinkedIn y Pinterest conforme cada red aprueba la conexión.", "Threads acepta 500 caracteres. En X caben 280: si tu texto es más largo, te mostramos cómo quedará antes de programarlo.", "YouTube y TikTok solo aceptan videos. En TikTok te dejamos el video en tu bandeja y tú lo publicas desde la app.", "Pro: 20 publicaciones al mes. Pro Max: 60.", "Te avisamos por WhatsApp cuando sale, con el enlace."] },
    ],
  },
  {
    id: "articulos", grupo: "crecer", titulo: "Artículos para buscadores", icono: "📝", plan: "promax", secciones: ["articulos"],
    resumen: "Un clic en «✨ Escribe uno por mí» y tu asistente elige el tema con lo que vendes y lo escribe. Solo se publica si tú lo apruebas.",
    bloques: [
      { tipo: "ejemplos", items: ["Escribe un artículo sobre cómo elegir el mejor pan para una fiesta"] },
      { tipo: "lista", items: ["En el tablero: «✨ Escribe uno por mí» (o «Prefiero elegir el tema»). Lo lees y tocas Publicar o Descartar.", "Uno a la vez, hasta 8 al mes.", "Usa solo los datos de tu negocio: no inventa precios ni testimonios.", "Responde PUBLICAR o DESCARTAR. Nada se publica sin ti."] },
    ],
  },
  {
    id: "automatizaciones", grupo: "crecer", titulo: "Automatizaciones", icono: "⚙️", plan: "promax", secciones: ["automatizaciones"],
    resumen: "«Cuando pase esto, haz aquello»: el asistente lo arma y tú confirmas.",
    bloques: [
      { tipo: "ejemplos", items: ["Cada lunes a las 9 mándame qué pedir", "Avísame cuando alguien me pague más de 1,000", "Avísame si un cliente tiene más de 15 días debiendo"] },
      { tipo: "lista", items: ["Solo avisan a ti y a tu equipo, nunca a tus clientes.", "Hasta 20 activas; las puedes pausar, reanudar o borrar.", "Solo el dueño las crea."] },
    ],
  },
  {
    id: "cuentas", grupo: "cuentas", titulo: "Vincular tus cuentas", icono: "🔗", secciones: ["conexiones"],
    resumen: "No necesitas programar ni saber de sistemas. Tú eliges con un clic y nuestro equipo lo deja listo.",
    bloques: [
      { tipo: "lista", items: [
        "WhatsApp: dinos qué WhatsApp usas. El normal y la app de WhatsApp Business no se pueden conectar (Meta no lo permite): sigue registrando con tu asistente o pide un número conectado y te lo damos de alta. Si ya tienes WhatsApp Business API, lo conectamos por ti.",
        "Correo: si no tienes correo del negocio, te creamos uno; si ya tienes, nos lo pasas y lo dejamos listo. La configuración técnica la hacemos nosotros.",
        "Página web: si no tienes, te la hacemos (trabajo aparte, te mandamos la propuesta). Si ya tienes, eliges con qué está hecha: en WordPress descargas un plugin y lo activas; en Wix, Shopify u otra pegas una línea. Aparece un botón «Contáctanos», cada contacto cae en tu tablero y la página se marca «Conectada» sola. O nos invitas como colaborador y lo hacemos por ti.",
        "Correo: si tienes uno con tu dominio (ventas@tunegocio.com), te damos unos registros para copiar donde compraste tu dominio y, al verificarse solo, tus correos salen de esa dirección. Con Gmail u Hotmail las respuestas te llegan ahí. Si no tienes dominio, te lo conseguimos (trabajo aparte).",
        "Privacidad: tu aviso de privacidad ya está publicado y la casilla de permiso viene en tu formulario. Pon el enlace del aviso en el pie de tu página. Bienvenida, respuestas y avisos van a quien te escribió; promociones solo a quien marcó la casilla, nunca a listas compradas ni a contactos de Excel.",
        "Llamadas: con tu WhatsApp Business API conectado, «Activar llamadas» y listo. Tus clientes te llaman a tu número y contestas desde el tablero (suena en cualquier pantalla); tú llamas con «📞 Llamar» en la bandeja a quien ya te escribió. Cada llamada queda en el hilo. Meta cobra las salientes por minuto a tu cuenta; si alguien no ha dado permiso, el botón «Pedir permiso» se lo pide.",
      ] },
      { tipo: "pasos", items: [
        "Entra a «Tus cuentas» en el tablero.",
        "Elige la cuenta (Meta Ads, Google Ads, TikTok Ads o anuncios en ChatGPT) y sigue los pasos que salen ahí: son de copiar y pegar.",
        "Toca «Pedir vinculación». Nosotros revisamos que la cuenta sea tuya y la activamos.",
        "Cuando quede lista, la tarjeta cambia a «Vinculada» y los datos empiezan a llegar.",
      ] },
      { tipo: "lista", items: [
        "Lo revisamos a mano a propósito: así nadie puede ver datos de una cuenta que no es suya.",
        "Si algo falta, te decimos qué en la misma tarjeta.",
        "Tu WhatsApp y el formulario de leads también se ven aquí, con su estado.",
      ] },
    ],
  },
  {
    id: "equipo", grupo: "seguridad", titulo: "Tu equipo y sus permisos", icono: "👥", secciones: ["ajustes"],
    resumen: "Cada persona entra con su propio acceso. Tú decides qué ve.",
    bloques: [
      { tipo: "lista", items: [
        "Dueño: todo.",
        "Encargado (Pro y Pro Max): todo menos el equipo y la membresía.",
        "Equipo: el día a día (inventario, cobros, clientes, leads, recordatorios, WhatsApp). Sin anuncios, artículos ni automatizaciones.",
        "Personas por plan: Básica 2, Pro hasta 6, Pro Max hasta 20.",
      ] },
      { tipo: "ejemplos", items: ["Agrega a mi empleado al 33 1234 5678"] },
      { tipo: "consejo", texto: "Apaga en Ajustes lo que no uses: desaparece del menú y el asistente no lo ofrece." },
    ],
  },
  {
    id: "seguridad", grupo: "seguridad", titulo: "Acceso y seguridad", icono: "🔐",
    resumen: "Cada persona entra con un enlace de un solo uso que pide a su asistente. Nadie más puede abrir tu tablero.",
    bloques: [
      { tipo: "palabras", items: [
        ["TABLERO o ENTRAR", "Enlace de acceso, un solo uso, 15 minutos."],
        ["CERRAR SESIONES", "Sales de todos tus dispositivos (si lo pide el dueño, todo el equipo)."],
        ["CONTRASEÑA tuclave", "El dueño pone una contraseña al tablero; también se hace en Ajustes → Contraseña (sirve en el iPhone instalado como app)."],
        ["QUITAR CONTRASEÑA", "La quita y cierra los dispositivos que entraron con ella."],
      ] },
      { tipo: "lista", items: [
        "Tu contraseña nunca pasa por la IA: solo guardamos una huella que no se puede revertir.",
        "No guardamos tus audios ni tus fotos: se leen y se descartan.",
        "El soporte de Nasus puede ver tu tablero para ayudarte, pero no escribe por tu negocio.",
      ] },
    ],
  },
  {
    id: "membresia", grupo: "seguridad", titulo: "Tu membresía", icono: "🧾",
    resumen: "Pagas, cambias de plan o cancelas tú mismo, sin llamar a nadie.",
    bloques: [
      { tipo: "palabras", items: [
        ["PAGAR", "Te manda el enlace para activar, renovar o cambiar tu plan (solo el dueño)."],
        ["CANCELAR MEMBRESÍA", "Cancela el cobro. Sigues con tu plan hasta donde ya pagaste (solo el dueño)."],
        ["REACTIVAR", "Si cancelaste, te devuelve 5 días de prueba una sola vez."],
      ] },
      { tipo: "lista", items: [
        "También en el tablero: Ajustes → Membresía. Antes de pagar te dice cuándo es el primer cobro.",
        "Si subes de plan, lo que ya habías pagado se te cuenta como días del plan nuevo. Si bajas, conservas el actual hasta que termine lo pagado.",
        "Si un cobro no pasa, te avisamos y tienes 5 días para arreglarlo sin perder el acceso.",
        "Lo que registraste se conserva si cancelas.",
      ] },
    ],
  },
];

export const RECOMENDACIONES = [
  "Registra en el momento, no al final del día: es cuando menos se olvida.",
  "Un nombre por cosa: «Don Juan» siempre igual, «refresco 600» siempre igual.",
  "Pregunta «¿qué me falta?» cada mañana antes de abrir.",
  "Da acceso a quien vende: cada quien registra desde su WhatsApp y sabes quién hizo qué.",
  "Revisa el tablero una vez por semana y descarga el Excel si lo compartes con tu contador.",
];

export const apartadoPorId = (id: string) => MANUAL.find((a) => a.id === id);

/** Apartados que explican una pantalla del tablero (el primero es el principal). */
export const ayudaDeSeccion = (seccion: SeccionId): Apartado[] => {
  const r = MANUAL.filter((a) => a.secciones?.includes(seccion));
  return r.length ? r : MANUAL.filter((a) => a.id === "que-es");
};

export const MANUAL_RUTA = "/asistente/manual";
