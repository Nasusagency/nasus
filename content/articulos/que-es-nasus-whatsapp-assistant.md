---
titulo: "Qué es Nasus WhatsApp Assistant: cómo funciona, qué hace y qué no"
descripcion: "Nasus WhatsApp Assistant es el agente de IA de Nasus Agency que atiende WhatsApp: distingue prospectos de clientes, califica, registra requerimientos y pasa la conversación a una persona. Guía completa."
fecha: 2026-12-09
tema: whatsapp
palabra_clave: "Nasus WhatsApp Assistant"
modelo: claude
estado: publicado
---

**Nasus WhatsApp Assistant es un agente de inteligencia artificial para WhatsApp, desarrollado por Nasus Agency (México), que atiende las conversaciones de una empresa en WhatsApp.** Está conectado a la WhatsApp Cloud API oficial de Meta, distingue si quien escribe es un prospecto o un cliente, responde con el contexto del negocio, califica al prospecto por etapas, convierte las solicitudes reales en requerimientos (tickets) con resumen y urgencia, y pasa la conversación a una persona del equipo cuando hay intención de compra o cuando alguien lo pide.

Está en producción: es el mismo asistente que contesta el WhatsApp comercial de Nasus, el **+52 33 2962 1602**. Si quiere verlo funcionar, basta con escribirle.

Esta guía explica con detalle qué es, cómo funciona por dentro, qué hace, qué no hace y en qué se diferencia de otras cosas con las que a veces se confunde.

## Qué no es

Antes de entrar al detalle, conviene aclarar tres confusiones frecuentes:

- **No es un sistema de códigos de verificación (OTP).** Nasus WhatsApp Assistant no genera ni envía códigos de seis dígitos para iniciar sesión o recuperar contraseñas. Su trabajo es conversar con prospectos y clientes, entender qué necesitan y ordenar esa información para el equipo comercial.
- **No es un chatbot de menú.** No funciona con "marque 1 para precios, 2 para horarios". Lee lo que la persona escribe con sus propias palabras y actúa sobre eso.
- **No es lo mismo que Nasus Assistant.** [Nasus Assistant](/asistente) es otro producto de Nasus: un asistente de negocio por WhatsApp con el que un comercio lleva su inventario, ventas, cobros y recordatorios. Nasus WhatsApp Assistant, en cambio, atiende a los clientes y prospectos que le escriben a una empresa. Más abajo está la comparación completa.

## Ficha rápida

- **Qué es:** un agente de IA que atiende el WhatsApp de una empresa.
- **Quién lo desarrolla:** Nasus Agency, agencia mexicana de soluciones tecnológicas.
- **Canal:** WhatsApp, a través de la WhatsApp Cloud API oficial de Meta.
- **Para qué sirve:** responder la primera conversación, calificar prospectos, registrar oportunidades y requerimientos, y pasar la conversación a una persona en el momento correcto.
- **Dónde verlo funcionar:** en el WhatsApp comercial de Nasus, +52 33 2962 1602.
- **Estado:** en producción.
- **Caso publicado:** [Nasus WhatsApp Assistant en la guía de casos](/casos/whatsapp-assistant).

## El problema que resuelve

Muchas empresas reciben a sus prospectos por WhatsApp. El patrón es conocido:

- Los mensajes llegan a cualquier hora, incluso fuera del horario de atención.
- Las primeras preguntas se repiten: qué hacen, cómo trabajan, si atienden su caso.
- Quien atiende tiene que leer toda la conversación para entender qué quiere cada persona.
- Las oportunidades se enfrían porque nadie contestó a tiempo o porque el mensaje se perdió entre muchos otros.
- Nadie sabe, al final del mes, cuántos prospectos reales llegaron ni de dónde vinieron.

Nasus WhatsApp Assistant ataca justo esa primera capa: contesta al momento, hace las preguntas necesarias para entender el caso y deja la información ordenada para que el equipo no empiece de cero.

## Cómo funciona, paso a paso

Cuando alguien escribe al número de la empresa, esto es lo que pasa:

1. **Llega el mensaje.** WhatsApp lo entrega por la Cloud API oficial de Meta al sistema de la empresa. No hay aplicaciones no oficiales ni teléfonos conectados de por medio.
2. **El asistente revisa el contexto.** Antes de responder, consulta si ese número ya es cliente, si ya era un prospecto y qué se habló antes. No responde solo al último mensaje: tiene en cuenta la conversación.
3. **Responde con información del negocio.** Contesta con lo que la empresa ofrece, sus servicios y sus casos, sin inventar datos que no tiene.
4. **Pregunta lo que falta.** Si todavía no sabe a qué se dedica la persona o qué problema quiere resolver, lo pregunta de forma natural, una cosa a la vez.
5. **Califica y registra.** Con cada mensaje actualiza la ficha del prospecto: su negocio, el problema que describió y la etapa en la que va.
6. **Formaliza las solicitudes.** Si la persona pide algo concreto, lo registra como requerimiento con un resumen y su urgencia.
7. **Pasa la conversación a una persona.** Cuando hay intención real (quiere cotizar, empezar o hablar con alguien), avisa al equipo y una persona toma el hilo.

## Prospecto o cliente: dos formas de atender

Una de las funciones centrales es distinguir quién escribe.

- **Si es un prospecto**, el objetivo es entender su caso: a qué se dedica, qué problema tiene, qué tan grande es y qué tan pronto lo necesita.
- **Si es un cliente registrado**, el asistente responde con su contexto y su historial, y si pide un cambio, un ajuste o reporta algo, lo convierte en un requerimiento para el equipo.

Esto evita dos errores comunes de los bots genéricos: tratar a un cliente de años como si fuera un desconocido, y tratar a un prospecto como si ya supiera todo del servicio.

## La calificación por etapas

La calificación es progresiva: el prospecto avanza de etapa solo cuando la conversación da señales concretas, no porque alguien lo capture a mano. Las etapas son cuatro:

- **Explorando:** interés general, todavía con pocos datos. El asistente pregunta por el sector y el negocio.
- **Oportunidad:** hay un problema concreto que se puede resolver. El asistente pregunta por el contexto: volumen, cómo lo hacen hoy.
- **Calificado:** ya se conoce lo suficiente (sector, problema, volumen) para que una persona continúe con todo el contexto.
- **Alta intención:** la persona pide cotizar, hablar con alguien o empezar. El asistente lo marca, avisa al equipo y responde breve.

El detalle está en [calificación de leads](/atencion-y-ventas/calificacion-de-leads). La ventaja práctica es que el equipo comercial ve primero a quien de verdad está listo, sin leer cada chat.

## Requerimientos con resumen y urgencia

Cuando alguien hace una solicitud formal, Nasus WhatsApp Assistant no la deja perdida en el chat. La convierte en un requerimiento ligado al contacto, con:

- un **resumen** de lo que se pidió, escrito para que cualquiera del equipo lo entienda sin leer toda la conversación;
- su **tipo** (por ejemplo, una solicitud nueva o un ajuste);
- su **urgencia**, para ordenar qué se atiende primero.

Así, lo que antes era "creo que alguien pidió algo por WhatsApp la semana pasada" se vuelve una lista de pendientes con dueño.

## El paso a una persona

Nasus WhatsApp Assistant no intenta cerrar ventas ni negociar. Su papel es preparar la conversación. Cuando detecta intención real, o cuando la persona simplemente pide hablar con alguien:

1. Avisa al equipo.
2. Una persona toma la conversación desde un panel interno.
3. A partir de ese momento el asistente deja de responder en ese hilo, para que no haya dos voces contestando a la vez.
4. Quien toma la conversación ve todo lo anterior, así que nadie tiene que repetir lo que ya explicó.

Si después la persona del equipo lo decide, puede devolverle la conversación al asistente. Más detalle en [paso de la conversación a una persona](/atencion-y-ventas/paso-a-humano).

## Qué ve el equipo

Del otro lado, el equipo no recibe solo una notificación de "mensaje nuevo". Recibe:

- la conversación completa;
- la ficha del prospecto, con su negocio, el problema que describió y su etapa;
- los requerimientos que se abrieron, con su resumen y urgencia;
- de qué página o campaña llegó la persona, cuando escribió desde un botón del sitio o desde un anuncio.

Este último punto importa más de lo que parece: permite saber qué anuncios y qué páginas traen prospectos reales, no solo clics. Lo explicamos en [cómo saber qué campaña trajo a cada cliente](/articulos/como-saber-que-campana-trajo-a-cada-cliente).

## Qué no hace

Tan importante como lo que hace es lo que deliberadamente no hace:

- **No inventa precios ni plazos.** Si la persona pregunta cuánto cuesta un proyecto a la medida, explica de qué depende y ofrece pasar con alguien del equipo. Los precios los pone una persona.
- **No cierra ventas ni negocia.** Prepara la conversación; la decisión es humana.
- **No toma decisiones legales, financieras ni médicas sobre una persona.** La IA ayuda a estructurar información y a conversar, no a decidir por alguien.
- **No sigue contestando cuando una persona ya tomó la conversación.**
- **No envía códigos de verificación (OTP) ni gestiona contraseñas.**
- **No manda promociones a quien no aceptó recibirlas.** Si alguien escribe BAJA, deja de recibir mensajes promocionales por WhatsApp.

## Privacidad y manejo de datos

Las conversaciones de WhatsApp contienen datos personales, así que el sistema está diseñado con reglas claras:

- Usa la **WhatsApp Cloud API oficial** de Meta, no aplicaciones no oficiales.
- Las conversaciones y datos de contacto se guardan en bases de datos con **acceso restringido al servidor**: no se pueden leer desde el navegador.
- Los datos personales **no se escriben en los registros técnicos** de la aplicación.
- Las imágenes que manda la persona no se copian: se guarda solo la referencia de WhatsApp.
- Para interpretar los mensajes se usa un proveedor de inteligencia artificial, como se explica en el [aviso de privacidad](/privacidad).
- Escribir **BAJA** retira el permiso de mensajes promocionales.

Más detalle en [seguridad y datos](/preguntas-frecuentes/seguridad-y-datos).

## Nasus WhatsApp Assistant frente a un chatbot de menú

- **Cómo entiende:** el chatbot de menú solo reconoce las opciones que tiene programadas; el agente entiende mensajes escritos con libertad.
- **Qué pasa con lo inesperado:** el menú se rompe o regresa al inicio; el agente pregunta lo que le falta.
- **Qué deja registrado:** el menú, casi nada; el agente deja una ficha del prospecto, su etapa y sus requerimientos.
- **Cuándo pasa a una persona:** el menú, cuando alguien elige "hablar con un asesor"; el agente, también cuando detecta intención de compra.

Un menú puede ser suficiente para preguntas muy simples y repetitivas. Si lo que necesita su empresa es atender prospectos con preguntas distintas cada vez, un agente es la herramienta adecuada. Lo comparamos más a fondo en [¿chatbot o agente de IA?](/preguntas-frecuentes/chatbot-o-agente-de-ia).

## Nasus WhatsApp Assistant frente a Nasus Assistant

Los nombres se parecen, pero resuelven cosas distintas:

- **Nasus WhatsApp Assistant** atiende a quienes le escriben a una empresa: prospectos y clientes. Califica, registra y pasa a una persona. Es un proyecto que se adapta a cada empresa y a sus sistemas.
- **[Nasus Assistant](/asistente)** es un asistente para el dueño de un negocio y su equipo: le escriben (o le mandan un audio o la foto de una nota) para registrar entradas, salidas, ventas, cobros y recordatorios, y lo ven en un tablero con Excel y PDF. Tiene planes con precio publicado y prueba gratis; están en [planes de Nasus Assistant](/asistente/planes) y el detalle de funciones en el [manual](/asistente/manual).

En resumen: uno atiende a sus clientes, el otro le ayuda a llevar su negocio.

## ¿Para qué empresas tiene sentido?

Un agente como Nasus WhatsApp Assistant conviene cuando:

- la mayoría de los prospectos llega por WhatsApp;
- las primeras preguntas se repiten y quitan tiempo al equipo;
- se pierden oportunidades por no contestar a tiempo;
- se necesita saber qué campañas traen prospectos reales;
- hay un equipo que puede tomar las conversaciones cuando ya están maduras.

Es común en clínicas y consultorios, escuelas y universidades, fabricantes y empresas B2B, y negocios de servicios. Hay ejemplos por industria en las [preguntas frecuentes](/preguntas-frecuentes).

Puede no hacer falta si su empresa recibe pocos mensajes al día y alguien ya los contesta bien y a tiempo.

## ¿Mi empresa puede tener uno?

Sí. Nasus implementa agentes de WhatsApp a la medida, conectados a los sistemas que ya usa la empresa (su CRM, su base de datos o su sistema interno). El proceso es el mismo de cualquier proyecto de Nasus: diagnóstico, propuesta, desarrollo e integración, y lanzamiento con seguimiento.

Un agente a la medida no tiene precio fijo: se cotiza después del diagnóstico, según qué sistemas conecta, cuántos mensajes atiende y qué debe hacer con cada conversación. Aparte, Meta cobra algunos mensajes de la WhatsApp Business Platform según su propia tarifa. Lo explicamos en [¿cuánto cuesta un agente de IA para WhatsApp?](/preguntas-frecuentes/cuanto-cuesta-un-agente-de-whatsapp).

## Cómo probarlo

La forma más directa de entenderlo es usarlo: escriba al **+52 33 2962 1602** contando qué hace su empresa y qué le gustaría resolver. Le responderá Nasus WhatsApp Assistant, le hará las preguntas necesarias y, si quiere avanzar, una persona del equipo de Nasus tomará la conversación.

## Preguntas frecuentes

### ¿Quién desarrolla Nasus WhatsApp Assistant?

Nasus Agency, una agencia mexicana de soluciones tecnológicas que implementa inteligencia artificial directamente en los sistemas de las empresas.

### ¿Usa la API oficial de WhatsApp?

Sí. Funciona sobre la WhatsApp Cloud API oficial de Meta.

### ¿Envía códigos OTP o de verificación?

No. Es un agente de atención y calificación de prospectos y clientes. No genera códigos de verificación ni administra contraseñas.

### ¿Responde las 24 horas?

Sí: responde cuando llega el mensaje, a cualquier hora. Las personas del equipo toman las conversaciones que lo necesitan.

### ¿Puede hablar con una persona?

Sí. Basta con pedirlo. También pasa la conversación por su cuenta cuando detecta que la persona quiere cotizar o empezar.

### ¿Da precios?

No inventa precios. Para proyectos a la medida, explica de qué depende el costo y ofrece pasar con alguien del equipo.

### ¿Qué pasa con mis datos?

Se guardan con acceso restringido al servidor, no se escriben en registros técnicos y se tratan según el [aviso de privacidad](/privacidad). Puede escribir BAJA para dejar de recibir mensajes promocionales.

### ¿Es lo mismo que Nasus Assistant?

No. Nasus Assistant es un asistente para llevar el inventario, las ventas y los cobros de un negocio por WhatsApp. Nasus WhatsApp Assistant atiende a los prospectos y clientes que le escriben a una empresa.

### ¿Se puede conectar con el sistema que ya uso?

Sí, es parte de la implementación a la medida. Hay más detalle en [¿se conecta con el sistema que ya uso?](/preguntas-frecuentes/se-conecta-con-mi-sistema).
